import { showToast } from '../../core/ui/index.js';
import { getLoadStatus, tentarNovamente } from '../../core/state/loadStatus.js';
import { carregarMaisHistorico, definirFiltrosHistorico, getFiltrosHistorico, getHistorico } from '../../core/state/loanStore.js';
import { formatarDataHoraCurta, t } from '../../core/state/i18nStore.js';
import { getEquipamentoIcon } from '../../core/utils/equipamentoIcons.js';
import { Botao } from '../../shared/react/Botao.js';
import { cx } from '../../shared/react/classes.js';
import { ErroCarga, Esqueleto, SemResultados } from '../../shared/react/estados.js';
import { Icone } from '../../shared/react/Icone.js';
import { PessoaProtegida } from '../../shared/react/Pessoa.js';
import { IndicadorStatus, StatusBadge } from '../../shared/react/StatusBadge.js';
import { estadoAgendamento } from '../devolucao/agendamento.js';
import { teclaDaLinha } from './Estoque.js';
import { PERIODO_CHIPS, STATUS_CHIPS, haFiltrosAtivos, intervaloDoPeriodo, periodoAtivo } from './filtros.js';
import type { LoanItemUI, LoanUI } from '../../types/index.js';

const LIMITE_CHIPS = 2;

/** Loan status for Histórico and its inspector. A booking whose window has ended reads "Expirado", as in Devoluções (F6). */
export function StatusEmprestimo({ loan }: { loan: LoanUI }) {
    return loan.status === 'agendado' && estadoAgendamento(loan).situacao === 'expirado'
        ? <IndicadorStatus modificador="expirado" texto={t('devolucao.badge_expirado')} />
        : <StatusBadge status={loan.status} />;
}

interface Props {
    /** What the list shows (already filtered locally, for guests). */
    loans: LoanUI[];
    marcado?: string | null;
    aoAbrir: (id: string) => void;
    /** "Limpar filtros", from the filter bar or the empty state. */
    aoLimpar: () => void;
}

/** Content of the Histórico tab. The store's paged state drives skeleton, error, count and "Carregar mais". */
export function Historico({ loans, marcado, aoAbrir, aoLimpar }: Props) {
    const historico = getHistorico();
    const filtros = getFiltrosHistorico();
    let estado = getLoadStatus('emprestimos').status;
    // A filter change reloads from scratch after the first load: the list has its own skeleton and error.
    if (estado === 'pronto' && !historico.items.length) {
        if (historico.carregando) estado = 'carregando';
        else if (historico.erro) estado = 'erro';
    }
    const pronto = estado !== 'carregando' && estado !== 'erro';
    const vazio = pronto && !loans.length;
    const temMais = historico.nextCursor !== null;
    const paginacao = pronto && (loans.length > 0 || temMais);

    const carregarMais = async (): Promise<void> => {
        await carregarMaisHistorico();
        const { erro } = getHistorico();
        if (erro) showToast(erro, 'error');
    };

    return (
        <>
            <Filtros aoLimpar={aoLimpar} />
            <div className="historico-header">
                <span>{t('devolucao.responsavel')}</span>
                <span>{t('shell.solicitante')}</span>
                <span>{t('shell.retirada')}</span>
                <span>{t('shell.devolucao')}</span>
                <span>{t('shell.itens')}</span>
                <span>{t('shell.status')}</span>
            </div>
            <div className="historico-lista" id="historico-lista" aria-busy={estado === 'carregando' || undefined}>
                {estado === 'carregando' ? <Esqueleto linhas={5} />
                    : estado === 'erro' ? <ErroCarga aoTentar={() => { void tentarNovamente('emprestimos'); }} />
                        : loans.map((loan) => <Linha key={loan.id} loan={loan} marcada={marcado === String(loan.id)} aoAbrir={aoAbrir} />)}
            </div>
            <div className="historico-paginacao" id="historico-paginacao" hidden={!paginacao}>
                <span className="historico-paginacao-texto" id="historico-contagem" aria-live="polite">
                    {paginacao && textoContagemHistorico(loans.length)}
                </span>
                <Botao className="btn btn-neutral btn-sm" id="btn-historico-carregar-mais" hidden={!temMais}
                    carregando={historico.carregando} onClick={() => { void carregarMais(); }}>
                    {t('dashboard.historico_carregar_mais')}
                </Botao>
            </div>
            <div className={cx('historico-vazio devolucao-detalhe-empty', !vazio && 'is-hidden')} id="historico-vazio">
                {vazio && (haFiltrosAtivos(filtros)
                    ? <SemResultados consulta={filtros.q ?? ''} limpar="filtros" aoLimpar={aoLimpar} className="estado-vazio-resultados" />
                    : <><Icone nome="history" /><p>{t('shell.nenhum_emprestimo_registrado_ainda')}</p></>)}
            </div>
        </>
    );
}

/** "Mostrando N empréstimos" (já traduzido). */
function textoContagemHistorico(quantidade: number): string {
    return quantidade === 1
        ? t('dashboard.historico_mostrando_um')
        : t('dashboard.historico_mostrando').replace('{n}', String(quantidade));
}

