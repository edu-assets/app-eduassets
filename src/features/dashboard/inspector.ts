/**
 * Inspector state for the dashboard detail panel: which record is open, which row shows it, and ↑/↓ between rows.
 * The panel sits beside the list (no dim on desktop), so the open row stays marked and another row can be picked.
 */
export type TipoInspecao = 'historico' | 'estoque';

export interface AlvoInspecao {
    tipo: TipoInspecao;
    id: string;
}

export interface InspectorEls {
    historicoLista?: HTMLElement | null;
    estoqueContainer?: HTMLElement | null;
}

const SELETOR_LINHA: Record<TipoInspecao, string> = {
    historico: '.historico-row',
    estoque: '.estoque-row'
};

let alvo: AlvoInspecao | null = null;

export function alvoInspecionado(): AlvoInspecao | null {
    return alvo;
}

function listaDe(els: InspectorEls, tipo: TipoInspecao): HTMLElement | null {
    return (tipo === 'historico' ? els.historicoLista : els.estoqueContainer) ?? null;
}

function linhasVisiveis(els: InspectorEls, tipo: TipoInspecao): HTMLElement[] {
    const lista = listaDe(els, tipo);
    if (!lista) return [];
    return [...lista.querySelectorAll<HTMLElement>(SELETOR_LINHA[tipo])]
        .filter((linha) => linha.getClientRects().length > 0);
}

function linhaDoAlvo(els: InspectorEls): HTMLElement | null {
    if (!alvo) return null;
    return linhasVisiveis(els, alvo.tipo).find((linha) => linha.dataset.id === alvo?.id) ?? null;
}

/** Re-applies the mark after a list re-render (filters, search, new page). */
export function marcarLinhaInspecionada(els: InspectorEls): void {
    for (const tipo of Object.keys(SELETOR_LINHA) as TipoInspecao[]) {
        listaDe(els, tipo)?.querySelectorAll<HTMLElement>('.is-inspecionado').forEach((linha) => {
            linha.classList.remove('is-inspecionado');
            linha.removeAttribute('aria-current');
        });
    }
    const linha = linhaDoAlvo(els);
    if (!linha) return;
    linha.classList.add('is-inspecionado');
    linha.setAttribute('aria-current', 'true');
}

export function definirAlvoInspecao(els: InspectorEls, novo: AlvoInspecao): void {
    alvo = novo;
    marcarLinhaInspecionada(els);
}

/** Clears the open record and returns the control that should get focus back (the row's own action). */
export function limparAlvoInspecao(els: InspectorEls): HTMLElement | null {
    const linha = linhaDoAlvo(els);
    alvo = null;
    marcarLinhaInspecionada(els);
    if (!linha) return null;
    return linha.querySelector<HTMLElement>('.historico-detalhes-btn') ?? linha;
}

/** Id of the row before (-1) or after (+1) the open one, in screen order; null at either end. */
export function idVizinho(els: InspectorEls, passo: 1 | -1): string | null {
    if (!alvo) return null;
    const linhas = linhasVisiveis(els, alvo.tipo);
    const indice = linhas.findIndex((linha) => linha.dataset.id === alvo?.id);
    if (indice < 0) return null;
    return linhas[indice + passo]?.dataset.id ?? null;
}

export function rolarAteLinha(els: InspectorEls): void {
    linhaDoAlvo(els)?.scrollIntoView({ block: 'nearest' });
}
