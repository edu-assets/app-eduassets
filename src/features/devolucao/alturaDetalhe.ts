/**
 * The detail panel fits the visible part of the screen, wherever the page is scrolled: one scroll (inside the
 * panel, with its title and actions pinned), never the page's and the panel's at once to reach "Confirmar".
 */
const MARGEM = 16;
const ALTURA_MINIMA = 320;

export function ligarAlturaDetalhe(painel: HTMLElement): void {
    const rolagem: HTMLElement | Window = painel.closest<HTMLElement>('.main-content') ?? window;
    let pendente = false;
    const ajustar = (): void => {
        pendente = false;
        const topo = Math.max(painel.getBoundingClientRect().top, MARGEM);
        const visivel = Math.round(window.innerHeight - topo - MARGEM);
        painel.style.setProperty('--detalhe-max', `${Math.max(ALTURA_MINIMA, visivel)}px`);
    };
    const agendar = (): void => {
        if (pendente) return;
        pendente = true;
        requestAnimationFrame(ajustar);
    };
    rolagem.addEventListener('scroll', agendar, { passive: true });
    window.addEventListener('resize', agendar);
    // Opening, closing or switching to a schedule changes the panel's class: measure again.
    new MutationObserver(agendar).observe(painel, { attributes: true, attributeFilter: ['class'] });
    agendar();
}
