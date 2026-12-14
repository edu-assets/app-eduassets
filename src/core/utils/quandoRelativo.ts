import { getLocale, t } from '../state/i18nStore.js';

/** "Hoje 07:40", "Ontem 16:10" or "12/12 09:00" (with the year when it is another year): a time never hides its day. */
export function formatarQuandoRelativo(valor: string | Date | null | undefined, referencia: Date = new Date()): string {
    if (!valor) return '';
    const data = valor instanceof Date ? valor : new Date(valor);
    if (Number.isNaN(data.getTime())) return '';
    const hora = data.toLocaleTimeString(getLocale(), { hour: '2-digit', minute: '2-digit' });
    const ontem = new Date(referencia);
    ontem.setDate(ontem.getDate() - 1);
    if (data.toDateString() === referencia.toDateString()) return `${t('tempo.hoje')} ${hora}`;
    if (data.toDateString() === ontem.toDateString()) return `${t('tempo.ontem')} ${hora}`;
    const outroAno = data.getFullYear() !== referencia.getFullYear();
    const dia = data.toLocaleDateString(getLocale(), { day: '2-digit', month: '2-digit', ...(outroAno ? { year: '2-digit' } : {}) });
    return `${dia} ${hora}`;
}
