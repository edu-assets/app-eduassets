import { useLayoutEffect, type RefObject } from 'react';

/**
 * The detail panel opens at its full height and stays put while the list scrolls beside it: it sticks at the
 * offset where it starts (so it never moves) and fills the screen down to where the page content ends. Measured only when
 * the panel opens or the window resizes, never while scrolling, so the page scroll stays smooth.
 */
const ALTURA_MINIMA = 320;

function medir(painel: HTMLElement): void {
    const rolagem = painel.closest<HTMLElement>('.main-content');
    const layout = painel.parentElement;
    if (!rolagem || !layout) return;
    const estilo = getComputedStyle(rolagem);
    const recuoTopo = parseFloat(estilo.paddingTop) || 0;
    const recuoBase = parseFloat(estilo.paddingBottom) || 0;
    // Where the panel starts with the page at the top, from the scroller's edge.
    const inicio = layout.getBoundingClientRect().top - rolagem.getBoundingClientRect().top + rolagem.scrollTop;
    // Sticky offsets count from inside the scroller's padding: sticking at its start, it never moves.
    painel.style.setProperty('--detalhe-top', `${Math.max(0, Math.round(inicio - recuoTopo))}px`);
    // Down to where the page content ends, so the list's end never pushes the panel up.
    painel.style.setProperty('--detalhe-altura', `${Math.max(ALTURA_MINIMA, Math.floor(rolagem.clientHeight - inicio - recuoBase))}px`);
}

/** `classe`: the panel's classes; a change means it opened, closed or switched mode. */
export function useAlturaDetalhe(painel: RefObject<HTMLElement | null>, classe: string): void {
    useLayoutEffect(() => { if (painel.current) medir(painel.current); }, [painel, classe]);
    useLayoutEffect(() => {
        const el = painel.current;
        const rolagem = el?.closest('.main-content');
        if (!el || !rolagem || typeof ResizeObserver === 'undefined') return undefined;
        const observador = new ResizeObserver(() => medir(el));
        observador.observe(rolagem);
        return () => observador.disconnect();
    }, [painel]);
}
