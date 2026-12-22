import type { HeadingItem } from './markdownRenderer.js';

export function iniciarScrollSpy(
    conteudoEl: HTMLElement,
    headings: HeadingItem[],
    aoEntrar: (id: string) => void
): () => void {
    if (!headings.length) return () => { };
    const root = conteudoEl.closest<HTMLElement>('.doc-content') ?? conteudoEl;

    const observer = new IntersectionObserver(
        (entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) aoEntrar(entry.target.id);
            });
        },
        { root, rootMargin: '0px 0px -70% 0px', threshold: 0 }
    );

    headings.forEach((h) => {
        const el = conteudoEl.querySelector(`#${CSS.escape(h.id)}`);
        if (el) observer.observe(el);
    });

    return () => observer.disconnect();
}

export function scrollParaSecao(conteudoEl: HTMLElement, id: string): void {
    const alvo = conteudoEl.querySelector(`#${CSS.escape(id)}`);
    if (alvo) alvo.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
