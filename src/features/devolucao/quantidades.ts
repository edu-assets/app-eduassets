import { t } from '../../core/state/i18nStore.js';
import type { ItemEmprestimoPayload, LoanItemUI, LoanUI } from '../../types/index.js';

/** Units of an item still out (lent minus already returned). */
export function pendente(item: LoanItemUI): number {
    return Math.max(0, item.quantidade - Math.min(item.quantidade, item.devolvida ?? 0));
}

/** "1 de 28x Tablet" while part is still out; "28x Tablet" otherwise. */
export function textoQuantidade(item: LoanItemUI): string {
    const falta = pendente(item);
    return falta < item.quantidade
        ? t('devolucao.pendente_de').replace('{n}', String(falta)).replace('{total}', String(item.quantidade)).replace('{nome}', item.nome)
        : `${item.quantidade}x ${item.nome}`;
}

/** "27 de 28 devolvidos" for an item that came back in part; empty otherwise. */
export function textoDevolvidos(item: LoanItemUI): string {
    const devolvida = Math.min(item.quantidade, item.devolvida ?? 0);
    return devolvida > 0 ? t('devolucao.devolvidos_de').replace('{n}', String(devolvida)).replace('{total}', String(item.quantidade)) : '';
}

/** The same as HTML, for the Dashboard's string templates (React: UnidadesDevolvidas). Escapes nothing: numbers only. */
export function linhaDevolvidos(item: LoanItemUI): string {
    const texto = textoDevolvidos(item);
    return texto && `<span class="detalhe-item-devolvidos">${texto}</span>`;
}

/** Totals of a loan that came back in part; null while nothing has come back yet. */
export function resumoParcial(itens: LoanItemUI[]): { devolvidas: number; faltam: number; total: number } | null {
    const total = itens.reduce((soma, item) => soma + item.quantidade, 0);
    const faltam = itens.reduce((soma, item) => soma + pendente(item), 0);
    const devolvidas = total - faltam;
    return devolvidas > 0 && faltam > 0 ? { devolvidas, faltam, total } : null;
}

/** Pending units per equipment, in the loan's order; equipment with nothing pending is left out. */
export function pendentesPorEquipamento(loan: LoanUI): Array<{ equipamentoId: number; nome: string; pendente: number; total: number }> {
    const mapa = new Map<number, { equipamentoId: number; nome: string; pendente: number; total: number }>();
    for (const item of loan.itens) {
        const id = Number(item.id);
        const atual = mapa.get(id) ?? { equipamentoId: id, nome: item.nome, pendente: 0, total: 0 };
        atual.pendente += pendente(item);
        atual.total += item.quantidade;
        mapa.set(id, atual);
    }
    return [...mapa.values()].filter((linha) => linha.pendente > 0);
}

export interface EscolhaDevolucao {
    /** Undefined when everything pending comes back (full return). */
    itens?: ItemEmprestimoPayload[];
    /** Units left out after this return. */
    faltam: number;
    /** Nothing chosen at all. */
    vazio: boolean;
}

/** What was typed as a whole number between 0 and `max`. */
export function limitarQuantidade(valor: string, max: number): number {
    const n = Math.floor(Number(valor));
    return Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : 0;
}

/** The return described by the quantities typed in the dialog. */
export function montarEscolha(linhas: Array<{ equipamentoId: number; pendente: number; valor: string }>): EscolhaDevolucao {
    const escolhidos = linhas.map(({ equipamentoId, pendente: max, valor }) => ({ equipamentoId, quantidade: limitarQuantidade(valor, max), max }));
    const faltam = escolhidos.reduce((soma, e) => soma + (e.max - e.quantidade), 0);
    const vazio = escolhidos.every((e) => e.quantidade === 0);
    const itens = faltam === 0 ? undefined : escolhidos.filter((e) => e.quantidade > 0).map(({ equipamentoId, quantidade }) => ({ equipamentoId, quantidade }));
    return { itens, faltam, vazio };
}
