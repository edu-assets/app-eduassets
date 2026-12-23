/**
 * School timetable (GET /auth/session-capabilities → gradeHoraria, from the API's config/gradeHoraria.ts) and the
 * lesson arithmetic behind "Devolver em 1 aula / 2 aulas / 3 aulas". Breaks are the gaps between lessons.
 * Lesson times are the school's, whatever the time zone set on the device.
 */
export interface Aula {
    inicio: string; // HH:MM
    fim: string;
}

export interface Turno {
    id: string;
    aulas: Aula[];
}

export interface GradeHoraria {
    fuso: string;
    turnos: Turno[];
}

export interface AulaNoDia {
    inicio: Date;
    fim: Date;
}

/** A lesson ending this soon after the pickup does not count: the equipment is for the next one. */
const SOBRA_MINIMA_MS = 10 * 60_000;

/** UTC offset of the school at `data`, in minutes (-180 in São Paulo). The device's own where the zone is unknown. */
function offsetDaEscola(data: Date, fuso: string): number {
    try {
        const nome = new Intl.DateTimeFormat('en-US', { timeZone: fuso, timeZoneName: 'longOffset' })
            .formatToParts(data).find((parte) => parte.type === 'timeZoneName')?.value ?? '';
        const partes = /GMT([+-])(\d{2}):(\d{2})/.exec(nome);
        if (partes) return (partes[1] === '-' ? -1 : 1) * (Number(partes[2]) * 60 + Number(partes[3]));
        if (nome === 'GMT') return 0;
    } catch { /* browser without this format */ }
    return -data.getTimezoneOffset();
}

/** The school's HH:MM on the school day of `referencia`. */
function noDia(referencia: Date, hhmm: string, fuso: string): Date {
    const [h, m] = hhmm.split(':').map(Number);
    const offset = offsetDaEscola(referencia, fuso);
    const local = new Date(referencia.getTime() + offset * 60_000);
    return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), h, m) - offset * 60_000);
}

/**
 * Lessons still ahead in the shift of `referencia`: the one under way (if more than 10 min of it remain) and the
 * rest of that shift. Before a shift's first lesson or between shifts, the next shift. Empty after the last lesson.
 */
export function aulasRestantes(referencia: Date, grade: GradeHoraria): AulaNoDia[] {
    const limite = referencia.getTime() + SOBRA_MINIMA_MS;
    for (const turno of grade.turnos) {
        const aulas = turno.aulas.map((aula) => ({ inicio: noDia(referencia, aula.inicio, grade.fuso), fim: noDia(referencia, aula.fim, grade.fuso) }));
        const restantes = aulas.filter((aula) => aula.fim.getTime() > limite);
        if (restantes.length) return restantes;
    }
    return [];
}

/** End of the n-th lesson from `referencia`, inside the same shift; null when the shift has fewer left. */
export function fimAposAulas(referencia: Date, n: number, grade: GradeHoraria): Date | null {
    return aulasRestantes(referencia, grade)[n - 1]?.fim ?? null;
}

/** End of the school day of `referencia` (the last lesson of the last shift). */
export function fimDoDiaEscolar(referencia: Date, grade: GradeHoraria): Date {
    const fins = grade.turnos.flatMap((turno) => turno.aulas.map((aula) => noDia(referencia, aula.fim, grade.fuso).getTime()));
    return new Date(Math.max(...fins));
}
