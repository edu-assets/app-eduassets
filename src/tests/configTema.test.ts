// @vitest-environment jsdom
import { describe, expect, it, beforeAll } from 'vitest';

beforeAll(() => {
    window.matchMedia ??= ((query: string) => ({
        matches: false, media: query, onchange: null,
        addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
    })) as typeof window.matchMedia;
});

describe('Configurações: tema Claro / Escuro / Sistema', () => {
    it('marks only the saved choice and switches on click', async () => {
        const { attachTemaToggle } = await import('../features/config/events.js');
        const { getPreferenciaTema } = await import('../core/state/themeStore.js');
        document.body.innerHTML = `<div id="g">
            <button data-tema="light"></button><button data-tema="dark"></button><button data-tema="system"></button></div>`;
        const grupo = document.getElementById('g')!;
        attachTemaToggle(grupo);
        const botao = (t: string) => grupo.querySelector<HTMLButtonElement>(`[data-tema="${t}"]`)!;
        const pressionados = () => [...grupo.querySelectorAll('[aria-pressed="true"]')].map((b) => (b as HTMLElement).dataset.tema);

        botao('dark').click();
        expect(getPreferenciaTema()).toBe('dark');
        expect(pressionados()).toEqual(['dark']);

        botao('system').click();
        expect(getPreferenciaTema()).toBe('system');
        expect(pressionados()).toEqual(['system']);

        botao('light').click();
        expect(pressionados()).toEqual(['light']);
    });
});
