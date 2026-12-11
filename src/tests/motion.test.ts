// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import css from '../styles/utils/motion.css?raw';
import styles from '../styles/styles.css?raw';
import { animarTroca } from '../core/ui/motion.js';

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
        expect(styles).toContain('@import "utils/motion.css";');
    });
});
