const REDUZIR = '(prefers-reduced-motion: reduce)';
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

function movimentoReduzido(): boolean {
    return typeof window.matchMedia === 'function' && window.matchMedia(REDUZIR).matches;
}

/**
 * Fades new content into a panel that is already open (another card or row was picked):
 * the panel stays put and only what it shows changes. No-op under reduced motion or without the Web Animations API.
 */
export function animarTroca(el: Element | null | undefined): void {
    if (!(el instanceof HTMLElement) || typeof el.animate !== 'function') return;
    if (movimentoReduzido()) return;
    el.animate(
        [{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }],
        { duration: 180, easing: EASE }
    );
}

/** Records the user just finished (returned, resolved, picked up): when they leave a list they leave in green. */
const concluidos = new Set<string>();

export function marcarConcluido(id: string | number | null | undefined): void {
    if (id == null) return;
    const chave = String(id);
    concluidos.add(chave);
    // The mark only matters for the next re-render; a failed request must not tint a later, unrelated removal.
    window.setTimeout(() => concluidos.delete(chave), 10_000);
}

/** Above this many changes the update is a search, a filter or a tab: it just swaps, nothing slides. */
const MAX_MUDANCAS_ANIMADAS = 2;

/**
 * Re-renders a list so it reads as the same list changing: a row that leaves fades out to the side
 * (in green when `marcarConcluido` named it), the rows below glide into its place, and a new row arrives tinted.
 * Rows are matched by `data-id`. The container must be `position: relative` (the leaving row is laid over it).
 */
export function animarLista(container: HTMLElement | null, seletor: string, atualizar: () => void): void {
    const antes = medirLista(container, seletor);
    atualizar();
    if (container && antes) animarMudanca(container, seletor, antes);
}

export interface MedidasLista {
    linhas: Map<string, { el: HTMLElement; topo: number; esquerda: number; largura: number }>;
    aindaSaindo: HTMLElement[];
}

/** Where every row is right before the list changes; null when nothing is going to be animated. */
export function medirLista(container: HTMLElement | null, seletor: string): MedidasLista | null {
    if (!container || typeof container.animate !== 'function' || movimentoReduzido()) return null;

    const antes: MedidasLista['linhas'] = new Map();
    const base = container.getBoundingClientRect();
    container.querySelectorAll<HTMLElement>(seletor).forEach((el) => {
        const id = el.dataset.id;
        // A row still fading out from the last update is not part of the list any more.
        if (!id || el.classList.contains('is-saindo')) return;
        const r = el.getBoundingClientRect();
        antes.set(id, { el, topo: r.top - base.top, esquerda: r.left - base.left, largura: r.width });
    });

    // Rows still leaving from a previous update survive this one (the store often notifies twice in a row).
    return { linhas: antes, aindaSaindo: [...container.querySelectorAll<HTMLElement>('.is-saindo')] };
}

/** Second half of `animarLista`: the list already changed, animate from the measured positions. */
export function animarMudanca(container: HTMLElement, seletor: string, { linhas: antes, aindaSaindo }: MedidasLista): void {
    aindaSaindo.forEach((el) => container.appendChild(el));

    const depois = new Map<string, HTMLElement>();
    container.querySelectorAll<HTMLElement>(seletor).forEach((el) => {
        if (el.dataset.id && !el.classList.contains('is-saindo')) depois.set(el.dataset.id, el);
    });

    const saindo = [...antes.keys()].filter((id) => !depois.has(id));
    const entrando = [...depois.keys()].filter((id) => !antes.has(id));
    if (!antes.size || saindo.length + entrando.length > MAX_MUDANCAS_ANIMADAS) return;

    const novaBase = container.getBoundingClientRect();
    depois.forEach((el, id) => {
        const anterior = antes.get(id);
        if (!anterior) {
            el.animate(
                [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }],
                { duration: 320, easing: EASE }
            );
            el.classList.add('is-recem-chegado');
            window.setTimeout(() => el.classList.remove('is-recem-chegado'), 1600);
            return;
        }
        const desloc = anterior.topo - (el.getBoundingClientRect().top - novaBase.top);
        if (Math.abs(desloc) > 1) {
            el.animate([{ transform: `translateY(${desloc}px)` }, { transform: 'none' }], { duration: 280, easing: EASE });
        }
    });

    saindo.forEach((id) => {
        const { el, topo, esquerda, largura } = antes.get(id)!;
        const concluido = concluidos.delete(id);
        el.classList.remove('selected');
        el.classList.add('is-saindo');
        if (concluido) el.classList.add('is-concluido');
        el.setAttribute('aria-hidden', 'true');
        el.inert = true;
        Object.assign(el.style, { position: 'absolute', top: `${topo}px`, left: `${esquerda}px`, width: `${largura}px`, margin: '0' });
        container.appendChild(el);
        const animacao = el.animate(
            [
                { opacity: 1, transform: 'none' },
                { opacity: 1, transform: 'none', offset: concluido ? 0.35 : 0 },
                { opacity: 0, transform: 'translateX(32px) scale(0.98)' }
            ],
            { duration: concluido ? 620 : 260, easing: EASE, fill: 'forwards' }
        );
        animacao.onfinish = () => el.remove();
    });
}

/**
 * The action button answers a completed action: for a moment it turns green with a check that pops in.
 * The label stays in place (invisible) so the button keeps its size.
 */
export function celebrarBotao(botao: HTMLElement | null | undefined): void {
    if (!botao) return;
    botao.classList.remove('is-sucesso');
    // Restart the animation if the button celebrates twice in a row.
    void botao.offsetWidth;
    botao.classList.add('is-sucesso');
    window.setTimeout(() => botao.classList.remove('is-sucesso'), movimentoReduzido() ? 900 : 1400);
}
