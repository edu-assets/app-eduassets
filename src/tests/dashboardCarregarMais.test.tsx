// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { Historico } from '../features/dashboard/Historico.js';
import type { LoanUI } from '../types/index.js';

vi.hoisted(() => localStorage.setItem('eduassets_lang', 'pt'));

const mocks = vi.hoisted(() => ({ carregando: false }));
vi.mock('../core/state/loanStore.js', () => ({
    getFiltrosHistorico: () => ({}),
    getHistorico: () => ({ items: [{ id: 1 }], nextCursor: 'x', filtros: {}, carregando: mocks.carregando, erro: null })
}));

afterEach(cleanup);

describe('Dashboard: botão "Carregar mais"', () => {
    it('carregando mostra o spinner (rótulo preservado, sem troca de texto) e volta ao normal', () => {
        const loan = { id: 1, numero: 1, itens: [], status: 'aberto' } as unknown as LoanUI;
        const desenhar = () => <Historico loans={[loan]} aoAbrir={vi.fn()} aoLimpar={vi.fn()} />;
        mocks.carregando = true;
        const { container, rerender } = render(desenhar());
        const botao = () => container.querySelector<HTMLButtonElement>('#btn-historico-carregar-mais')!;
        expect(botao().classList.contains('is-loading')).toBe(true);
        expect(botao().disabled).toBe(true);
        expect(botao().querySelector('.btn-spinner')).not.toBeNull();
        expect(botao().querySelector('.btn-label')?.textContent).toBe('Carregar mais');

        mocks.carregando = false;
        rerender(desenhar());
        expect(botao().classList.contains('is-loading')).toBe(false);
        expect(botao().disabled).toBe(false);
        expect(botao().querySelector('.btn-spinner')).toBeNull();
        expect(botao().textContent).toBe('Carregar mais');
    });
});
