import type { Aula, Turno } from '../../core/utils/gradeHoraria.js';

/** A shift on the form: switched off, it keeps its lessons in case it is switched on again. */
export interface TurnoForm {
    id: string;
    ligado: boolean;
    aulas: Aula[];
}

export const MAXIMO_AULAS = 12;
const IDS = ['manha', 'tarde', 'noite'];

/** The three shifts; one that is off starts from the default lessons. */
export function paraFormulario(turnos: Turno[], padrao: Turno[]): TurnoForm[] {
    return IDS.map((id) => {
        const turno = turnos.find((t) => t.id === id);
        return { id, ligado: !!turno, aulas: (turno ?? padrao.find((t) => t.id === id))?.aulas ?? [] };
    });
}

export const paraApi = (form: TurnoForm[]): Turno[] => form.filter((t) => t.ligado).map(({ id, aulas }) => ({ id, aulas }));

const HORARIO = /^([01]\d|2[0-3]):[0-5]\d$/;

/** What is typed, as HH:MM: phones' number keyboards have no colon. `completo` (leaving the field) turns 750 into 07:50. */
export function digitarHorario(valor: string, completo = false): string {
    let digitos = valor.replace(/\D/g, '').slice(0, 4);
    if (completo && digitos.length === 3) digitos = `0${digitos}`;
    return digitos.length > 2 ? `${digitos.slice(0, 2)}:${digitos.slice(2)}` : digitos;
}

/** The rules of the API: what is wrong with each lesson, by "shift-index" (i18n keys). HH:MM compares as text. */
export function errosDaGrade(form: TurnoForm[]): Map<string, string> {
    const erros = new Map<string, string>();
    let anterior = '';
    for (const { id, aulas } of form.filter((t) => t.ligado)) {
        aulas.forEach(({ inicio, fim }, i) => {
            if (!HORARIO.test(inicio) || !HORARIO.test(fim)) erros.set(`${id}-${i}`, 'grade.erro_vazia');
            else if (inicio >= fim) erros.set(`${id}-${i}`, 'grade.erro_ordem');
            else if (inicio < anterior) erros.set(`${id}-${i}`, 'grade.erro_sobreposta');
            if (HORARIO.test(fim) && fim > anterior) anterior = fim;
        });
    }
    return erros;
}

const minutos = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
const texto = (total: number): string => `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;

/** Another lesson right after the last one, with the same length. Empty when it would pass midnight. */
export function proximaAula(aulas: Aula[]): Aula {
    const ultima = aulas.at(-1);
    if (!ultima || !HORARIO.test(ultima.inicio) || !HORARIO.test(ultima.fim)) return { inicio: '', fim: '' };
    const fim = 2 * minutos(ultima.fim) - minutos(ultima.inicio);
    return fim > minutos(ultima.fim) && fim < 24 * 60 ? { inicio: ultima.fim, fim: texto(fim) } : { inicio: '', fim: '' };
}
