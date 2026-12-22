import { formatarDataHoraCurta, getLocale, t } from '../../core/state/i18nStore.js';
import { fimDoDia } from '../../core/ui/datepicker.js';
import { DURACAO_MAXIMA_AGENDAMENTO_MS, ehAgendamento } from '../../core/utils/estoque.js';
import { fimDoDiaEscolar, type GradeHoraria } from '../../core/utils/gradeHoraria.js';

function hora(data: Date): string {
    return data.toLocaleTimeString(getLocale(), { hour: '2-digit', minute: '2-digit' });
}

/** "até 10h20" on the pickup day, date and time on another day. */
export function textoAte(fim: Date, retirada: Date): string {
    const mesmoDia = fim.toDateString() === retirada.toDateString();
    return t('emprestimo.prazo_ate').replace('{hora}', mesmoDia ? hora(fim) : formatarDataHoraCurta(fim));
}

/** Latest return time the server accepts: end of the school day for a loan now, 15 days for a reservation. */
export function limitePrazo(retirada: Date, grade: GradeHoraria | null, referencia: Date): Date {
    if (ehAgendamento(retirada, referencia)) return new Date(retirada.getTime() + DURACAO_MAXIMA_AGENDAMENTO_MS);
    return grade ? fimDoDiaEscolar(retirada, grade) : fimDoDia(retirada);
}
