import { getEquipamentoIcon } from '../../core/utils/equipamentoIcons.js';
import { t } from '../../core/state/i18nStore.js';
import { limparErroCampo } from '../../shared/forms/fieldErrors.js';
import type { ItemEmprestimoPayload, LoanItemUI, LoanUI } from '../../types/index.js';

/** Units of an item still out (lent minus already returned). */
export function pendente(item: LoanItemUI): number {
    return Math.max(0, item.quantidade - Math.min(item.quantidade, item.devolvida ?? 0));
}

/** Pending units per equipment, in the loan's order; equipment with nothing pending is left out. */
/** "1 de 28x Tablet" while part is still out; "28x Tablet" otherwise. */
export function textoQuantidade(item: LoanItemUI): string {
    const falta = pendente(item);
    return falta < item.quantidade
        ? t('devolucao.pendente_de').replace('{n}', String(falta)).replace('{total}', String(item.quantidade)).replace('{nome}', item.nome)
        : `${item.quantidade}x ${item.nome}`;
}

/** "27 de 28 devolvidos" under an item that came back in part; empty otherwise. Escapes nothing: numbers only. */
export function linhaDevolvidos(item: LoanItemUI): string {
    const devolvida = Math.min(item.quantidade, item.devolvida ?? 0);
    if (devolvida <= 0) return '';
    return `<span class="detalhe-item-devolvidos">${t('devolucao.devolvidos_de').replace('{n}', String(devolvida)).replace('{total}', String(item.quantidade))}</span>`;
}

/** Totals of a loan that came back in part; null while nothing has come back yet. */
export function resumoParcial(itens: LoanItemUI[]): { devolvidas: number; faltam: number; total: number } | null {
    const total = itens.reduce((soma, item) => soma + item.quantidade, 0);
    const faltam = itens.reduce((soma, item) => soma + pendente(item), 0);
    const devolvidas = total - faltam;
    return devolvidas > 0 && faltam > 0 ? { devolvidas, faltam, total } : null;
}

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

function inputs(lista: HTMLElement): HTMLInputElement[] {
    return [...lista.querySelectorAll<HTMLInputElement>('.devolucao-qtd-input')];
}

function valor(input: HTMLInputElement): number {
    const max = Number(input.max) || 0;
    const n = Math.floor(Number(input.value));
    return Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : 0;
}

/** Reads the quantities in the return dialog. */
export function lerEscolha(lista: HTMLElement): EscolhaDevolucao {
    const campos = inputs(lista);
    const escolhidos = campos.map((input) => ({ equipamentoId: Number(input.dataset.eq), quantidade: valor(input), max: Number(input.max) || 0 }));
    const faltam = escolhidos.reduce((soma, e) => soma + (e.max - e.quantidade), 0);
    const vazio = escolhidos.every((e) => e.quantidade === 0);
    const itens = faltam === 0 ? undefined : escolhidos.filter((e) => e.quantidade > 0).map(({ equipamentoId, quantidade }) => ({ equipamentoId, quantidade }));
    return { itens, faltam, vazio };
}

/** Shows the right note under the quantities: everything comes back, or how many units are still missing. */
export function atualizarAvisoDevolucao(lista: HTMLElement, avisoTotal: HTMLElement | null, avisoParcial: HTMLElement | null): void {
    const { faltam, vazio } = lerEscolha(lista);
    const parcial = faltam > 0 && !vazio;
    avisoTotal?.classList.toggle('is-hidden', parcial);
    if (!avisoParcial) return;
    avisoParcial.classList.toggle('is-hidden', !parcial);
    avisoParcial.textContent = parcial ? t('devolucao.aviso_parcial').replace('{n}', String(faltam)) : '';
}

/**
 * One row per equipment still out: icon, name, the number coming back now (default: all of it) and "de N".
 * Changing a number updates the note.
 */
export function renderizarQuantidades(lista: HTMLElement, loan: LoanUI, aoMudar: () => void): void {
    lista.replaceChildren();
    for (const linha of pendentesPorEquipamento(loan)) {
        const row = document.createElement('div');
        row.className = 'devolucao-qtd-linha';

        const icon = document.createElement('span');
        icon.className = 'material-symbols-outlined';
        icon.setAttribute('aria-hidden', 'true');
        icon.textContent = getEquipamentoIcon(linha.equipamentoId);

        const id = `devolucao-qtd-${linha.equipamentoId}`;
        const nome = document.createElement('label');
        nome.className = 'devolucao-qtd-nome';
        nome.htmlFor = id;
        nome.textContent = linha.nome;
        nome.title = linha.nome;

        const input = document.createElement('input');
        input.type = 'number';
        input.id = id;
        input.className = 'devolucao-qtd-input';
        input.inputMode = 'numeric';
        input.min = '0';
        input.max = String(linha.pendente);
        input.value = String(linha.pendente);
        input.dataset.eq = String(linha.equipamentoId);
        input.addEventListener('input', () => { limparErroCampo(input); aoMudar(); });
        input.addEventListener('blur', () => { input.value = String(valor(input)); aoMudar(); });

        const de = document.createElement('span');
        de.className = 'devolucao-qtd-de';
        de.textContent = t('devolucao.qtd_de').replace('{n}', String(linha.pendente));

        row.append(icon, nome, input, de);
        lista.appendChild(row);
    }
}
