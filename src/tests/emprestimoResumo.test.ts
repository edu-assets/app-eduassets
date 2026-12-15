// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { atualizarResumoEmprestimo } from '../features/emprestimo/resumo.js';
import { t } from '../core/state/i18nStore.js';

function montar(qtd: number): HTMLFormElement {
    const itens = Array.from({ length: qtd }, (_, i) =>
        `<li class="item-emprestimo-row"><span class="item-emprestimo-qtd">1x</span><span class="item-emprestimo-nome">Item ${i + 1}</span></li>`
    ).join('');
    document.body.innerHTML = `<form><ul id="itens-emprestimo-list">${itens}</ul></form><dd id="emprestimo-resumo-itens"></dd>`;
    return document.querySelector('form')!;
}
const linhas = () => [...document.querySelectorAll('.emprestimo-resumo-itens-linha')].map((el) => el.textContent);
const botao = () => document.querySelector<HTMLButtonElement>('.emprestimo-resumo-mais');

describe('Resumo do empréstimo: itens', () => {
    beforeEach(() => { document.body.innerHTML = ''; });

    it('no items yet: the summary flags it as missing (F11)', () => {
        const form = montar(0);
        atualizarResumoEmprestimo(form);
        const dd = document.getElementById('emprestimo-resumo-itens')!;
        expect(dd.classList.contains('is-falta')).toBe(true);
        expect(dd.textContent).toContain(t('emprestimo.resumo_falta_itens'));
        form.querySelector('#itens-emprestimo-list')!.insertAdjacentHTML('beforeend',
            '<li class="item-emprestimo-row"><span class="item-emprestimo-qtd">1x</span><span class="item-emprestimo-nome">Novo</span></li>');
        atualizarResumoEmprestimo(form);
        expect(dd.classList.contains('is-falta')).toBe(false);
    });

    it('up to three kinds of item: every one listed, no toggle', () => {
        atualizarResumoEmprestimo(montar(3));
        expect(linhas()).toEqual(['1x Item 1', '1x Item 2', '1x Item 3']);
        expect(botao()).toBeNull();
    });

    it('past three: "…" opens the full list and closes it again', () => {
        const form = montar(5);
        atualizarResumoEmprestimo(form);
        expect(linhas()).toHaveLength(3);
        expect(botao()!.textContent).toContain('…');
        expect(botao()!.getAttribute('aria-expanded')).toBe('false');

        botao()!.click();
        expect(linhas()).toEqual(['1x Item 1', '1x Item 2', '1x Item 3', '1x Item 4', '1x Item 5']);
        expect(botao()!.getAttribute('aria-expanded')).toBe('true');
        expect(document.activeElement).toBe(botao());

        atualizarResumoEmprestimo(form);
        expect(linhas()).toHaveLength(5);

        botao()!.click();
        expect(linhas()).toHaveLength(3);
    });

    it('back to three or fewer: the open state is forgotten', () => {
        const form = montar(4);
        atualizarResumoEmprestimo(form);
        botao()!.click();
        form.querySelector('.item-emprestimo-row')!.remove();
        atualizarResumoEmprestimo(form);
        expect(botao()).toBeNull();
        form.querySelector('#itens-emprestimo-list')!.insertAdjacentHTML('beforeend',
            '<li class="item-emprestimo-row"><span class="item-emprestimo-qtd">1x</span><span class="item-emprestimo-nome">Novo</span></li>');
        atualizarResumoEmprestimo(form);
        expect(linhas()).toHaveLength(3);
    });
});
