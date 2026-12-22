import type { FiltrosHistorico } from '../../core/state/loanStore.js';

export type PeriodoHistorico = 'hoje' | '7dias' | 'mes' | 'tudo';
export type StatusFiltroHistorico = 'TODOS' | 'ABERTO' | 'DEVOLVIDO' | 'AGENDADO' | 'NAO_RETIRADO' | 'ATIVO';

export const STATUS_CHIPS: Array<{ valor: StatusFiltroHistorico; chave: string }> = [
    { valor: 'TODOS', chave: 'dashboard.filtro_todos' },
    { valor: 'ABERTO', chave: 'dashboard.filtro_abertos' },
    { valor: 'AGENDADO', chave: 'dashboard.filtro_agendados' },
    { valor: 'DEVOLVIDO', chave: 'dashboard.filtro_devolvidos' },
    { valor: 'NAO_RETIRADO', chave: 'dashboard.filtro_nao_retirados' }
];

export const PERIODO_CHIPS: Array<{ valor: PeriodoHistorico; chave: string }> = [
    { valor: 'hoje', chave: 'dashboard.filtro_hoje' },
    { valor: '7dias', chave: 'dashboard.filtro_7_dias' },
    { valor: 'mes', chave: 'dashboard.filtro_este_mes' },
    { valor: 'tudo', chave: 'dashboard.filtro_tudo' }
];

/** YYYY-MM-DD no fuso local (não UTC). */
export function formatarDataLocal(data: Date): string {
    const mm = String(data.getMonth() + 1).padStart(2, '0');
    const dd = String(data.getDate()).padStart(2, '0');
    return `${data.getFullYear()}-${mm}-${dd}`;
}

/** de/ate (locais) de um chip de período; "tudo" remove o intervalo. */
export function intervaloDoPeriodo(periodo: PeriodoHistorico, hoje: Date = new Date()): Pick<FiltrosHistorico, 'de' | 'ate'> {
    if (periodo === 'tudo') return { de: undefined, ate: undefined };
    const ate = formatarDataLocal(hoje);
    if (periodo === 'hoje') return { de: ate, ate };
    if (periodo === '7dias') {
        const inicio = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 6);
        return { de: formatarDataLocal(inicio), ate };
    }
    return { de: formatarDataLocal(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), ate };
}

/** Chip de período correspondente aos filtros atuais; null quando o intervalo não é um dos atalhos. */
export function periodoAtivo(filtros: FiltrosHistorico, hoje: Date = new Date()): PeriodoHistorico | null {
    if (!filtros.de && !filtros.ate) return 'tudo';
    const candidatos: PeriodoHistorico[] = ['hoje', '7dias', 'mes'];
    return candidatos.find((p) => {
        const { de, ate } = intervaloDoPeriodo(p, hoje);
        return de === filtros.de && ate === filtros.ate;
    }) ?? null;
}

export function haFiltrosAtivos(filtros: FiltrosHistorico): boolean {
    return Boolean(filtros.status || filtros.de || filtros.ate || (filtros.q ?? '').trim());
}
