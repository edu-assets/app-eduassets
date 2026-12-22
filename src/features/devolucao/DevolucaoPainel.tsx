import { useEffect, useReducer, useRef, useState } from 'react';
import { bloquearSeConvidado } from '../../core/auth/guestGate.js';
import { LAYOUT_EMPILHADO_BREAKPOINT } from '../../core/constants/breakpoints.js';
import { subscribe as subscribeAuth } from '../../core/state/authStore.js';
import { subscribe as subscribeEquipamentos } from '../../core/state/equipamentoStore.js';
import { t } from '../../core/state/i18nStore.js';
import { getAgendamentos, getLoansAbertos, returnLoans, subscribe as subscribeLoans } from '../../core/state/loanStore.js';
import { aoTrocarSessao } from '../../core/state/sessionChange.js';
import { agora } from '../../core/time/serverClock.js';
import { confirmarAcao, showToast } from '../../core/ui/index.js';
import { animarTroca, marcarConcluido } from '../../core/ui/motion.js';
import { ehLayoutEmpilhado } from '../../core/utils/viewport.js';
import { semDadosProntos } from '../../shared/components/loadState.js';
import { propsAba, teclasDasAbas } from '../../shared/react/abas.js';
import { cx } from '../../shared/react/classes.js';
import { Carga, EstadoVazio, SemResultados } from '../../shared/react/estados.js';
import { useAssinatura, useEstadoCarga, useEvento, useIdioma, useUltimo } from '../../shared/react/hooks.js';
import { Icone } from '../../shared/react/Icone.js';
import { ListaAnimada } from '../../shared/react/ListaAnimada.js';
import { BarraLote, useSelecaoLote } from '../../shared/react/selecaoLote.js';
import { CabecalhoTabela, CartaoEmprestimo, CartoesAgendamento } from './Cartoes.js';
import { ConfirmarDevolucao, type PedidoDevolucao } from './ConfirmarDevolucao.js';
import { Detalhe } from './Detalhe.js';
import { criarFiltroDevolucoes, filtrarOrdenarAgendamentos, filtrarOrdenarDevolucoes, type FiltroDevolucoes, type OrdemDevolucoes } from './filtro.js';
import { resumoParcial } from './quantidades.js';
import type { LoanItemUI, LoanUI } from '../../types/index.js';

/** Reavalia badges e botões dos agendamentos conforme o relógio avança. */
export const INTERVALO_ATUALIZACAO_AGENDAMENTOS_MS = 30_000;

type Aba = 'andamento' | 'agendamentos';

/** Open detail. `sobreposto`: over the list (stacked layout only). */
interface EstadoDetalhe { id: number; rascunho: LoanItemUI[] | null; sobreposto: boolean }

/** F42: several returns at once (e.g. the whole class at the bell), each one in full. */
async function devolverLote(ids: string[]): Promise<boolean> {
    if (bloquearSeConvidado()) return false;
    const loans = getLoansAbertos().filter((l) => ids.includes(String(l.id)));
    if (!loans.length) return true;
    const ok = await confirmarAcao({
        titulo: t('lote.devolver_titulo').replace('{n}', String(loans.length)),
        mensagem: t('lote.devolver_mensagem'),
        detalhes: <ul className="lote-resumo">{loans.map((l) => <li key={l.id}>{`${l.responsavel} · ${l.aluno}`}</li>)}</ul>,
        rotuloConfirmar: 'lote.devolver',
        variante: 'info',
        icone: 'assignment_return'
    });
    if (!ok) return false;
    loans.forEach((l) => marcarConcluido(l.id));
    const { devolvidos, falhas } = await returnLoans(loans.map((l) => l.id));
    if (devolvidos.length) showToast(t('lote.devolvidos').replace('{n}', String(devolvidos.length)), 'success');
    if (falhas.length) showToast(t('lote.falhas').replace('{n}', String(falhas.length)), 'error');
    return true;
}

