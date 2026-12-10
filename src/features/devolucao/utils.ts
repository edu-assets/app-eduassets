export { gerarIniciais } from '../../core/utils/iniciais.js';
import { formatarDataHoraCurta, getLocale } from '../../core/state/i18nStore.js';


export function formatarHora(date: Date): string {
    const hoje = new Date();
    const mesmoDia = date.toDateString() === hoje.toDateString();
    if (!mesmoDia) return formatarDataHoraCurta(date);
    return date.toLocaleTimeString(getLocale(), { hour: '2-digit', minute: '2-digit' });
}

export function formatarDataCard(date: Date): string {
    return formatarDataHoraCurta(date);
}


/**
 * Data enviada na devolução: campo automático (não editado) não envia nada — o servidor usa o próprio horário.
 * Campo editado envia o instante escolhido.
 */
export function dataDevolucaoParaEnvio(automatica: boolean, selecionada: Date | undefined): string | undefined {
    if (automatica || !selecionada || Number.isNaN(selecionada.getTime())) return undefined;
    return selecionada.toISOString();
}
