/**
 * School timetable (GET /auth/session-capabilities → gradeHoraria, from the API's config/gradeHoraria.ts) and the
 * lesson arithmetic behind "Devolver em 1 aula / 2 aulas / 3 aulas". Breaks are the gaps between lessons.
 *
 * shortcut: times are read in the browser's time zone, which is the school's for people at the school; use
 * `grade.fuso` with Intl if the app is ever used from another zone.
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

function noDia(referencia: Date, hhmm: string): Date {
    const [h, m] = hhmm.split(':').map(Number);
    const data = new Date(referencia);
    data.setHours(h, m, 0, 0);
    return data;
}

/**
 * Lessons still ahead in the shift of `referencia`: the one under way (if more than 10 min of it remain) and the
 * rest of that shift. Before a shift's first lesson or between shifts, the next shift. Empty after the last lesson.
 */
export function aulasRestantes(referencia: Date, grade: GradeHoraria): AulaNoDia[] {
    const limite = referencia.getTime() + SOBRA_MINIMA_MS;
    for (const turno of grade.turnos) {
        const aulas = turno.aulas.map((aula) => ({ inicio: noDia(referencia, aula.inicio), fim: noDia(referencia, aula.fim) }));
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
    const fins = grade.turnos.flatMap((turno) => turno.aulas.map((aula) => noDia(referencia, aula.fim).getTime()));
    return new Date(Math.max(...fins));
}