export function DevolucaoPainel() {
    useIdioma();
    useAssinatura(subscribeLoans, subscribeEquipamentos, subscribeAuth);
    const carga = useEstadoCarga('emprestimos');
    // A aba não é lembrada entre sessões: cada abertura do app começa em "Em andamento".
    const [aba, setAba] = useState<Aba>('andamento');
    const [filtro, setFiltro] = useState(criarFiltroDevolucoes);
    const [detalhe, setDetalhe] = useState<EstadoDetalhe | null>(null);
    const [pedido, setPedido] = useState<PedidoDevolucao | null>(null);
    const [devolvendo, setDevolvendo] = useState(false);
    const pedidoAtual = useUltimo(pedido);
    const campoBusca = useRef<HTMLInputElement>(null);
    const conteudoDetalhe = useRef<HTMLDivElement>(null);

    const referencia = agora();
    const abertos = getLoansAbertos();
    const agendados = getAgendamentos();
    const agendamentos = aba === 'agendamentos';
    const base = agendamentos ? agendados : abertos;
    const visiveis = semDadosProntos(carga) ? [] : agendamentos ? filtrarOrdenarAgendamentos(base, filtro) : filtrarOrdenarDevolucoes(base, filtro);
    const lote = useSelecaoLote(agendamentos ? [] : visiveis.filter((l) => !l.restrito).map((l) => l.id));

    // The open loan left the list (returned, other tab, search): the panel closes, and stays closed if it comes back.
    const loanAberto = detalhe ? visiveis.find((l) => l.id === detalhe.id) : undefined;
    if (detalhe && !loanAberto) setDetalhe(null);

    // O timer só existe enquanto há agendamentos na tela (aba aberta e lista não vazia).
    const [, avancarRelogio] = useReducer((n: number) => n + 1, 0);
    const relogioLigado = agendamentos && agendados.length > 0;
    useEffect(() => {
        if (!relogioLigado) return undefined;
        const timer = window.setInterval(avancarRelogio, INTERVALO_ATUALIZACAO_AGENDAMENTOS_MS);
        return () => window.clearInterval(timer);
    }, [relogioLigado]);

    useEffect(() => aoTrocarSessao(() => {
        setFiltro((f) => ({ ...f, termo: '' }));
        setAba('andamento');
    }), []);
    useEvento<KeyboardEvent>(document, 'keydown', (e) => {
        if (e.key === 'Escape' && detalhe?.sobreposto) setDetalhe(null);
    });
    useEvento(window, 'resize', () => {
        if (detalhe?.sobreposto && !ehLayoutEmpilhado(LAYOUT_EMPILHADO_BREAKPOINT)) setDetalhe({ ...detalhe, sobreposto: false });
    });

    const abrirDetalhe = (loan: LoanUI): void => {
        // First open: the panel slides in (CSS). Already open: only the content changes, so only it fades.
        animarTroca(conteudoDetalhe.current);
        setDetalhe({ id: loan.id, rascunho: null, sobreposto: ehLayoutEmpilhado(LAYOUT_EMPILHADO_BREAKPOINT) });
    };
    const abrirDevolucao = (loan: LoanUI, comProblema = false): void => {
        setPedido({ loan, n: (pedido?.n ?? 0) + 1, comProblema });
        setDevolvendo(true);
    };
    const limparBusca = (): void => {
        setFiltro({ ...filtro, termo: '' });
        campoBusca.current?.focus();
    };

    return (
        <>
            <h2 className="panel-title">
                <span className="icon-badge icon-badge--lg icon-badge--warning"><Icone nome="assignment_return" /></span>
                {` ${t('shell.devolucoes')}`}
            </h2>
            {/* F11: the subtitle follows the tab. */}
            <p className="panel-subtitle">{t(agendamentos ? 'devolucao.subtitulo_agendamentos' : 'shell.emprestimos_em_aberto_aguardando_devoluc')}</p>
            <ConfirmarDevolucao pedido={pedido} aberto={devolvendo} aoFechar={() => setDevolvendo(false)}
                aoConcluir={(feito) => { if (feito === pedidoAtual.current) setDevolvendo(false); }} />
            <div className="devolucao-layout">
                <div className="flex-auto min-w-0 flex flex-col">
                    <div className="controle-tabs-row devolucao-abas-row">
                        <div className="controle-tabs" id="devolucao-abas" role="tablist" aria-label={t('shell.devolucoes')} onKeyDown={teclasDasAbas}>
                            {/* F20: one tab spec on every screen, icon + name (+ count). */}
                            {(['andamento', 'agendamentos'] as const).map((id) => (
                                <button key={id} {...propsAba(aba === id)} className={cx('controle-tab-link', aba === id && 'active')} id={`devolucao-tab-${id}`}
                                    aria-controls="lista-devolucoes-items" data-tab={id} onClick={() => setAba(id)}>
                                    <Icone nome={id === 'agendamentos' ? 'event' : 'assignment_return'} />
                                    {id === 'agendamentos'
                                        ? t('devolucao.aba_agendamentos_n').replace('{n}', String(agendados.length))
                                        : t('devolucao.aba_em_andamento_n').replace('{n}', String(abertos.length))}
                                </button>
                            ))}
                        </div>
                    </div>
                    <div id="devolucao-ferramentas" className="flex flex-wrap items-center gap-y-2 gap-x-2.5 pb-2.5 max-600:flex-col max-600:items-stretch">
                        <div className="controle-busca-wrap devolucao-busca-wrap">
                            <Icone nome="search" />
                            <input type="text" id="devolucao-busca" ref={campoBusca} value={filtro.termo} placeholder={t('devolucao.buscar_placeholder')}
                                aria-label={t('devolucao.buscar_placeholder')} autoComplete="off" aria-keyshortcuts="/" onChange={(e) => setFiltro({ ...filtro, termo: e.target.value })} />
                            <kbd className="atalho-dica" aria-hidden="true">/</kbd>
                        </div>
                        <Ordem agendamentos={agendamentos} filtro={filtro} aoMudar={(ordem) => setFiltro({ ...filtro, ordem })} />
                    </div>
                    {/* The rows glide only when the list itself changes, not when the detail panel opens beside it. */}
                    <ListaAnimada id="lista-devolucoes-items" role="tabpanel" aria-labelledby={`devolucao-tab-${aba}`} aria-busy={carga === 'carregando' || undefined}
                        seletor=".devolucao-item" versao={visiveis.map((l) => `${l.id}:${resumoParcial(l.itens)?.faltam ?? ''}`).join()}>
                        <Carga chave="emprestimos" linhas={5}>
                            {!visiveis.length
                                ? base.length > 0 && filtro.termo.trim()
                                    ? <SemResultados consulta={filtro.termo} aoLimpar={limparBusca} className="devolucao-vazia flex flex-col items-center justify-center gap-4.5 py-17.5 px-5 w-full" tituloClass="devolucao-vazia-texto" />
                                    : <EstadoVazio className="devolucao-vazia flex flex-col items-center justify-center gap-4.5 py-17.5 px-5 w-full" ilustracao="tudoDevolvido" tituloClass="devolucao-vazia-texto" subtituloClass="devolucao-vazia-sub"
                                        titulo={t(agendamentos ? 'devolucao.agendamentos_vazio' : 'devolucao.emprestimos_aparecerao_aqui')}
                                        subtitulo={t(agendamentos ? 'devolucao.agendamentos_vazio_sub' : 'devolucao.registre_um_novo_emprestimo_para_comecar')} />
                                : agendamentos
                                    ? <CartoesAgendamento loans={visiveis} referencia={referencia} idAberto={detalhe?.id ?? null} aoAbrir={abrirDetalhe} />
                                    : <>
                                        <CabecalhoTabela />
                                        {visiveis.map((loan) => (
                                            <CartaoEmprestimo key={loan.id} loan={loan} selecionado={loan.id === detalhe?.id} lote={lote} aoAbrir={abrirDetalhe} aoDevolver={abrirDevolucao} />
                                        ))}
                                    </>}
                        </Carga>
                    </ListaAnimada>
                    <BarraLote selecao={lote} rotulo="lote.devolver" icone="assignment_return" aoExecutar={devolverLote} />
                </div>
                <Detalhe loan={loanAberto} rascunho={(loanAberto && detalhe?.rascunho) ?? null} sobreposto={!!loanAberto && !!detalhe?.sobreposto} referencia={referencia}
                    refConteudo={conteudoDetalhe} aoEditar={(rascunho) => setDetalhe((d) => d && { ...d, rascunho })}
                    aoFechar={() => setDetalhe(null)} aoReabrir={abrirDetalhe} aoDevolver={abrirDevolucao} />
            </div>
        </>
    );
}

