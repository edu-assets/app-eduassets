import { useEffect, useRef, useState } from 'react';
import { bloquearSeConvidado } from '../../core/auth/guestGate.js';
import { t, traduzirErro } from '../../core/state/i18nStore.js';
import { atualizarAgora } from '../../core/state/liveSync.js';
import { criarDataAutoPicker, definirAgora, showToast } from '../../core/ui/index.js';
import type { FlatpickrInstance } from '../../core/ui/datepicker.js';
import { marcarConcluido } from '../../core/ui/motion.js';
import { getEquipamentoIcon } from '../../core/utils/equipamentoIcons.js';
import { limparErroCampo, sinalizarErroCampo } from '../../shared/forms/fieldErrors.js';
import { Botao } from '../../shared/react/Botao.js';
import { CampoData } from '../../shared/react/CampoData.js';
import { cx } from '../../shared/react/classes.js';
import { Icone } from '../../shared/react/Icone.js';
import { Modal, ModalCabecalho } from '../../shared/react/Modal.js';
import { limitarQuantidade, montarEscolha, pendentesPorEquipamento, textoQuantidade } from './quantidades.js';
import { avisarAgendamentosAfetados } from '../controle/agendamentosAfetados.js';
import { novaUnidade, problemasParaEnvio, ProblemasDevolucao, validarProblemas, type UnidadeComProblema } from './ProblemasDevolucao.js';
import { confirmarDevolucao, desfazerDevolucao } from './service.js';
import { dataDevolucaoParaEnvio, formatarDataCard, gerarIniciais } from './utils.js';
import type { ItemEmprestimoPayload, LoanUI } from '../../types/index.js';

/** How long the "Desfazer" stays on the return toast (paused while hovered or focused). */
export const DURACAO_DESFAZER_MS = 10_000;
const ID = 'modal-confirmar-devolucao';

/** Undo of a return: the loan goes back to the open list; a refused undo says why (time window, stock). */
async function desfazer(id: number, itens: ItemEmprestimoPayload[], parcial: boolean): Promise<void> {
    try {
        await desfazerDevolucao(id, itens);
        showToast(t(parcial ? 'feedback.devolucao_parcial_desfeita' : 'feedback.devolucao_desfeita'), 'success');
    } catch (erro) {
        showToast(traduzirErro(erro, 'feedback.erro_desfazer_devolucao'), 'error');
        void atualizarAgora();
    }
}

/** One opening of the dialog. The loan is kept as it was then: it may leave the store while the dialog is still on screen. */
export interface PedidoDevolucao { loan: LoanUI; n: number; comProblema?: boolean }

interface Props {
    /** The last one stays while the dialog fades out; null before the first. */
    pedido: PedidoDevolucao | null;
    aberto: boolean;
    aoFechar: () => void;
    /** After a return went through: closes the dialog if it is still this one. */
    aoConcluir: (pedido: PedidoDevolucao) => void;
}

