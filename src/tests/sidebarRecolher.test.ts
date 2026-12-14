// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { initSidebarRecolher } from '../core/layout/sidebarRecolher.js';

function montar(): { sidebar: HTMLElement; btn: HTMLButtonElement } {
    document.body.innerHTML = `
        <aside class="sidebar" id="sidebar">
            <button type="button" id="btn-sidebar-recolher" aria-expanded="true">
                <span class="material-symbols-outlined">left_panel_close</span>
            </button>
            <nav class="sidebar-nav">
                <a href="#" class="nav-link" data-panel="panel-inicio">
                    <span class="material-symbols-outlined">home</span><span>Início</span>
                </a>
            </nav>
        </aside>`;
    return {
        sidebar: document.getElementById('sidebar')!,
        btn: document.getElementById('btn-sidebar-recolher') as HTMLButtonElement,
    };
}

describe('sidebar recolhível (desktop)', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.restoreAllMocks();
    });

    it('começa visível por padrão', () => {
        const { sidebar, btn } = montar();
        initSidebarRecolher();
        expect(sidebar.classList.contains('is-recolhida')).toBe(false);
        expect(btn.getAttribute('aria-expanded')).toBe('true');
        expect(btn.getAttribute('aria-label')).toBeTruthy();
    });

    it('alterna, troca o ícone e lembra a escolha', () => {
        const { sidebar, btn } = montar();
        initSidebarRecolher();
        btn.click();
        expect(sidebar.classList.contains('is-recolhida')).toBe(true);
        expect(btn.getAttribute('aria-expanded')).toBe('false');
        expect(btn.textContent).toContain('left_panel_open');
        expect(localStorage.getItem('eduassets_sidebar_oculta')).toBe('1');
        // Rail shows icons only: the page name becomes the tooltip.
        expect(sidebar.querySelector<HTMLElement>('.nav-link')!.dataset.legenda).toBe('Início');
        expect(sidebar.querySelector('.nav-link')!.hasAttribute('title')).toBe(false);

        const novo = montar();
        initSidebarRecolher();
        expect(novo.sidebar.classList.contains('is-recolhida')).toBe(true);

        novo.btn.click();
        expect(novo.sidebar.classList.contains('is-recolhida')).toBe(false);
        expect(localStorage.getItem('eduassets_sidebar_oculta')).toBeNull();
        expect(novo.sidebar.querySelector('.nav-link')!.hasAttribute('data-legenda')).toBe(false);
    });

    it('funciona com o armazenamento bloqueado', () => {
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('bloqueado'); });
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('bloqueado'); });
        const { sidebar, btn } = montar();
        expect(() => initSidebarRecolher()).not.toThrow();
        expect(sidebar.classList.contains('is-recolhida')).toBe(false);
        expect(() => btn.click()).not.toThrow();
        expect(sidebar.classList.contains('is-recolhida')).toBe(true);
    });
});
