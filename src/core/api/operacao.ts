import { http } from './apiClient.js';
import type { Turno } from '../utils/gradeHoraria.js';

export interface GradeEditavel {
    /** Shifts that are on, in the order of the day. */
    turnos: Turno[];
    /** The timetable of "Restaurar horários padrão". */
    padrao: Turno[];
    /** null while nobody has changed the default one. */
    atualizadoEm: string | null;
    atualizadoPor: { id: number; nome: string } | null;
}

/** Administrators only. */
export const obterGradeEditavel = (): Promise<GradeEditavel> => http.get<GradeEditavel>('/grade-horaria');

/** Without `confirmar`, 409 `backend.grade.reservas_fora_da_grade` when teachers' reservations end up outside the new day. */
export const salvarGradeHoraria = (turnos: Turno[], confirmar: boolean): Promise<GradeEditavel> =>
    http.put<GradeEditavel>('/grade-horaria', { turnos, confirmar });

export interface ItemConferencia {
    equipamentoId: number;
    modelo: string;
    categoria: string;
    /** On the shelf according to the system, and as counted. */
    esperado: number;
    contado: number;
    /** null when the difference was only recorded. */
    totalAntes: number | null;
    totalDepois: number | null;
}

export interface Conferencia {
    id: number;
    criadoEm: string;
    criadoPor: { id: number; nome: string } | null;
    itens: ItemConferencia[];
}

/** Staff only. Newest first; pass `proximoCursor` for the next page. */
export const listarConferencias = (cursor: number | null = null): Promise<{ itens: Conferencia[]; proximoCursor: number | null }> =>
    http.get(`/conferencias${cursor ? `?cursor=${cursor}` : ''}`);

/** 409 `backend.conferencias.estoque_mudou` when a loan or a return moved a counted model: nothing is saved. */
export const registrarConferencia = (itens: Array<{ equipamentoId: number; esperado: number; contado: number; corrigir: boolean }>): Promise<Conferencia> =>
    http.post<Conferencia>('/conferencias', { itens });
