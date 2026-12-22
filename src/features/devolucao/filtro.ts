import { filtrarPorBusca } from '../../core/utils/busca.js';
import type { LoanUI } from '../../types/index.js';

export type OrdemDevolucoes = 'antigos' | 'recentes';

export interface FiltroDevolucoes {
    termo: string;
    ordem: OrdemDevolucoes;
}

export function criarFiltroDevolucoes(): FiltroDevolucoes {
    return { termo: '', ordem: 'antigos' };
}

function textoBusca(loan: LoanUI): string {
    return [
        loan.aluno,
        loan.responsavel,
        loan.criadoPor?.nome ?? '',
        ...loan.itens.map((item) => item.nome)
    ].join(' ');
}

/** Busca (solicitante, responsável, equipamento, "registrado por"; sem acento/caixa) e ordenação por data de criação. */
export function filtrarOrdenarDevolucoes(loans: LoanUI[], filtro: FiltroDevolucoes): LoanUI[] {
    const filtrados = filtrarPorBusca(loans, filtro.termo, textoBusca);
    const sinal = filtro.ordem === 'recentes' ? -1 : 1;
    return [...filtrados].sort((a, b) => sinal * ((a.createdAt.getTime() - b.createdAt.getTime()) || (a.id - b.id)));
}

/** Agendamentos: mesma busca; a ordem usa o início da janela (mais próximos primeiro / mais distantes primeiro). */
export function filtrarOrdenarAgendamentos(loans: LoanUI[], filtro: FiltroDevolucoes): LoanUI[] {
    const filtrados = filtrarPorBusca(loans, filtro.termo, textoBusca);
    const sinal = filtro.ordem === 'recentes' ? -1 : 1;
    const inicio = (loan: LoanUI): number => new Date(loan.dataAgendada ?? loan.data).getTime() || 0;
    return [...filtrados].sort((a, b) => sinal * ((inicio(a) - inicio(b)) || (a.id - b.id)));
}
