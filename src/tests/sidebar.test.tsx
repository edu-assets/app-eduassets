// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { definirIdioma } from '../core/state/i18nStore.js';
import { Sidebar } from '../app/Sidebar.js';

function montar(): { sidebar: HTMLElement; btn: HTMLElement } {
    cleanup();
    render(<Sidebar aberta={false} aoFechar={() => undefined} />);
    return { sidebar: document.getElementById('sidebar')!, btn: document.getElementById('btn-sidebar-recolher')! };
}

describe('sidebar recolhível (desktop)', () => {
    beforeEach(() => {
        localStorage.clear();
        definirIdioma('pt');
        vi.restoreAllMocks();
    });
    afterEach(cleanup);

    it('começa visível por padrão', () => {
        const { sidebar, btn } = montar();
        expect(sidebar.classList.contains('is-recolhida')).toBe(false);
        expect(btn.getAttribute('aria-expanded')).toBe('true');
        expect(btn.getAttribute('aria-label')).toBeTruthy();
    });

    it('alterna, troca o ícone e lembra a escolha', () => {
        const { sidebar, btn } = montar();
        fireEvent.click(btn);
        expect(sidebar.classList.contains('is-recolhida')).toBe(true);
        expect(btn.getAttribute('aria-expanded')).toBe('false');
        expect(btn.textContent).toContain('left_panel_open');
        expect(localStorage.getItem('eduassets_sidebar_oculta')).toBe('1');
        // Rail shows icons only: the page name becomes the label.
        expect(sidebar.querySelector<HTMLElement>('.nav-link')!.dataset.legenda).toBe('Início');
        expect(sidebar.querySelector('.nav-link')!.hasAttribute('title')).toBe(false);
        expect(document.getElementById('btn-auth-toggle')!.dataset.legenda).toBe('Entrar');

        const novo = montar();
        expect(novo.sidebar.classList.contains('is-recolhida')).toBe(true);
        fireEvent.click(novo.btn);
        expect(novo.sidebar.classList.contains('is-recolhida')).toBe(false);
        expect(localStorage.getItem('eduassets_sidebar_oculta')).toBeNull();
        expect(novo.sidebar.querySelector('.nav-link')!.hasAttribute('data-legenda')).toBe(false);
    });

    it('funciona com o armazenamento bloqueado', () => {
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('bloqueado'); });
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('bloqueado'); });
        const { sidebar, btn } = montar();
        expect(sidebar.classList.contains('is-recolhida')).toBe(false);
        fireEvent.click(btn);
        expect(sidebar.classList.contains('is-recolhida')).toBe(true);
    });
});
