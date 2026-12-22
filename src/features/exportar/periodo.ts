import { getLocale, t } from '../../core/state/i18nStore.js';

export interface Periodo { inicial: string; final: string }

/** Current month, first to last day, as the ISO values of the two date fields. */
export function periodoPadrao(hoje = new Date()): Periodo {
    const iso = (data: Date) => data.toISOString().slice(0, 10);
    return {
        inicial: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)),
        final: iso(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0))
    };
}

export function textoIntervalo({ inicial, final }: Periodo): string {
    return t('exportar.periodo_intervalo').replace('{inicio}', formatarDataLocal(inicial)).replace('{fim}', formatarDataLocal(final));
}

/** "2026-12-01" in the interface language (01/12/2026 or 12/01/2026); built as a local date, so no time-zone shift. */
export function formatarDataLocal(isoDate: string): string {
    const [ano, mes, dia] = isoDate.split('-').map(Number);
    if (!ano || !mes || !dia) return '—';
    return new Date(ano, mes - 1, dia).toLocaleDateString(getLocale(), { day: '2-digit', month: '2-digit', year: 'numeric' });
}