/** F44: future bookings sort by "nearest/farthest", loans by "oldest/newest". */
function Ordem({ agendamentos, filtro, aoMudar }: { agendamentos: boolean; filtro: FiltroDevolucoes; aoMudar: (ordem: OrdemDevolucoes) => void }) {
    const opcoes: Array<[ordem: OrdemDevolucoes, icone: string, chave: string]> = [
        ['antigos', 'arrow_upward', agendamentos ? 'devolucao.mais_proximos_primeiro' : 'devolucao.mais_antigos_primeiro'],
        ['recentes', 'arrow_downward', agendamentos ? 'devolucao.mais_distantes_primeiro' : 'devolucao.mais_recentes_primeiro']
    ];
    return (
        <div className="devolucao-ordem flex-none inline-flex p-0.75 gap-0.5 min-h-10 box-border bg-input border border-input-line rounded-md max-600:flex max-600:w-full" id="devolucao-ordem" role="group" aria-label={t('devolucao.ordenar')}>
            {opcoes.map(([ordem, icone, chave]) => (
                <button key={ordem} type="button" className={cx('devolucao-ordem-opcao', filtro.ordem === ordem && 'is-active')} data-ordem={ordem}
                    aria-pressed={filtro.ordem === ordem} onClick={(e) => { e.currentTarget.focus(); aoMudar(ordem); }}>
                    <Icone nome={icone} />
                    <span>{t(chave)}</span>
                </button>
            ))}
        </div>
    );
}