export function ConfirmarDevolucao({ pedido, aberto, aoFechar, aoConcluir }: Props) {
    const picker = useRef<FlatpickrInstance>(null);
    const campoData = useRef<HTMLSpanElement>(null);
    const lista = useRef<HTMLDivElement>(null);
    const [digitado, setDigitado] = useState<{ n: number; valores: Record<number, string> }>({ n: 0, valores: {} });
    const [comProblema, setComProblema] = useState<{ n: number; unidades: UnidadeComProblema[] }>({ n: 0, unidades: [] });
    const [enviando, setEnviando] = useState(false);

    // Each opening starts with everything pending coming back, now.
    const valores = pedido && digitado.n === pedido.n ? digitado.valores : {};
    const linhas = pedido ? pendentesPorEquipamento(pedido.loan).map((l) => ({ ...l, valor: valores[l.equipamentoId] ?? String(l.pendente) })) : [];
    const escolha = montarEscolha(linhas);
    const parcial = escolha.faltam > 0 && !escolha.vazio;
    // Only what is coming back can have a problem.
    const modelos = linhas.filter((l) => limitarQuantidade(l.valor, l.pendente) > 0).map((l) => ({ id: l.equipamentoId, label: l.nome }));
    const unidades = pedido && comProblema.n === pedido.n ? comProblema.unidades : pedido?.comProblema ? [novaUnidade([], modelos)] : [];
    const digitar = (equipamentoId: number, valor: string): void => {
        if (pedido) setDigitado({ n: pedido.n, valores: { ...valores, [equipamentoId]: valor } });
    };
    const inputData = (): HTMLInputElement => campoData.current!.querySelector('input')!;

    useEffect(() => {
        if (!pedido) return;
        if (picker.current) definirAgora(picker.current);
        inputData().classList.add('input-auto');
        limparErroCampo(inputData());
        // Opened to describe a problem: start there (the focus also scrolls to it).
        if (pedido.comProblema) document.getElementById('problema-1-equipamento')?.focus();
    }, [pedido]);

    const confirmar = async (): Promise<void> => {
        if (bloquearSeConvidado() || !pedido) return;
        const { id } = pedido.loan;

        // Campo automático (não editado pelo usuário): o servidor registra o próprio horário.
        const dataAutomatica = inputData().classList.contains('input-auto');
        const selecionada = picker.current?.selectedDates[0];
        if (!dataAutomatica && (!selecionada || Number.isNaN(selecionada.getTime()))) {
            // Input do flatpickr é readonly (fora da validação nativa): erro inline próprio.
            sinalizarErroCampo(inputData(), t('devolucao.erro_data_obrigatoria'));
            return;
        }
        // Quantities: all of it (full return) or only some units (partial return, the loan stays open).
        if (escolha.vazio) {
            const primeiro = lista.current?.querySelector<HTMLInputElement>('.devolucao-qtd-input');
            if (primeiro) sinalizarErroCampo(primeiro, t('devolucao.erro_nenhuma_unidade'));
            return;
        }

        const devolvidas = new Map(linhas.map((l) => [String(l.equipamentoId), limitarQuantidade(l.valor, l.pendente)]));
        if (!validarProblemas(unidades, devolvidas)) return;

        setEnviando(true);
        // The returned card leaves the list in green (the list re-renders while the request settles); a partial
        // return keeps it in the list.
        if (escolha.faltam === 0) marcarConcluido(id);
        try {
            const { gravada, devolvidosAgora, faltam, afetados } = await confirmarDevolucao(id, dataDevolucaoParaEnvio(dataAutomatica, selecionada), escolha.itens, problemasParaEnvio(unidades));
            // Mostra o horário que o servidor gravou (no modo automático pode diferir do exibido no campo).
            const p = picker.current;
            const dataExibida = gravada && p ? p.formatDate(gravada, p.config.dateFormat) : inputData().value;
            const texto = faltam > 0
                ? t('feedback.devolucao_parcial_registrada').replace('{n}', String(faltam))
                : t('feedback.devolucao_registrada').replace('{data}', dataExibida);
            // An open occurrence blocks the undo (the unit is no longer on the shelf): it is resolved in its own screen.
            if (unidades.length) showToast(`${texto} ${t('feedback.problema_registrado')}`, 'success');
            else showToast(texto, 'success', {
                duration: DURACAO_DESFAZER_MS,
                acao: { rotulo: t('feedback.desfazer'), aoClicar: () => { void desfazer(id, devolvidosAgora, faltam > 0); } }
            });
            aoConcluir(pedido);
            void avisarAgendamentosAfetados(afetados);
        } catch (erro) {
            showToast(traduzirErro(erro, 'feedback.erro_registrar_devolucao'), 'error');
            // Ex.: outra pessoa já devolveu este empréstimo: atualiza a lista em vez de esperar o próximo ciclo.
            void atualizarAgora();
        } finally {
            setEnviando(false);
        }
    };

    return (
        <Modal id={ID} aberto={aberto} aoFechar={aoFechar} caixaClass="modal-box--lg modal-box-confirmar-devolucao">
            <ModalCabecalho modalId={ID} titulo={t('shell.confirmar_devolucao')} subtitulo={t('shell.revise_as_informacoes_antes_de_confirmar')}
                icone="assignment_turned_in" aoFechar={aoFechar} />
            <div className="modal-body">
                <div className="modal-summary-grid">
                    <Resumo loan={pedido?.loan} />
                    <div className="modal-form-col modal-confirmar-devolucao-form">
                        <div className="form-group">
                            <label htmlFor="modal-devolucao-data">{t('shell.data_e_hora_da_devolucao')}</label>
                            <span className="campo-data" ref={campoData}>
                                <CampoData id="modal-devolucao-data" name="modal-devolucao-data" classeInicial="input-auto" criar={criarDataAutoPicker} refPicker={picker} />
                            </span>
                            <span className="form-hint">{t('shell.preenchido_automaticamente_clique_para_a')}</span>
                        </div>
                        <div className="form-group devolucao-qtd-grupo">
                            <span className="devolucao-qtd-rotulo" id="modal-devolucao-itens-rotulo">{t('devolucao.itens_devolvidos')}</span>
                            {/* New rows on each opening: the field errors, written straight into them, go away with the old ones. */}
                            <div key={pedido?.n} className="devolucao-qtd-lista" id="modal-devolucao-itens" role="group" aria-labelledby="modal-devolucao-itens-rotulo" ref={lista}>
                                {linhas.map(({ equipamentoId, nome, pendente, valor }) => {
                                    const id = `devolucao-qtd-${equipamentoId}`;
                                    return (
                                        <div key={equipamentoId} className="devolucao-qtd-linha">
                                            <Icone nome={getEquipamentoIcon(equipamentoId)} />
                                            <label className="devolucao-qtd-nome" htmlFor={id} title={nome}>{nome}</label>
                                            <input type="number" id={id} className="devolucao-qtd-input" inputMode="numeric" min="0" max={pendente} data-eq={equipamentoId} value={valor}
                                                onChange={(e) => { limparErroCampo(e.target); digitar(equipamentoId, e.target.value); }}
                                                onBlur={() => digitar(equipamentoId, String(limitarQuantidade(valor, pendente)))} />
                                            <span className="devolucao-qtd-de">{t('devolucao.qtd_de').replace('{n}', String(pendente))}</span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                        <ProblemasDevolucao key={`problemas-${pedido?.n}`} unidades={unidades} modelos={modelos} aoMudar={(novas) => { if (pedido) setComProblema({ n: pedido.n, unidades: novas }); }} />
                        <div className="modal-callout modal-callout-info">
                            <span className="icon-badge icon-badge--sm icon-badge--info"><Icone nome="info" /></span>
                            <span id="modal-devolucao-aviso-total" className={cx(parcial && 'is-hidden')}>{t(unidades.some((u) => u.tipo !== 'observacao') ? 'devolucao.aviso_problema' : 'shell.os_itens_ficarao_disponiveis_novamente_a')}</span>
                            <span id="modal-devolucao-aviso-parcial" className={cx(!parcial && 'is-hidden')} aria-live="polite">
                                {parcial && t('devolucao.aviso_parcial').replace('{n}', String(escolha.faltam))}
                            </span>
                        </div>
                    </div>
                </div>
            </div>
            <div className="modal-footer">
                <button type="button" className="btn btn-neutral" id="modal-confirmar-devolucao-cancelar" onClick={aoFechar}>{t('shell.cancelar')}</button>
                <Botao className="btn btn-success" id="btn-confirmar-devolucao" data-requires-auth="" carregando={enviando} onClick={() => { void confirmar(); }}>
                    <Icone nome="check" />
                    {` ${t('shell.confirmar_devolucao')}`}
                </Botao>
            </div>
        </Modal>
    );
}

function Resumo({ loan }: { loan: LoanUI | undefined }) {
    return (
        <div className="modal-summary-panel" id="modal-confirmar-devolucao-resumo">
            <span className="font-inherit text-sm font-medium normal-case tracking-normal text-muted">{t('devolucao.emprestimo')}</span>
            <div className="modal-summary-person">
                <span className="modal-summary-avatar" data-summary="iniciais">{loan && gerarIniciais(loan.responsavel)}</span>
                <div>
                    <div className="modal-summary-title" data-summary="responsavel">{loan?.responsavel}</div>
                    <div className="modal-summary-sub" data-summary="aluno">{loan?.aluno}</div>
                </div>
            </div>
            <span className="modal-summary-row flex items-center gap-2.25 text-sm leading-cozy text-muted">
                <span className="icon-badge icon-badge--sm icon-badge--neutral"><Icone nome="schedule" /></span>
                {' '}
                <span data-summary="data">{loan && t('devolucao.retirado_em').replace('{data}', formatarDataCard(loan.createdAt))}</span>
            </span>
            <div className="flex flex-col gap-2 pt-0.5 max-440:gap-1.5" data-summary="itens-lista">
                <span className="font-inherit text-sm font-medium normal-case tracking-normal text-muted">{t('dashboard.itens_emprestados')}</span>
                <div className="flex flex-wrap gap-2 max-640:gap-1.5 baixa-1024:max-h-17.5 baixa-1024:overflow-y-auto">
                    {loan?.itens.map((item, i) => (
                        <span key={`${item.id}-${i}`} className="inline-flex items-center gap-1.5 min-w-0 py-1.25 px-2 border border-line rounded-sm bg-surface text-ink text-xs font-medium leading-tight">
                            <Icone nome={getEquipamentoIcon(item.id)} /><span className="min-w-0 whitespace-nowrap overflow-hidden text-ellipsis">{textoQuantidade(item)}</span>
                        </span>
                    ))}
                </div>
            </div>
        </div>
    );
}
