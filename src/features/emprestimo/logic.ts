import { calcularDisponivelEfetivo } from '../../core/utils/estoque.js';
import { capacidade } from '../../core/state/disponibilidade.js';
import { getLocale, t } from '../../core/state/i18nStore.js';
import { fimDoDia } from '../../core/ui/datepicker.js';
import type { OpcaoSelecionavel } from '../../shared/components/selectOptions.js';
import { textoDisponivelAgora } from './service.js';
import type { LoanItemUI, Equipamento, Responsavel } from '../../types/index.js';

const jaAdicionado = (equipamento: Equipamento, itens: LoanItemUI[]): number =>
    itens.find((item) => String(item.id) === String(equipamento.id))?.quantidade ?? 0;

/** Unidades ainda disponíveis para este empréstimo (desconta o que já foi adicionado à lista). */
export function disponivelRestante(equipamento: Equipamento | undefined, itens: LoanItemUI[]): number {
    return equipamento ? Math.max(0, calcularDisponivelEfetivo(equipamento) - jaAdicionado(equipamento, itens)) : 0;
}

/**
 * Unidades que ainda podem ser pedidas neste empréstimo considerando a CAPACIDADE (total − quebradas − manutenção),
 * não só o que está na prateleira agora: o que passar do disponível agora exige agendamento.
 */
export function capacidadeRestante(equipamento: Equipamento | undefined, itens: LoanItemUI[]): number {
    return equipamento ? Math.max(0, capacidade(equipamento) - jaAdicionado(equipamento, itens)) : 0;
}

export function opcoesEquipamentos(equipamentos: Equipamento[], itens: LoanItemUI[]): OpcaoSelecionavel[] {
    // Inactive equipment cannot be lent or scheduled (the API refuses it too).
    return equipamentos.filter((eq) => eq.ativo !== false).map((eq) => {
        const restante = disponivelRestante(eq, itens);
        const sufixo = t(restante === 1 ? 'emprestimo.disponivel_singular' : 'emprestimo.disponivel_plural').replace('{n}', String(restante));
        return {
            id: eq.id,
            label: `${eq.modelo} — ${eq.categoria?.nome ?? ''} (${sufixo})`,
            disabled: capacidadeRestante(eq, itens) <= 0
        };
    });
}

export function opcoesResponsaveis(responsaveis: Responsavel[]): OpcaoSelecionavel[] {
    return responsaveis.filter((r) => r.ativo !== false).map((r) => ({ id: r.id, label: r.nome }));
}

export interface LimiteQuantidade {
    max?: number;
    erro: string;
    aviso: string;
}

/** O limite é a capacidade (dá para agendar o que não está na prateleira agora); acima do disponível agora só avisa. */
export function limiteQuantidade(equipamento: Equipamento | undefined, quantidade: number, itens: LoanItemUI[]): LimiteQuantidade {
    // No model chosen (e.g. right after Adicionar resets the row): nothing to warn about.
    if (!equipamento) return { erro: '', aviso: '' };
    const max = capacidadeRestante(equipamento, itens);
    if (max <= 0) return { max, erro: t('emprestimo.sem_unidades_disponiveis'), aviso: '' };
    if (quantidade > max) return { max, erro: t('emprestimo.quantidade_maxima').replace('{max}', String(max)), aviso: '' };
    const agoraLivre = disponivelRestante(equipamento, itens);
    return { max, erro: '', aviso: quantidade > agoraLivre ? textoDisponivelAgora(agoraLivre) : '' };
}

/** Same text the pickup field shows (flatpickr's d/m/Y, H:i or m/d/Y, h:i K). */
export function formatarRetirada(data: Date): string {
    const en = getLocale() === 'en-US';
    return data.toLocaleString(getLocale(), {
        day: '2-digit', month: '2-digit', year: 'numeric', hour: en ? 'numeric' : '2-digit', minute: '2-digit'
    }).replace(/\u202f/g, ' ');
}

const UMA_HORA_MS = 3_600_000;

/** Devolução prevista de um empréstimo imediato (sem campo no formulário): fim do dia local. */
export function devolucaoPrevistaImediata(referencia: Date): Date {
    const fimDia = fimDoDia(referencia);
    return fimDia.getTime() > referencia.getTime() ? fimDia : new Date(referencia.getTime() + UMA_HORA_MS);
}
