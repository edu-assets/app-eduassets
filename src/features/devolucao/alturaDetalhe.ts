/**
 * The detail panel opens at its full height and stays put while the list scrolls beside it: it sticks at the
 * offset where it starts (so it never moves) and fills the screen down to where the page content ends. Measured only when
 * the panel opens or the window resizes, never while scrolling, so the page scroll stays smooth.
 */
const ALTURA_MINIMA = 320;

export function ligarAlturaDetalhe(painel: HTMLElement): void {
    const rolagem = painel.closest<HTMLElement>('.main-content');
    const layout = painel.parentElement;
    if (!rolagem || !layout) return;
    const medir = (): void => {
        const estilo = getComputedStyle(rolagem);
        const recuoTopo = parseFloat(estilo.paddingTop) || 0;
        const recuoBase = parseFloat(estilo.paddingBottom) || 0;
        // Where the panel starts with the page at the top, from the scroller's edge.
        const inicio = layout.getBoundingClientRect().top - rolagem.getBoundingClientRect().top + rolagem.scrollTop;
        // Sticky offsets count from inside the scroller's padding: sticking at its start, it never moves.
        painel.style.setProperty('--detalhe-top', `${Math.max(0, Math.round(inicio - recuoTopo))}px`);
        // Down to where the page content ends, so the list's end never pushes the panel up.
        painel.style.setProperty('--detalhe-altura', `${Math.max(ALTURA_MINIMA, Math.floor(rolagem.clientHeight - inicio - recuoBase))}px`);
    };
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(medir).observe(rolagem);
    new MutationObserver(medir).observe(painel, { attributes: true, attributeFilter: ['class'] });
    medir();
}
