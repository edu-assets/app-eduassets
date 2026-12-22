import type { LoanUI } from '../../types/index.js';

export const LIMITE_SOLICITANTES = 200;

function tempoRegistro(loan: LoanUI): number {
    const tempo = loan.createdAt instanceof Date ? loan.createdAt.getTime() : NaN;
    return Number.isFinite(tempo) ? tempo : -Infinity;
}

/**
 * Nomes de solicitantes distintos (sem espaços nas pontas, sem diferenciar maiúsculas), na grafia do registro mais
 * recente, em ordem alfabética (locale atual), limitados a `limite`.
 */
export function coletarSolicitantes(loans: Iterable<LoanUI>, limite = LIMITE_SOLICITANTES): string[] {
    const porChave = new Map<string, { nome: string; tempo: number }>();
    for (const loan of loans) {
        const nome = (loan.aluno ?? '').trim();
        if (!nome) continue;
        const chave = nome.toLocaleLowerCase();
        const tempo = tempoRegistro(loan);
        const atual = porChave.get(chave);
        if (!atual || tempo > atual.tempo) porChave.set(chave, { nome, tempo });
    }
    return [...porChave.values()]
        .map((entrada) => entrada.nome)
        .sort((a, b) => a.localeCompare(b))
        .slice(0, Math.max(0, limite));
}
