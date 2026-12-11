const REDUZIR = '(prefers-reduced-motion: reduce)';

/**
 * Fades new content into a panel that is already open (another card or row was picked):
 * the panel stays put and only what it shows changes. No-op under reduced motion or without the Web Animations API.
 */
export function animarTroca(el: Element | null | undefined): void {
    if (!(el instanceof HTMLElement) || typeof el.animate !== 'function') return;
    if (typeof window.matchMedia === 'function' && window.matchMedia(REDUZIR).matches) return;
    el.animate(
        [{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }],
        { duration: 180, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    );
}
