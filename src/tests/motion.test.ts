// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import css from '../styles/utils/motion.css?raw';
import styles from '../styles/styles.css?raw';
import { animarMudanca, animarTroca, celebrarBotao, marcarConcluido, medirLista } from '../core/ui/motion.js';

function mockReducedMotion(reduce: boolean): void {
    window.matchMedia = vi.fn().mockReturnValue({ matches: reduce }) as unknown as typeof window.matchMedia;
}

describe('animarTroca', () => {
    afterEach(() => vi.restoreAllMocks());

    it('fades the swapped content in', () => {
        mockReducedMotion(false);
        const el = document.createElement('div');
        el.animate = vi.fn() as unknown as typeof el.animate;
        animarTroca(el);
        expect(el.animate).toHaveBeenCalledTimes(1);
    });

    it('does nothing under prefers-reduced-motion', () => {
        mockReducedMotion(true);
        const el = document.createElement('div');
        el.animate = vi.fn() as unknown as typeof el.animate;
        animarTroca(el);
        expect(el.animate).not.toHaveBeenCalled();
    });

    it('tolerates a missing element or Web Animations API', () => {
        mockReducedMotion(false);
        expect(() => animarTroca(null)).not.toThrow();
        expect(() => animarTroca(document.createElement('div'))).not.toThrow();
    });
});

describe('motion layer', () => {
    it('keeps every movement inside prefers-reduced-motion: no-preference', () => {
        const fora = css.slice(0, css.indexOf('@media (prefers-reduced-motion: no-preference)'));
        expect(fora).not.toMatch(/animation:|transform:\s*(scale|translate)/);
    });

    it('is loaded by the app stylesheet', () => {
        expect(styles).toContain('@import "utils/motion.css" layer(components);');
    });
});

/** What ListaAnimada does around a React update. */
function animarLista(container: HTMLElement, seletor: string, atualizar: () => void): void {
    const antes = medirLista(container, seletor);
    atualizar();
    if (antes) animarMudanca(container, seletor, antes);
}

describe('list animation', () => {
    function lista(ids: string[]): string {
        return ids.map((id) => `<div class="linha" data-id="${id}">${id}</div>`).join('');
    }

    function montar(ids: string[]): HTMLElement {
        const container = document.createElement('div');
        container.innerHTML = lista(ids);
        document.body.appendChild(container);
        return container;
    }

    function comAnimate(): ReturnType<typeof vi.fn> {
        const animate = vi.fn(() => ({ onfinish: null }));
        Element.prototype.animate = animate as unknown as typeof Element.prototype.animate;
        return animate;
    }

    afterEach(() => {
        delete (Element.prototype as Partial<Element>).animate;
        document.body.innerHTML = '';
    });

    it('just updates without the Web Animations API', () => {
        mockReducedMotion(false);
        const container = montar(['1', '2']);
        animarLista(container, '.linha', () => { container.innerHTML = lista(['2']); });
        expect([...container.querySelectorAll('.linha')].map((el) => el.textContent)).toEqual(['2']);
    });

    it('lays a finished row over the list, in green, and keeps one copy of it through the next update', () => {
        mockReducedMotion(false);
        comAnimate();
        const container = montar(['1', '2', '3']);
        marcarConcluido('2');
        animarLista(container, '.linha', () => { container.innerHTML = lista(['1', '3']); });
        const saindo = container.querySelector<HTMLElement>('.is-saindo');
        expect(saindo?.dataset.id).toBe('2');
        expect(saindo?.classList.contains('is-concluido')).toBe(true);
        expect(saindo?.getAttribute('aria-hidden')).toBe('true');

        animarLista(container, '.linha', () => { container.innerHTML = lista(['1', '3']); });
        expect(container.querySelectorAll('.is-saindo')).toHaveLength(1);
        expect(container.querySelectorAll('.linha:not(.is-saindo)')).toHaveLength(2);
    });

    it('tints a new row but stays still for a search or tab change (many rows at once)', () => {
        mockReducedMotion(false);
        const animate = comAnimate();
        const container = montar(['1', '2']);
        animarLista(container, '.linha', () => { container.innerHTML = lista(['1', '2', '3']); });
        expect(container.querySelector('[data-id="3"]')!.classList.contains('is-recem-chegado')).toBe(true);

        animate.mockClear();
        animarLista(container, '.linha', () => { container.innerHTML = lista(['7', '8', '9']); });
        expect(animate).not.toHaveBeenCalled();
        expect(container.querySelector('.is-saindo')).toBeNull();
    });

    it('does nothing extra under prefers-reduced-motion', () => {
        mockReducedMotion(true);
        const animate = comAnimate();
        const container = montar(['1', '2']);
        marcarConcluido('1');
        animarLista(container, '.linha', () => { container.innerHTML = lista(['2']); });
        expect(animate).not.toHaveBeenCalled();
        expect(container.querySelector('.is-saindo')).toBeNull();
    });
});

describe('celebrarBotao', () => {
    it('turns the button green for a moment, then back', () => {
        vi.useFakeTimers();
        mockReducedMotion(false);
        const botao = document.createElement('button');
        celebrarBotao(botao);
        expect(botao.classList.contains('is-sucesso')).toBe(true);
        vi.advanceTimersByTime(1500);
        expect(botao.classList.contains('is-sucesso')).toBe(false);
        vi.useRealTimers();
    });
});