const STATUS_DA_API = ['ABERTO', 'DEVOLVIDO', 'AGENDADO', 'NAO_RETIRADO'] as const;

export function Filtros({ aoLimpar }: { aoLimpar: () => void }) {
    const filtros = getFiltrosHistorico();
    const statusAtual = filtros.status ?? 'TODOS';
    const periodo = periodoAtivo(filtros);
    return (
        <div id="historico-filtros" className="historico-filtros" role="region" aria-label={t('dashboard.filtros_historico')}>
            <div className="historico-filtro-grupo" role="group" aria-label={t('shell.status')}>
                <span className="historico-filtro-rotulo">{t('shell.status')}</span>
                {STATUS_CHIPS.map(({ valor, chave }) => (
                    <Chip key={valor} grupo="status" valor={valor} chave={chave} ativo={valor === statusAtual}
                        aoClicar={() => { void definirFiltrosHistorico({ status: STATUS_DA_API.find((s) => s === valor) }); }} />
                ))}
            </div>
            <div className="historico-filtro-grupo" role="group" aria-label={t('shell.periodo')}>
                <span className="historico-filtro-rotulo">{t('shell.periodo')}</span>
                {PERIODO_CHIPS.map(({ valor, chave }) => (
                    <Chip key={valor} grupo="periodo" valor={valor} chave={chave} ativo={valor === periodo}
                        aoClicar={() => { void definirFiltrosHistorico(intervaloDoPeriodo(valor)); }} />
                ))}
            </div>
            {haFiltrosAtivos(filtros) && (
                <button type="button" className="btn btn-neutral btn-sm historico-filtros-limpar" data-filtro-limpar="" onClick={aoLimpar}>
                    {t('shell.limpar_filtros')}
                </button>
            )}
        </div>
    );
}

function Chip({ grupo, valor, chave, ativo, aoClicar }: { grupo: 'status' | 'periodo'; valor: string; chave: string; ativo: boolean; aoClicar: () => void }) {
    return (
        <button type="button" className={cx('historico-filtro-chip', ativo && 'active')} data-filtro-grupo={grupo} data-filtro-valor={valor}
            aria-pressed={ativo} onClick={aoClicar}>
            {t(chave)}
        </button>
    );
}

/** The whole row opens the record; it is a focusable button-like row (Enter/Space), as in Estoque. */
function Linha({ loan, marcada, aoAbrir }: { loan: LoanUI; marcada: boolean; aoAbrir: (id: string) => void }) {
    const abrir = (): void => aoAbrir(String(loan.id));
    return (
        <div className={cx('historico-row', marcada && 'is-inspecionado')} data-id={loan.id} role="button" tabIndex={0}
            aria-current={marcada || undefined} onClick={abrir} onKeyDown={(e) => teclaDaLinha(e, abrir)}>
            <span data-col="responsavel" data-label={t('devolucao.responsavel')}><PessoaProtegida valor={loan.responsavel} restrito={loan.restrito} /></span>
            <span data-col="solicitante" data-label={t('shell.solicitante')}><PessoaProtegida valor={loan.aluno} restrito={loan.restrito} /></span>
            <span className="historico-data" data-col="retirada" data-label={t('shell.retirada')}>{formatarDataHoraCurta(loan.data)}</span>
            <span className="historico-data" data-col="devolucao" data-label={t('shell.devolucao')}>{formatarDataHoraCurta(loan.dataDevolucao) || '—'}</span>
            <div className="historico-itens" data-col="itens" data-label={t('shell.itens')}><ChipsItens itens={loan.itens} /></div>
            <span data-col="status" data-label={t('shell.status')}><StatusEmprestimo loan={loan} /></span>
        </div>
    );
}

/**
 * Desktop: até `LIMITE_CHIPS` chips (ícone + quantidade) e "+N". Mobile (via CSS): só o 1º chip, com nome, seguido
 * do "+N" compacto (`historico-item-mais-compacto`, oculto no desktop) com o total de itens restantes.
 */
function ChipsItens({ itens }: { itens: LoanItemUI[] }) {
    return (
        <>
            {itens.slice(0, LIMITE_CHIPS).map((item, i) => (
                <span key={i} className="historico-item-chip" title={`${item.quantidade}x ${item.nome}`}>
                    <span className="icon-badge icon-badge--sm icon-badge--primary"><Icone nome={getEquipamentoIcon(item.id)} /></span>
                    <span className="historico-item-qtd">{item.quantidade}</span>
                    <span className="block min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">{item.nome}</span>
                </span>
            ))}
            {itens.length > LIMITE_CHIPS && <span className="historico-item-chip historico-item-chip-mais">{`+${itens.length - LIMITE_CHIPS}`}</span>}
            {itens.length > 1 && <span className="historico-item-chip historico-item-chip-mais historico-item-mais-compacto">{`+${itens.length - 1}`}</span>}
        </>
    );
}
