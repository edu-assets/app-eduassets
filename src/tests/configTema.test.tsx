// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
    window.matchMedia ??= ((query: string) => ({
        matches: false, media: query, onchange: null,
        addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
    })) as typeof window.matchMedia;
});

import { getPreferenciaTema } from '../core/state/themeStore.js';
import { CardAparencia } from '../features/config/CardAparencia.js';

describe('Configurações: tema Claro / Escuro / Sistema', () => {
    afterEach(cleanup);

    it('marks only the saved choice and switches on click', () => {
        const { container } = render(<CardAparencia />);
        const botao = (t: string) => container.querySelector<HTMLButtonElement>(`[data-tema="${t}"]`)!;
        const pressionados = () => [...container.querySelectorAll<HTMLElement>('[data-tema][aria-pressed="true"]')].map((b) => b.dataset.tema);
        const clicar = (t: string) => act(() => { fireEvent.click(botao(t)); });

        clicar('dark');
        expect(getPreferenciaTema()).toBe('dark');
        expect(pressionados()).toEqual(['dark']);

        clicar('system');
        expect(getPreferenciaTema()).toBe('system');
        expect(pressionados()).toEqual(['system']);

        clicar('light');
        expect(pressionados()).toEqual(['light']);
    });
});
