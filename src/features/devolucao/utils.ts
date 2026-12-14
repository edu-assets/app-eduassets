export { gerarIniciais } from '../../core/utils/iniciais.js';
import { formatarDataHoraCurta } from '../../core/state/i18nStore.js';
import { formatarQuandoRelativo } from '../../core/utils/quandoRelativo.js';


/** "Hoje 07:40", "Ontem 16:10" or "12/12 09:00": the day is always said. */
export function formatarHora(date: Date): string {
    return formatarQuandoRelativo(date);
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
