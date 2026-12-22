import { useEffect, useRef, type RefObject } from 'react';

const MARGEM = 8;

/**
 * Rail label: the name of the icon under the pointer or the keyboard focus, in a dark label beside it
 * (fixed, outside the sidebar, so the narrow rail never clips it). Hover waits a short moment; moving to
 * the next icon keeps it up; keyboard focus shows it at once. Escape, leaving, clicking or scrolling hide it.
 * Screen readers already get each name from the link itself, so the label is aria-hidden.
 * Written to the element directly: its place is measured on every show, and nothing else renders with it.
 */
export function LegendaTrilho({ sidebar: refSidebar }: { sidebar: RefObject<HTMLElement | null> }) {
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const sidebar = refSidebar.current!;
        const legenda = ref.current!;
        let alvo: HTMLElement | null = null;
        let timer = 0;
        const visivel = (): boolean => legenda.classList.contains('is-visivel');

        const esconder = (): void => {
            window.clearTimeout(timer);
            alvo = null;
            legenda.classList.remove('is-visivel');
        };

        const mostrar = (el: HTMLElement): void => {
            const texto = el.dataset.legenda;
            if (!texto) return;
            alvo = el;
            legenda.textContent = texto;
            const r = el.getBoundingClientRect();
            const meia = legenda.offsetHeight / 2;
            const centro = Math.min(Math.max(r.top + r.height / 2, meia + MARGEM), window.innerHeight - meia - MARGEM);
            legenda.style.left = `${Math.round(r.right + 12)}px`;
            legenda.style.top = `${Math.round(centro)}px`;
            legenda.classList.add('is-visivel');
        };

        const doEvento = (e: Event): HTMLElement | null =>
            (e.target instanceof Element ? e.target.closest<HTMLElement>('[data-legenda]') : null);

        const fim = new AbortController();
        const opcoes = { signal: fim.signal };
        sidebar.addEventListener('pointerover', (e) => {
            if (e.pointerType !== 'mouse') return;
            const el = doEvento(e);
            if (!el || el === alvo) return;
            window.clearTimeout(timer);
            if (visivel()) mostrar(el);
            else timer = window.setTimeout(() => mostrar(el), 300);
        }, opcoes);
        sidebar.addEventListener('pointerout', (e) => {
            const el = doEvento(e);
            if (!el || el.contains(e.relatedTarget as Node | null)) return;
            window.clearTimeout(timer);
            // A short grace period lets the pointer reach the next icon without a new wait.
            timer = window.setTimeout(esconder, 120);
        }, opcoes);
        sidebar.addEventListener('focusin', (e) => {
            const el = doEvento(e);
            if (el?.matches(':focus-visible')) mostrar(el);
        }, opcoes);
        sidebar.addEventListener('focusout', esconder, opcoes);
        sidebar.addEventListener('click', esconder, opcoes);
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && visivel()) esconder(); }, opcoes);
        window.addEventListener('scroll', esconder, { ...opcoes, capture: true });
        window.addEventListener('resize', esconder, opcoes);
        return () => {
            window.clearTimeout(timer);
            fim.abort();
        };
    }, [refSidebar]);
    return <div ref={ref} className="sidebar-legenda" aria-hidden="true" />;
}
