import { createRef, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { marcarConcluido } from '../../core/ui/motion.js';
import { confirmarAcao, showToast } from '../../core/ui/index.js';
import { confirmarRetirada, editarAgendamento, excluirAgendamento, excluirEmprestimo, resolverExpirado } from '../../core/state/loanStore.js';
import type { ResolucaoExpirado } from '../../core/api/emprestimos.js';
import { criarDataHoraPicker, type FlatpickrInstance } from '../../core/ui/datepicker.js';
import { agora } from '../../core/time/serverClock.js';
import { limparErroCampo, sinalizarErroCampo } from '../../shared/forms/fieldErrors.js';
import { atualizarAgora } from '../../core/state/liveSync.js';
import { t, traduzirErro, formatarDataHoraCurta } from '../../core/state/i18nStore.js';
import { ApiError } from '../../core/api/apiClient.js';
import { bloquearSeConvidado } from '../../core/auth/guestGate.js';
import { isAdmin } from '../../core/auth/permissions.js';
import { CampoData } from '../../shared/react/CampoData.js';
import { cx } from '../../shared/react/classes.js';
import { Icone } from '../../shared/react/Icone.js';
import { formatarErroEstoque } from '../../core/utils/erroEstoque.js';
import { solicitarAgendamento } from '../emprestimo/agendamento.js';
import { ANTECEDENCIA_CONFIRMACAO_MS, estadoAgendamento, formatarJanela, type EstadoAgendamento } from './agendamento.js';
import type { EmprestimoPendenteDevolucao, LoanUI } from '../../types/index.js';

const ERRO_UNIDADES_NAO_DEVOLVIDAS = 'backend.emprestimos.unidades_nao_devolvidas';

function LinhaResumo({ icone, texto }: { icone: string; texto: string }) {
    return (
        <span className="modal-summary-row flex items-center gap-2.25 text-sm leading-cozy text-muted">
            <span className="icon-badge icon-badge--sm icon-badge--neutral"><Icone nome={icone} /></span>
            {' '}
            <span>{texto}</span>
        </span>
    );
}

/** Resumo do agendamento (solicitante, janela e itens) para os modais de confirmação. */
function ResumoAgendamento({ loan }: { loan: LoanUI }) {
    const { inicio, fim } = estadoAgendamento(loan);
    return (
        <div className="modal-summary-panel">
            <LinhaResumo icone="person" texto={`${loan.aluno} · ${loan.responsavel}`} />
            <LinhaResumo icone="event" texto={formatarJanela(inicio, fim)} />
            <div className="flex flex-col gap-2 pt-0.5 max-440:gap-1.5">
                <span className="font-inherit text-sm font-medium normal-case tracking-normal text-muted">{t('agendamento.itens')}</span>
                <div className="flex flex-wrap gap-2 max-640:gap-1.5 baixa-1024:max-h-17.5 baixa-1024:overflow-y-auto">
                    {loan.itens.map((item, i) => (
                        <span key={`${item.id}-${i}`} className="inline-flex items-center gap-1.5 min-w-0 py-1.25 px-2 border border-line rounded-sm bg-surface text-ink text-xs font-medium leading-tight">
                            <Icone nome="inventory_2" /><span className="min-w-0 whitespace-nowrap overflow-hidden text-ellipsis">{`${item.quantidade}x ${item.nome}`}</span>
                        </span>
                    ))}
                </div>
            </div>
        </div>
    );
}

function ehErroUnidadesNaoDevolvidas(erro: unknown): erro is ApiError {
    return erro instanceof ApiError && erro.status === 409 && erro.payload?.erro === ERRO_UNIDADES_NAO_DEVOLVIDAS;
}

function Pendentes({ pendentes }: { pendentes: EmprestimoPendenteDevolucao[] }) {
    return (
        <div className="modal-summary-panel">
            {pendentes.map((p) => (
                <LinhaResumo key={p.id} icone="assignment_late" texto={t('devolucao.pendente_item')
                    .replace('{solicitante}', p.solicitanteNome)
                    .replace('{data}', formatarDataHoraCurta(p.dataPrevistaDevolucao) || '—')} />
            ))}
        </div>
    );
}

/** Empréstimos que ainda seguram as unidades deste agendamento (409): lista quem precisa devolver. */
export async function mostrarPendentesDevolucao(pendentes: EmprestimoPendenteDevolucao[]): Promise<void> {
    await confirmarAcao({
        titulo: t(ERRO_UNIDADES_NAO_DEVOLVIDAS),
        mensagem: t('devolucao.pendentes_titulo'),
        detalhes: pendentes.length ? <Pendentes pendentes={pendentes} /> : undefined,
        rotuloConfirmar: 'controle.entendi',
        variante: 'error',
        icone: 'assignment_late'
    });
}

/** Confirma a retirada de um agendamento (modal informativo; trata o 409 de unidades ainda não devolvidas). */
export async function confirmarRetiradaAgendamento(loan: LoanUI): Promise<boolean> {
    if (bloquearSeConvidado()) return false;
    if (!estadoAgendamento(loan).podeConfirmar) return false;

    const confirmado = await confirmarAcao({
        titulo: t('devolucao.confirmar_retirada_titulo'),
        mensagem: t('devolucao.confirmar_retirada_mensagem'),
        detalhes: <ResumoAgendamento loan={loan} />,
        rotuloConfirmar: 'devolucao.confirmar_retirada',
        variante: 'info',
        icone: 'how_to_reg'
    });
    if (!confirmado) return false;

    // The picked-up schedule leaves the Agendamentos list in green.
    marcarConcluido(loan.id);
    try {
        await confirmarRetirada(loan.id);
        showToast(t('feedback.retirada_confirmada'), 'success');
        return true;
    } catch (erro) {
        if (ehErroUnidadesNaoDevolvidas(erro)) {
            const pendentes = erro.payload?.emprestimosPendentes;
            await mostrarPendentesDevolucao(Array.isArray(pendentes) ? pendentes as EmprestimoPendenteDevolucao[] : []);
        } else {
            showToast(traduzirErro(erro, 'feedback.erro_confirmar_retirada'), 'error');
        }
        // Outra pessoa pode ter confirmado/excluído antes: atualiza a lista em vez de esperar o próximo ciclo.
        void atualizarAgora();
        return false;
    }
}

/** Changes the time and the items of a schedule that has not expired; the server checks the units again. */
export async function editarAgendamentoComModal(loan: LoanUI): Promise<void> {
    if (bloquearSeConvidado()) return;
    const { inicio, fim } = estadoAgendamento(loan);
    const novo = await solicitarAgendamento('edicao', inicio, loan.itens, fim ? fim.getTime() - inicio.getTime() : undefined, loan.id);
    if (!novo) return;
    try {
        await editarAgendamento(loan.id, novo.inicio, novo.fim, novo.itens.map((item) => ({ equipamentoId: Number(item.id), quantidade: item.quantidade })));
        showToast(t('feedback.agendamento_atualizado'), 'success');
    } catch (erro) {
        showToast(formatarErroEstoque(erro, 'feedback.erro_atualizar_agendamento'), 'error');
        void atualizarAgora();
    }
}

/** Exclui um agendamento (ex.: quem não compareceu), depois de confirmar. */
export async function excluirAgendamentoComConfirmacao(loan: LoanUI): Promise<boolean> {
    if (bloquearSeConvidado()) return false;

    const confirmado = await confirmarAcao({
        titulo: t('devolucao.excluir_agendamento_titulo'),
        mensagem: t('devolucao.excluir_agendamento_mensagem'),
        detalhes: <ResumoAgendamento loan={loan} />,
        rotuloConfirmar: 'devolucao.excluir_agendamento',
        variante: 'error',
        icone: 'event_busy'
    });
    if (!confirmado) return false;

    try {
        await excluirAgendamento(loan.id);
        showToast(t('feedback.agendamento_excluido'), 'success');
        return true;
    } catch (erro) {
        showToast(traduzirErro(erro, 'feedback.erro_excluir_agendamento'), 'error');
        void atualizarAgora();
        return false;
    }
}

/** Exclui um empréstimo em andamento registrado por engano (as unidades voltam ao estoque), depois de confirmar. */
export async function excluirEmprestimoComConfirmacao(loan: LoanUI): Promise<boolean> {
    if (bloquearSeConvidado()) return false;

    const confirmado = await confirmarAcao({
        titulo: t('devolucao.excluir_emprestimo_titulo'),
        mensagem: t('devolucao.excluir_emprestimo_mensagem'),
        rotuloConfirmar: 'devolucao.excluir_emprestimo',
        variante: 'error',
        icone: 'delete'
    });
    if (!confirmado) return false;

    try {
        await excluirEmprestimo(loan.id);
        showToast(t('feedback.emprestimo_excluido'), 'success');
        return true;
    } catch (erro) {
        showToast(traduzirErro(erro, 'feedback.erro_excluir_emprestimo'), 'error');
        // Prazo vencido, já devolvido ou excluído por outra pessoa: atualiza a lista.
        void atualizarAgora();
        return false;
    }
}

const NOTA_MINIMA = 5;
const NOTA_MAXIMA = 500;

const OPCOES: Array<{ valor: ResolucaoExpirado; icone: string; titulo: string; descricao: string }> = [
    { valor: 'NAO_RETIRADO', icone: 'event_busy', titulo: 'devolucao.resolver_nao_retirado', descricao: 'devolucao.resolver_nao_retirado_desc' },
    { valor: 'RETIRADO', icone: 'how_to_reg', titulo: 'devolucao.resolver_retirado', descricao: 'devolucao.resolver_retirado_desc' }
];

interface Resolucao { resolucao: ResolucaoExpirado; nota: string; dataRetirada?: string }
interface FormResolver { validar: () => boolean; coletar: () => Resolucao }

function CamposResolver({ loan, inicio, ref }: { loan: LoanUI; inicio: Date; ref: Ref<FormResolver> }) {
    const [resolucao, setResolucao] = useState<ResolucaoExpirado | null>(null);
    const [faltaEscolha, setFaltaEscolha] = useState(false);
    const [nota, setNota] = useState('');
    const picker = useRef<FlatpickrInstance>(null);
    const grupoHora = useRef<HTMLDivElement>(null);
    const campoNota = useRef<HTMLTextAreaElement>(null);

    useImperativeHandle(ref, () => ({
        validar: () => {
            let ok = Boolean(resolucao);
            setFaltaEscolha(!resolucao);
            if (resolucao === 'RETIRADO') {
                const input = grupoHora.current!.querySelector('input')!;
                limparErroCampo(input);
                if (!picker.current?.selectedDates[0]) {
                    sinalizarErroCampo(input, t('devolucao.resolver_erro_hora'));
                    ok = false;
                }
            }
            limparErroCampo(campoNota.current!);
            if (nota.trim().length < NOTA_MINIMA) {
                sinalizarErroCampo(campoNota.current!, t('devolucao.resolver_erro_nota'));
                ok = false;
            }
            return ok;
        },
        coletar: () => {
            const hora = picker.current?.selectedDates[0];
            return {
                resolucao: resolucao as ResolucaoExpirado,
                nota: nota.trim(),
                ...(resolucao === 'RETIRADO' && hora && { dataRetirada: hora.toISOString() })
            };
        }
    }));

    return (
        <div className="modal-fields resolver-expirado">
            <ResumoAgendamento loan={loan} />
            <div className="resolver-expirado-opcoes" role="group" aria-label={t('devolucao.resolver_o_que_houve')}>
                {OPCOES.map(({ valor, icone, titulo, descricao }) => (
                    <button key={valor} type="button" className={cx('exportar-tipo-card', resolucao === valor && 'active')} data-resolucao={valor}
                        aria-pressed={resolucao === valor} onClick={() => { setResolucao(valor); setFaltaEscolha(false); }}>
                        <span className="exportar-tipo-icon"><Icone nome={icone} /></span>
                        <span className="flex flex-col gap-0.5 min-w-0 wrap-anywhere">
                            <span className="exportar-tipo-titulo">{t(titulo)}</span>
                            <span className="exportar-tipo-desc">{t(descricao)}</span>
                        </span>
                        <Icone nome="check_circle" className="exportar-tipo-check" />
                    </button>
                ))}
            </div>
            <p className="form-error resolver-expirado-erro-opcao" role="alert" hidden={!faltaEscolha}>{t('devolucao.resolver_escolha')}</p>
            <div className="form-group resolver-expirado-hora" hidden={resolucao !== 'RETIRADO'} ref={grupoHora}>
                <label htmlFor="resolver-retirada">{t('devolucao.resolver_hora_real')}</label>
                {/* Default: the scheduled start; allowed from 30 min before it up to now (the API checks the same). */}
                <CampoData id="resolver-retirada" semIcone refPicker={picker} criar={(input) => criarDataHoraPicker(input, {
                    defaultDate: inicio,
                    minDate: () => new Date(inicio.getTime() - ANTECEDENCIA_CONFIRMACAO_MS),
                    maxDate: () => agora(),
                    aoMudar: () => limparErroCampo(input)
                })} />
            </div>
            <div className="form-group">
                <label htmlFor="resolver-nota">{t('devolucao.resolver_nota')}</label>
                <textarea id="resolver-nota" rows={3} maxLength={NOTA_MAXIMA} placeholder={t('devolucao.resolver_nota_placeholder')} ref={campoNota}
                    value={nota} onChange={(e) => setNota(e.target.value)} />
            </div>
        </div>
    );
}

/**
 * Resolve um agendamento expirado (decisão de 14/12): a pessoa diz o que aconteceu. "Não retirado" encerra; "Retirado
 * sem confirmação" pede o horário real e vira empréstimo em andamento. A nota é obrigatória nas duas saídas.
 */
export async function resolverAgendamentoExpirado(loan: LoanUI): Promise<boolean> {
    if (bloquearSeConvidado()) return false;
    const estado = estadoAgendamento(loan);
    if (estado.situacao !== 'expirado') return false;
    if (!isAdmin()) {
        showToast(t('devolucao.resolver_so_admin'), 'warning');
        return false;
    }

    const campos = createRef<FormResolver>();
    const resultado = await confirmarAcao<Resolucao>({
        titulo: t('devolucao.resolver_titulo'),
        mensagem: t('devolucao.resolver_mensagem'),
        rotuloConfirmar: 'devolucao.resolver',
        variante: 'warning',
        icone: 'pending_actions',
        conteudo: {
            elemento: <CamposResolver loan={loan} inicio={estado.inicio} ref={campos} />,
            validar: () => campos.current!.validar(),
            coletar: () => campos.current!.coletar()
        }
    });
    if (!resultado) return false;

    marcarConcluido(loan.id);
    try {
        await resolverExpirado(loan.id, resultado);
        showToast(t(resultado.resolucao === 'RETIRADO' ? 'feedback.expirado_retirado' : 'feedback.expirado_nao_retirado'), 'success');
        return true;
    } catch (erro) {
        if (ehErroUnidadesNaoDevolvidas(erro)) {
            const pendentes = erro.payload?.emprestimosPendentes;
            await mostrarPendentesDevolucao(Array.isArray(pendentes) ? pendentes as EmprestimoPendenteDevolucao[] : []);
        } else {
            showToast(traduzirErro(erro, 'feedback.erro_resolver_expirado'), 'error');
        }
        void atualizarAgora();
        return false;
    }
}

/**
 * Primary action of a schedule: "Confirmar retirada", or "Resolver" (warning) once the window has expired.
 * Only administrators resolve an expired schedule (14/12); others see the button disabled with the reason as title.
 */
export function papelAcaoAgendamento(estado: EstadoAgendamento, admin: boolean = isAdmin()): {
    chave: string; titulo: string; icone: string; classe: string; habilitado: boolean;
} {
    if (estado.situacao === 'expirado') {
        return {
            chave: 'devolucao.resolver', titulo: admin ? 'devolucao.resolver' : 'devolucao.resolver_so_admin',
            icone: 'pending_actions', classe: 'btn-warning', habilitado: admin,
        };
    }
    return { chave: 'devolucao.confirmar_retirada', titulo: 'devolucao.confirmar_retirada', icone: 'how_to_reg', classe: 'btn-primary', habilitado: estado.podeConfirmar };
}

/** The schedule's primary button: confirm the pickup, or resolve it once the window has expired. */
export function acaoPrincipalAgendamento(loan: LoanUI): Promise<boolean> {
    return estadoAgendamento(loan).situacao === 'expirado' ? resolverAgendamentoExpirado(loan) : confirmarRetiradaAgendamento(loan);
}
