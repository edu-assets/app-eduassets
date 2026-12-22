import { flushSync } from 'react-dom';
import { isAdmin } from '../auth/permissions.js';
import { isAcessoConvidadoAutorizado, isAutenticado, subscribe as subscribeAuth } from '../state/authStore.js';
import { subscribe as subscribeI18n, t } from '../state/i18nStore.js';
import {
    EVENTO_PAINEL_ATIVADO,
    ROTA_INICIAL,
    ehHashApp,
    getDefinicaoRota,
    parseRota,
    rotaDoPainel,
    rotaDoSlug,
    serializarRota,
} from './appRoutes.js';
import type { DefinicaoRota, PainelAtivadoDetalhe, RotaApp, SlugRota } from './appRoutes.js';

/**
 * Hash router of the app shell. Each panel has a route "#app/<slug>" (see appRoutes.ts): sidebar links
 * update the URL (one history entry per navigation, so Back/Forward work), `hashchange` renders the
 * matching panel, a reload reopens it once the auth/guest bootstrap is done.
 */

export { EVENTO_PAINEL_ATIVADO };
export type { PainelAtivadoDetalhe };

const NOME_APP = 'eduAssets';
const PAINEL_404 = 'panel-404';

export interface OpcoesNavegacao {
    /** Inner tab, e.g. "historico" for the dashboard. */
    aba?: string;
    /** Replace the current history entry instead of adding one. */
    substituir?: boolean;
    /** Move focus to the panel heading (default true: user-initiated navigation). */
    focar?: boolean;
}

let rotaAtual: RotaApp | null = null;
/** Hash of the last rendered route; null while the URL is outside the app (#login, #termos…). */
let hashRenderizado: string | null = null;
let iniciado = false;

/** Panel on screen. The shell (App.tsx) draws it and marks its link in the sidebar. */
let painelAtivo = getDefinicaoRota(ROTA_INICIAL).painelId;
const ouvintesPainel = new Set<() => void>();

export const getPainelAtivo = (): string => painelAtivo;

export function subscribePainelAtivo(callback: () => void): () => void {
    ouvintesPainel.add(callback);
    return () => { ouvintesPainel.delete(callback); };
}

/** Real address of a panel, so its links can also be opened in a new tab or copied. */
export function hrefDoPainel(painelId: string): string {
    const rota = rotaDoPainel(painelId);
    return rota ? serializarRota({ slug: rota.slug }) : '#';
}

export function podeAcessarRota(rota: DefinicaoRota): boolean {
    if (rota.acesso === 'admin') return isAdmin();
    if (rota.acesso === 'autenticado') return isAutenticado();
    return true;
}

/** Applies the permission guard: a panel the current user may not open falls back to the home panel. */
function rotaPermitida(rota: RotaApp): RotaApp {
    return podeAcessarRota(getDefinicaoRota(rota.slug)) ? rota : { slug: ROTA_INICIAL };
}

/** Last panel route shown (kept while the URL is at #login, e.g. after the session expired). */
export function getRotaAtual(): RotaApp | null {
    return rotaAtual ? { ...rotaAtual } : null;
}

/** Hash of the last panel route shown ("#app/devolucoes"), or null before any panel was shown. */
export function getHashRotaAtual(): string | null {
    return rotaAtual ? serializarRota(rotaAtual) : null;
}

/** True once initNavigation ran: from then on panels are rendered by the router. */
export function isNavegacaoIniciada(): boolean {
    return iniciado;
}

/**
 * Forgets the last panel shown, so the next bare "#app" entry opens the home panel. Used on an explicit
 * sign-out: the next person who signs in on this tab must not land on the previous user's panel.
 */
export function esquecerRotaAtual(): void {
    rotaAtual = null;
}

/**
 * Opens a panel by slug (unknown slugs and forbidden panels open the home panel). Renders immediately and
 * records the route in the URL. Returns the route actually shown.
 */
export function navegarPara(slug: SlugRota | string, opcoes: OpcoesNavegacao = {}): RotaApp {
    const definicao = rotaDoSlug(slug);
    const pedida: RotaApp = definicao
        ? { slug: definicao.slug, ...(opcoes.aba && definicao.abas?.includes(opcoes.aba) ? { aba: opcoes.aba } : {}) }
        : { slug: ROTA_INICIAL };
    const rota = rotaPermitida(pedida);
    const hash = serializarRota(rota);

    renderizar(rota, opcoes.focar ?? true);
    hashRenderizado = hash;
    if (window.location.hash !== hash) {
        if (opcoes.substituir) substituirHash(hash);
        // Assigning location.hash adds a history entry and fires `hashchange` (Analytics listens to it);
        // the router ignores that event because the hash was already rendered.
        else window.location.hash = hash;
    }
    return { ...rota };
}

