import type { AuthUser, LoanUI, OcorrenciaUI } from '../../types/index.js';

export interface AtividadeConta {
    emprestimosAbertos: LoanUI[];
    ocorrenciasAbertas: number;
    ocorrenciasResolvidas: number;
}

const doUsuario = (autor: { id?: number | null } | null | undefined, usuario: AuthUser): boolean =>
    autor?.id != null && Number(autor.id) === Number(usuario.id);

/** What this person did in the system, from data the app already holds (no extra request). */
export function calcularAtividade(usuario: AuthUser | null, loans: LoanUI[], ocorrencias: OcorrenciaUI[]): AtividadeConta | null {
    if (!usuario) return null;
    const emprestimosAbertos = loans
        .filter((loan) => (loan.status === 'aberto' || loan.status === 'agendado') && doUsuario(loan.criadoPor, usuario))
        .sort((a, b) => new Date(a.data).getTime() - new Date(b.data).getTime());
    return {
        emprestimosAbertos,
        ocorrenciasAbertas: ocorrencias.filter((o) => o.status === 'aberto' && doUsuario(o.criadoPor, usuario)).length,
        ocorrenciasResolvidas: ocorrencias.filter((o) => o.status === 'resolvidos' && doUsuario(o.resolvidoPor, usuario)).length
    };
}
