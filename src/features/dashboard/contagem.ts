import type { Equipamento } from '../../types/index.js';

/** One counted model: what the shelf should have had at that moment, and what was there. */
export interface Contagem {
    esperado: number;
    contado: number;
}

/** Count in progress, by equipment id. */
export type Rascunho = Record<string, Contagem>;

const CHAVE = 'eduassets_conferencia';

/** Kept on the device until saved or discarded, so a count can go on later. Only quantities, and only for its owner. */
export function lerRascunho(usuarioId: number): Rascunho {
    try {
        const salvo = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as { usuarioId?: number; contagens?: Rascunho } | null;
        return salvo?.usuarioId === usuarioId && salvo.contagens ? salvo.contagens : {};
    } catch {
        return {};
    }
}

export function guardarRascunho(usuarioId: number, contagens: Rascunho): void {
    try {
        if (Object.keys(contagens).length) localStorage.setItem(CHAVE, JSON.stringify({ usuarioId, contagens }));
        else localStorage.removeItem(CHAVE);
    } catch { /* storage blocked or full: the count still works while the page is open */ }
}

export type Fora = { emprestado: number; manutencao: number; quebrado: number };

export interface LinhaConferencia {
    equipamento: Equipamento;
    fora: Fora;
    /** null = not counted yet, or a loan or a return changed the shelf after the count. */
    contado: number | null;
    /** Counted, but the shelf changed since: count it again. */
    mudou: boolean;
    /** The registered total is not shelf + loans + maintenance + broken. */
    naoFecha: boolean;
    /** The total that agrees with the count. */
    totalCerto: number;
}

export function montarLinhas(equipamentos: Equipamento[], contagens: { emprestado: Map<string, number>; manutencao: Map<string, number> }, rascunho: Rascunho): LinhaConferencia[] {
    return equipamentos.filter((e) => e.ativo !== false).map((equipamento) => {
        const id = String(equipamento.id);
        const fora = { emprestado: contagens.emprestado.get(id) ?? 0, manutencao: contagens.manutencao.get(id) ?? 0, quebrado: equipamento.quantidadeQuebrada };
        const somaFora = fora.emprestado + fora.manutencao + fora.quebrado;
        const contagem = rascunho[id];
        const mudou = !!contagem && contagem.esperado !== equipamento.quantidadeDisponivel;
        const contado = contagem && !mudou ? contagem.contado : null;
        return {
            equipamento, fora, contado, mudou,
            naoFecha: equipamento.quantidadeTotal !== equipamento.quantidadeDisponivel + somaFora,
            totalCerto: (contado ?? equipamento.quantidadeDisponivel) + somaFora,
        };
    });
}

/** What the review shows: a count that differs, or a total that does not add up. */
export const temDiferenca = (linha: LinhaConferencia): boolean =>
    linha.contado !== null && (linha.contado !== linha.equipamento.quantidadeDisponivel || linha.naoFecha);
