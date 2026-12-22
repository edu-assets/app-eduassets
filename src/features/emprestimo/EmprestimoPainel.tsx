import { useEffect, useLayoutEffect, useReducer, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { flushSync } from 'react-dom';
import { EVENTO_ABRIR_LOGIN } from '../../core/auth/guestMode.js';
import { bloquearSeConvidado } from '../../core/auth/guestGate.js';
import { isProfessor } from '../../core/auth/permissions.js';
import { getEquipamentos, subscribe as subscribeEquipamentos } from '../../core/state/equipamentoStore.js';
import { formatarDataHoraCurta, t } from '../../core/state/i18nStore.js';
import { getHistorico, getLoansAbertos, subscribe as subscribeLoans, subscribeHistorico } from '../../core/state/loanStore.js';
import { getResponsaveis, subscribe as subscribeResponsaveis } from '../../core/state/responsavelStore.js';
import { agora } from '../../core/time/serverClock.js';
import { criarDataAutoPicker, definirAgora, type FlatpickrInstance } from '../../core/ui/datepicker.js';
import { showToast } from '../../core/ui/index.js';
import { celebrarBotao } from '../../core/ui/motion.js';
import { ehAgendamento, inicioMaximoAgendamento } from '../../core/utils/estoque.js';
import { removerItemPorId } from '../../core/utils/listaItens.js';
import { limparErroCampo, sinalizarErroCampo } from '../../shared/forms/fieldErrors.js';
import { Botao } from '../../shared/react/Botao.js';
import { CampoData } from '../../shared/react/CampoData.js';
import { useAssinatura, useIdioma, useSessao } from '../../shared/react/hooks.js';
import { Icone } from '../../shared/react/Icone.js';
import { Opcoes } from '../../shared/react/Opcoes.js';
import { registrarComFluxo } from './agendamento.js';
import { ItensAdicionados } from './Itens.js';
import { devolucaoPrevistaImediata, formatarRetirada, limiteQuantidade, opcoesEquipamentos, opcoesResponsaveis } from './logic.js';
import { ListaResumo } from './Resumo.js';
import { SeletorPrazo, usePrazoAulas } from './SeletorPrazo.js';
import { adicionarItemComValidacao, registrarEmprestimo } from './service.js';
import { coletarSolicitantes } from './solicitantes.js';
import type { LoanDraft, LoanItemUI } from '../../types/index.js';

const LIMITE_OBSERVACAO = 250;
// F13: comes filled in; staff change it when they know the student's name.
const SOLICITANTE_PADRAO = 'Aluno';

/** The only screen where a guest tries to write says so in the page. */
function AvisoConvidado() {
    return (
        <div id="guest-loan-notice" className="guest-banner guest-banner--inline" role="status">
            <Icone nome="visibility" />
            <span className="guest-banner__text">{t('convidado.aviso')}</span>
            <button type="button" className="btn btn-primary guest-banner__login"
                onClick={() => document.dispatchEvent(new CustomEvent(EVENTO_ABRIR_LOGIN))}>{t('shell.entrar')}</button>
        </div>
    );
}

/** Names already used, for the browser's suggestions. Guests get masked data, so they never get any. */
export function SugestoesSolicitante() {
    const { autenticado } = useSessao();
    useAssinatura(subscribeLoans, subscribeHistorico);
    const nomes = autenticado ? coletarSolicitantes([...getLoansAbertos(), ...getHistorico().items]) : [];
    return <datalist id="solicitantes-sugestoes">{nomes.map((nome) => <option key={nome} value={nome} />)}</datalist>;
}

/** Pickup, deadline and "more than 5 min ahead" follow the clock while the page is open. */
function useRelogio(intervaloMs: number): void {
    const [, avancar] = useReducer((n: number) => n + 1, 0);
    useEffect(() => {
        const timer = window.setInterval(avancar, intervaloMs);
        return () => window.clearInterval(timer);
    }, [intervaloMs]);
}

function FormEmprestimo() {
    const { usuario } = useSessao();
    useAssinatura(subscribeEquipamentos, subscribeResponsaveis);
    useRelogio(30_000);
    const [itens, setItens] = useState<LoanItemUI[]>([]);
    const [responsavelId, setResponsavelId] = useState('');
    const [solicitante, setSolicitante] = useState(SOLICITANTE_PADRAO);
    const [equipamentoId, setEquipamentoId] = useState('');
    const [quantidade, setQuantidade] = useState('1');
    const [observacao, setObservacao] = useState('');
    /** Pickup chosen by the user; undefined while the field is automatic ("now"), null when it was cleared. */
    const [retirada, setRetirada] = useState<Date | null>();
    const [enviando, setEnviando] = useState(false);
    const equipamentoRef = useRef<HTMLSelectElement>(null);
    const quantidadeRef = useRef<HTMLInputElement>(null);
    const botaoRef = useRef<HTMLButtonElement>(null);
    const picker = useRef<FlatpickrInstance>(null);
    const prazo = usePrazoAulas(retirada ?? agora());

    // Teacher accounts lend in their own name: the server fills it, and hidden fields must not block the validation.
    const professor = isProfessor();
    const equipamentos = opcoesEquipamentos(getEquipamentos(), itens);
    const responsaveis = opcoesResponsaveis(getResponsaveis());
    // A choice that left the list (removed, deactivated, another session) does not come back with it.
    if (equipamentoId && !equipamentos.some((o) => String(o.id) === equipamentoId)) setEquipamentoId('');
    const responsavel = responsaveis.find((o) => String(o.id) === responsavelId);
    if (responsavelId && !responsavel) setResponsavelId('');

    const equipamento = getEquipamentos().find((eq) => String(eq.id) === equipamentoId);
    const limite = limiteQuantidade(equipamento, Number(quantidade) || 0, itens);
    const agendar = !!retirada && ehAgendamento(retirada, agora());

    // Not as a prop: the app-wide validation (fieldErrors) also sets and removes aria-invalid and fills the same slot.
    useLayoutEffect(() => {
        if (limite.erro) quantidadeRef.current!.setAttribute('aria-invalid', 'true');
        else limparErroCampo(quantidadeRef.current!);
    }, [limite.erro, equipamentoId, quantidade]);

    const adicionar = (): void => {
        if (!equipamento) return;
        const resultado = adicionarItemComValidacao(itens, { id: equipamentoId, nome: equipamento.modelo, quantidade: Number(quantidade) || 1 });
        if (!resultado.ok) {
            showToast(resultado.erro ?? t('feedback.estoque_insuficiente'), 'warning');
            return;
        }
        setItens(resultado.itens);
        limparErroCampo(equipamentoRef.current!);
        setEquipamentoId('');
        setQuantidade('1');
        equipamentoRef.current!.focus();
    };

    // F12: Enter on the equipment or the quantity adds the item instead of submitting the whole loan.
    const adicionarComEnter = (e: KeyboardEvent): void => {
        if (e.key !== 'Enter' || e.ctrlKey || e.metaKey) return;
        e.preventDefault();
        adicionar();
    };

    // The button is only "loading" while sending (the scheduling dialogs wait for the user).
    const enviar = async (rascunho: LoanDraft): Promise<unknown> => {
        setEnviando(true);
        try {
            return await registrarEmprestimo(rascunho);
        } finally {
            // Now, because the success check below goes on the button's class list, which this render rewrites.
            flushSync(() => setEnviando(false));
        }
    };

    const registrar = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
        e.preventDefault();
        if (bloquearSeConvidado()) return;
        if (!e.currentTarget.reportValidity()) return;
        // Business rule (at least one item): notice next to the equipment field, not a toast.
        if (!itens.length) {
            sinalizarErroCampo(equipamentoRef.current!, t('validation.emprestimo.sem_itens'));
            return;
        }

        const referencia = agora();
        const inicioFuturo = retirada && ehAgendamento(retirada, referencia) ? retirada : null;
        // Teacher: return time from the lesson selector (required); staff: end of the day.
        const prazoProfessor = professor ? prazo.fim : null;
        if (professor && !prazoProfessor) {
            showToast(t('emprestimo.prazo_obrigatorio'), 'warning');
            return;
        }

        // A loan now carries only the expected return: the server uses it for future availability.
        const dados: LoanDraft = {
            aluno: professor ? usuario?.nome ?? '' : solicitante,
            responsavelId: professor ? String(usuario?.responsavelId ?? '') : responsavelId,
            itens,
            dataRetiradaISO: retirada?.toISOString(),
            dataPrevistaDevolucaoISO: (prazoProfessor ?? devolucaoPrevistaImediata(referencia)).toISOString(),
            observacao
        };
        const duracaoMs = prazoProfessor ? prazoProfessor.getTime() - (inicioFuturo ?? referencia).getTime() : undefined;
        const desfecho = await registrarComFluxo({ dados, inicioFuturo, duracaoMs }, enviar);

        if (desfecho.tipo === 'cancelado') return;
        if (desfecho.tipo === 'erro') {
            showToast(desfecho.mensagem, 'error');
            return;
        }
        showToast(
            desfecho.agendado
                ? t('feedback.agendamento_registrado').replace('{data}', formatarDataHoraCurta(desfecho.inicio))
                : t('feedback.emprestimo_registrado'),
            'success'
        );
        // Registrar answers with a green check while the form clears for the next loan.
        celebrarBotao(botaoRef.current);
        setItens([]);
        setResponsavelId('');
        setSolicitante(SOLICITANTE_PADRAO);
        setEquipamentoId('');
        setQuantidade('1');
        setObservacao('');
        setRetirada(undefined);
        prazo.reset();
        if (picker.current) {
            definirAgora(picker.current);
            picker.current.input.classList.add('input-auto');
        }
    };

    return (
        <form id="form-emprestimo" className="emprestimo-layout" onSubmit={(e) => { void registrar(e); }}>
            <div className="form-emprestimo">
                <div className="form-section">
                    <p className="form-label">
                        {/* Section titles read as ink; the step number is the only brand mark. */}
                        <span className="min-w-6 font-mono text-sm font-normal text-brand-ink" aria-hidden="true">01</span>
                        <span>{t('emprestimo.dados_do_emprestimo')}</span>
                    </p>
                    <span className="form-label-description" data-oculto-professor="">{t('shell.informe_quem_esta_solicitando_e_os_detal')}</span>
                    <span className="form-label-description" data-so-professor="">{t('emprestimo.prazo_desc')}</span>
                    <div className="form-row">
                        <div className="form-group" data-oculto-professor="">
                            <label htmlFor="responsavel">{t('devolucao.responsavel')}</label>
                            <select name="responsavel" id="responsavel" required={!professor} data-msg-obrigatorio="validacao.responsavel"
                                value={responsavelId} onChange={(e) => setResponsavelId(e.target.value)}>
                                <Opcoes placeholder={t('emprestimo.responsavel_pelo_emprestimo')} opcoes={responsaveis} />
                            </select>
                        </div>
                        <div className="form-group" data-oculto-professor="">
                            <label htmlFor="solicitante">{t('shell.solicitante')}</label>
                            {/* F13: focusing selects the text, so typing a name replaces "Aluno". */}
                            <input id="solicitante" autoComplete="off" name="solicitante" list="solicitantes-sugestoes" required={!professor}
                                placeholder={t('shell.solicitante_do_emprestimo')} value={solicitante}
                                onChange={(e) => setSolicitante(e.target.value)} onFocus={(e) => e.target.select()} />
                            <SugestoesSolicitante />
                        </div>
                        <div className="form-group col-md">
                            <label htmlFor="data-emprestimo"><span>{t('shell.data_e_hora')}</span></label>
                            <span className="campo-data">
                                <CampoData id="data-emprestimo" name="data-emprestimo" required classeInicial="input-auto" refPicker={picker}
                                    criar={(input) => criarDataAutoPicker(input, { maxDate: () => inicioMaximoAgendamento(agora()), aoMudar: setRetirada })} />
                            </span>
                        </div>
                    </div>
                    <SeletorPrazo prazo={prazo} />
                </div>

                <div className="form-section">
                    <p className="form-label">
                        <span className="min-w-6 font-mono text-sm font-normal text-brand-ink" aria-hidden="true">02</span>
                        {t('shell.itens_do_emprestimo')}
                    </p>
                    <span className="form-label-description">{t('shell.itens_emprestimo_desc')}</span>
                    <div className="form-row">
                        <div className="form-group">
                            <label htmlFor="equipamento">{t('shell.equipamento')}</label>
                            <select className="max-640:w-full" name="equipamento" id="equipamento" ref={equipamentoRef} value={equipamentoId}
                                onKeyDown={adicionarComEnter} onChange={(e) => {
                                    setEquipamentoId(e.target.value);
                                    quantidadeRef.current!.focus();
                                    quantidadeRef.current!.select();
                                }}>
                                <Opcoes placeholder={t('shell.selecionar_equipamento')} opcoes={equipamentos} />
                            </select>
                        </div>
                        <div className="form-group col-sm">
                            <label htmlFor="quantidade">{t('shell.qtd')}</label>
                            <input type="number" id="quantidade" autoComplete="off" name="quantidade" min="1" max={limite.max} ref={quantidadeRef}
                                value={quantidade} onChange={(e) => setQuantidade(e.target.value)} onKeyDown={adicionarComEnter}
                                aria-describedby="quantidade-erro quantidade-aviso" />
                            <span className="form-error" id="quantidade-erro" role="alert" hidden={!limite.erro}>{limite.erro}</span>
                            <span className="form-aviso" id="quantidade-aviso" role="status" hidden={!limite.aviso}>{limite.aviso}</span>
                        </div>
                        <div className="form-group form-group-align-btn">
                            <label className="invisible-label">{t('shell.acao')}</label>
                            <button type="button" className="btn btn-neutral" id="btn-adicionar-item" disabled={!equipamentoId} onClick={adicionar}>
                                <Icone nome="add" /> {t('shell.adicionar')}
                            </button>
                        </div>
                    </div>
                    <ItensAdicionados itens={itens} aoRemover={(id) => setItens(removerItemPorId(itens, id))} />
                </div>

                <div className="form-section">
                    <p className="form-label">
                        <span className="min-w-6 font-mono text-sm font-normal text-brand-ink" aria-hidden="true">03</span>
                        {t('devolucao.resolver_nota')}
                        <span className="form-label-optional">{t('shell.opcional')}</span>
                    </p>
                    <span className="form-label-description">{t('shell.observacao_desc')}</span>
                    <div className="form-row">
                        <div className="form-group">
                            <label htmlFor="observacao" className="sr-only-label">{t('devolucao.resolver_nota')}</label>
                            <textarea id="observacao" name="observacao" rows={3} placeholder={t('shell.adicione_observacoes_sobre_o_emprestimo')}
                                maxLength={LIMITE_OBSERVACAO} aria-describedby="observacao-contador" value={observacao}
                                onChange={(e) => setObservacao(e.target.value)} />
                            <span className="form-hint text-right" id="observacao-contador" aria-live="polite">{`${observacao.length}/${LIMITE_OBSERVACAO}`}</span>
                        </div>
                    </div>
                </div>
            </div>

            <aside className="sticky top-6 flex flex-col gap-4 min-w-0 p-6 border border-band-line rounded-lg bg-band text-band-text max-1100:static emprestimo-resumo" aria-labelledby="emprestimo-resumo-titulo">
                <h3 className="m-0 text-lg font-semibold text-band-text" id="emprestimo-resumo-titulo">{t('shell.resumo_emprestimo')}</h3>
                <p className="-mt-3 mx-0 mb-0 text-sm text-band-muted">{t('shell.confira_antes_registrar')}</p>
                <ListaResumo responsavel={professor ? usuario?.nome ?? '' : responsavel?.label ?? ''} solicitante={solicitante} itens={itens}
                    data={retirada === null ? '' : formatarRetirada(retirada ?? agora())} prazo={prazo.fim} />
                <Botao ref={botaoRef} type="submit" className="btn btn-primary registrar-emprestimo exportar-resumo-btn" carregando={enviando}
                    aria-keyshortcuts="Control+Enter" data-agendar={agendar} data-requires-auth="">
                    <Icone nome={agendar ? 'event' : 'check'} />{t(agendar ? 'emprestimo.agendar' : 'emprestimo.registrar_emprestimo')}
                </Botao>
                <p className="atalho-dica-linha" aria-hidden="true">
                    <span>{t('atalhos.atalho')}</span> <kbd className="atalho-tecla">Ctrl</kbd> + <kbd className="atalho-tecla">Enter</kbd>
                </p>
            </aside>
        </form>
    );
}

export function EmprestimoPainel() {
    useIdioma();
    const { autenticado } = useSessao();
    return (
        <>
            <h2 className="panel-title">
                <span className="icon-badge icon-badge--lg icon-badge--primary"><Icone nome="open_in_new" /></span> {t('shell.comecar')}
            </h2>
            <p className="panel-subtitle">{t('shell.registrar_emprestimo_subtitulo')}</p>
            {!autenticado && <AvisoConvidado />}
            <div className="emprestimo-container">
                <div className="conteudo-container">
                    <FormEmprestimo />
                </div>
            </div>
        </>
    );
}
