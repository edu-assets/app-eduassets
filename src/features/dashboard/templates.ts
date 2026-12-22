import type { Equipamento } from '../../types/index.js';

/** Status de estoque exibido na linha: 'esgotado' (disponível 0), 'estoque-baixo' (≤10% do total) ou null. */
export function statusEstoqueEquipamento(equipamento: Equipamento): 'esgotado' | 'estoque-baixo' | 'desativado' | null {
    // Inactive equipment stays listed for reference, marked as such and out of the totals (rule 3).
    if (equipamento.ativo === false) return 'desativado';
    const total = equipamento.quantidadeTotal;
    const disponivel = equipamento.quantidadeDisponivel;
    if (!(total > 0)) return null;
    if (disponivel === 0) return 'esgotado';
    if (disponivel > 0 && disponivel <= Math.max(1, Math.floor(total * 0.1))) return 'estoque-baixo';
    return null;
}
