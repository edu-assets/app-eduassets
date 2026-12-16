// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';

vi.mock('../core/state/i18nStore.js', () => ({ t: (chave: string) => chave }));

import { criarSelecaoLote } from '../shared/components/selecaoLote.js';
import { cargoVisivel } from '../features/cadastros/logic.js';

function montar(ids: string[]): HTMLElement {
    document.body.innerHTML = '<div id="pai"><div id="lista"></div></div>';
    const lista = document.getElementById('lista')!;
    lista.innerHTML = ids.map((id) => `<div data-id="${id}"><input type="checkbox" class="lote-checkbox" data-lote-id="${id}"></div>`).join('');
    return lista;
}

const marcar = (lista: HTMLElement, id: string): void => {
    const caixa = lista.querySelector<HTMLInputElement>(`[data-lote-id="${id}"]`)!;
    caixa.checked = true;
    caixa.dispatchEvent(new Event('change', { bubbles: true }));
};

describe('Seleção em lote (F42)', () => {
    it('mostra a barra só com algo selecionado e executa a ação com os ids escolhidos', async () => {
        const lista = montar(['1', '2', '3']);
        const aoExecutar = vi.fn(async () => true);
        criarSelecaoLote({ lista, ancora: lista, rotuloAcao: 'lote.devolver', icone: 'x', aoExecutar });
        const barra = document.querySelector<HTMLElement>('.lote-barra')!;
        expect(barra.hidden).toBe(true);
        marcar(lista, '1');
        marcar(lista, '3');
        expect(barra.hidden).toBe(false);
        expect(lista.querySelector('[data-id="1"]')!.classList.contains('is-selecionado')).toBe(true);
        barra.querySelector<HTMLButtonElement>('.lote-acao')!.click();
        await vi.waitFor(() => expect(aoExecutar).toHaveBeenCalledWith(['1', '3']));
        await vi.waitFor(() => expect(barra.hidden).toBe(true));
    });

    it('após re-render, mantém marcados os que continuam na lista e esquece os que saíram', () => {
        const lista = montar(['1', '2']);
        const lote = criarSelecaoLote({ lista, ancora: lista, rotuloAcao: 'lote.devolver', icone: 'x', aoExecutar: async () => true });
        marcar(lista, '1');
        marcar(lista, '2');
        lista.innerHTML = '<div data-id="2"><input type="checkbox" class="lote-checkbox" data-lote-id="2"></div>';
        lote.sincronizar();
        expect(lista.querySelector<HTMLInputElement>('[data-lote-id="2"]')!.checked).toBe(true);
        expect(document.querySelector('.lote-contagem')!.textContent).toBe('lote.n_selecionados'.replace('{n}', '1'));
    });
});

describe('cargoVisivel (F29)', () => {
    it('esconde o cargo que só repete o nome', () => {
        expect(cargoVisivel({ nome: 'Coordenação', cargo: 'coordenação' })).toBe('');
        expect(cargoVisivel({ nome: 'Marina Souza', cargo: 'Professora' })).toBe('Professora');
    });
});