function substituirHash(hash: string): void {
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}${hash}`);
}

/** Renders the route in the current URL. Bare "#app" (entering the app) reopens the last panel shown. */
function aplicarHashAtual(focar: boolean): void {
    const hash = window.location.hash;
    const lida = parseRota(hash);
    if (!lida) return;

    const pedida: RotaApp = hash === '#app' && rotaAtual
        ? rotaAtual
        : { slug: lida.slug, ...(lida.aba ? { aba: lida.aba } : {}) };
    const rota = rotaPermitida(pedida);
    const canonico = serializarRota(rota);
    // Unknown slugs, forbidden panels and bare "#app" are rewritten without adding a history entry.
    if (hash !== canonico) substituirHash(canonico);

    renderizar(rota, focar);
    hashRenderizado = canonico;
}

function aoMudarHash(): void {
    const hash = window.location.hash;
    if (!ehHashApp(hash)) {
        hashRenderizado = null;
        return;
    }
    if (hash === hashRenderizado) return;
    // Without a session or guest choice the auth flow sends the visitor to #login.
    if (!isAutenticado() && !isAcessoConvidadoAutorizado()) return;
    // Focus moves only for navigation inside the app (links, Back/Forward), not when entering it from #login.
    aplicarHashAtual(hashRenderizado !== null);
}

function renderizar(rota: RotaApp, focar: boolean): void {
    const definicao = getDefinicaoRota(rota.slug);
    rotaAtual = { ...rota };
    const painel = ativarPainel(definicao.painelId);
    if (rota.aba) {
        const aba = painel?.querySelector<HTMLElement>(`[role="tab"][data-tab="${rota.aba}"]`);
        if (aba && !aba.classList.contains('active')) aba.click();
    }
    atualizarTitulo();
    if (focar && painel) focarTitulo(painel);
    document.dispatchEvent(new CustomEvent<PainelAtivadoDetalhe>(EVENTO_PAINEL_ATIVADO, {
        detail: { painelId: painel?.id ?? definicao.painelId, slug: rota.slug },
    }));
}

/** Shows one panel (unknown ones become the 404). Returns it, already visible. */
function ativarPainel(targetId: string): HTMLElement | null {
    painelAtivo = document.getElementById(targetId) ? targetId : PAINEL_404;
    // Synchronous: the callers focus the panel's title and measure its header right after.
    flushSync(() => ouvintesPainel.forEach((ouvinte) => ouvinte()));
    document.body.dataset.painel = painelAtivo;
    return document.getElementById(painelAtivo);
}

function atualizarTitulo(): void {
    document.title = rotaAtual ? `${t(getDefinicaoRota(rotaAtual.slug).tituloChave)} · ${NOME_APP}` : NOME_APP;
}

function focarTitulo(painel: HTMLElement): void {
    const alvo = painel.querySelector<HTMLElement>('h1, h2') ?? painel;
    if (!alvo.hasAttribute('tabindex')) alvo.setAttribute('tabindex', '-1');
    // A new screen opens at its top: focusing the heading must not scroll it flush against the edge,
    // which hid the content padding and clipped the title on tall panels.
    alvo.focus({ preventScroll: true });
    const rolagem = painel.closest<HTMLElement>('.main-content');
    if (rolagem) rolagem.scrollTop = 0;
}

/** Keeps a panel tab in the URL ("#app/dashboard/historico", "#app/cadastros/usuarios") without adding history entries. */
function sincronizarAbaNaUrl(tab: HTMLElement): void {
    if (!rotaAtual || !ehHashApp(window.location.hash)) return;
    const definicao = getDefinicaoRota(rotaAtual.slug);
    const painel = document.getElementById(definicao.painelId);
    const nome = tab.dataset.tab ?? '';
    if (!painel?.contains(tab) || !definicao.abas?.includes(nome)) return;

    const rota: RotaApp = nome === definicao.abas[0] ? { slug: rotaAtual.slug } : { slug: rotaAtual.slug, aba: nome };
    rotaAtual = rota;
    const hash = serializarRota(rota);
    hashRenderizado = hash;
    if (window.location.hash !== hash) substituirHash(hash);
}

/** Re-checks the open panel after a sign-in/out (e.g. an editor must not stay on "Cadastros"). */
function aoMudarSessao(): void {
    if (!rotaAtual || !ehHashApp(window.location.hash)) return;
    if (podeAcessarRota(getDefinicaoRota(rotaAtual.slug))) return;
    navegarPara(ROTA_INICIAL, { substituir: true, focar: false });
}

function aoClicar(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (target.closest('.skip-link')) {
        const painel = document.querySelector<HTMLElement>('main .panel.active');
        if (painel) focarTitulo(painel);
        return;
    }
    const tab = target.closest<HTMLElement>('.dashboard-tab-link, .cadastro-aba');
    if (tab) {
        sincronizarAbaNaUrl(tab);
        return;
    }

    const link = target.closest<HTMLElement>('.nav-link');
    if (!link) return;
    const targetId = link.dataset.panel;
    const rota = targetId ? rotaDoPainel(targetId) : null;
    // Ctrl/Cmd/Shift-click opens the route in a new tab or window.
    if (rota && (event.ctrlKey || event.metaKey || event.shiftKey)) return;

    event.preventDefault();
    if (!targetId) return;
    if (rota) {
        navegarPara(rota.slug);
        return;
    }
    // Panels without a route (e.g. panel-404) keep the previous behavior.
    const painel = ativarPainel(targetId);
    if (painel) focarTitulo(painel);
}

let cancelarAssinaturas: Array<() => void> = [];

export function initNavigation(): void {
    if (iniciado) return;
    iniciado = true;

    document.addEventListener('click', aoClicar);
    window.addEventListener('hashchange', aoMudarHash);
    window.addEventListener('popstate', aoMudarHash);
    cancelarAssinaturas = [subscribeI18n(atualizarTitulo), subscribeAuth(aoMudarSessao)];

    // Initial render (reload or entry): restore the panel in the URL, without moving focus.
    if (ehHashApp(window.location.hash)) {
        aplicarHashAtual(false);
    } else {
        renderizar({ slug: ROTA_INICIAL }, false);
    }
}

/** Test helper: removes the listeners and forgets the router state. */
export function __resetNavigationForTests(): void {
    document.removeEventListener('click', aoClicar);
    window.removeEventListener('hashchange', aoMudarHash);
    window.removeEventListener('popstate', aoMudarHash);
    cancelarAssinaturas.forEach((cancelar) => cancelar());
    cancelarAssinaturas = [];
    iniciado = false;
    rotaAtual = null;
    hashRenderizado = null;
    painelAtivo = getDefinicaoRota(ROTA_INICIAL).painelId;
}
