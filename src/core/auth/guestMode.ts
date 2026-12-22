import { showToast } from '../ui/index.js';
import { subscribe, t } from '../state/i18nStore.js';

export const GUEST_MESSAGE = 'Faça login para registrar alterações.';
const msg = (): string => t('convidado.aviso');
const GATED = '[data-requires-auth], [data-requires-admin]';
const PREV_TITLE = 'guestPrevTitle';
const PREV_TAB = 'guestPrevTabindex';

/** Dispatched on document by the guest "Entrar" buttons; the auth feature opens the login screen. */
export const EVENTO_ABRIR_LOGIN = 'eduassets:abrir-login';

function gate(el: HTMLElement): void {
    if (el.getAttribute('aria-disabled') === 'true') return;
    el.setAttribute('aria-disabled', 'true');
    el.dataset[PREV_TITLE] = el.getAttribute('title') ?? '';
    el.dataset[PREV_TAB] = el.getAttribute('tabindex') ?? '';
    el.setAttribute('title', msg());
}

function ungate(el: HTMLElement): void {
    if (!(PREV_TITLE in el.dataset)) return;
    el.removeAttribute('aria-disabled');
    const prev = el.dataset[PREV_TITLE];
    if (prev) el.setAttribute('title', prev);
    else el.removeAttribute('title');
    const tab = el.dataset[PREV_TAB];
    if (tab) el.setAttribute('tabindex', tab);
    else el.removeAttribute('tabindex');
    delete el.dataset[PREV_TITLE];
    delete el.dataset[PREV_TAB];
}

function syncControls(guest: boolean): void {
    document.querySelectorAll<HTMLElement>(GATED).forEach(el => (guest ? gate(el) : ungate(el)));
}

let observer: MutationObserver | null = null;

/** Gated controls rendered later (lists, menus) get the same affordances; only childList changes, so no loops. */
function watchNewControls(guest: boolean): void {
    if (!guest) {
        observer?.disconnect();
        observer = null;
        return;
    }
    if (observer || !document.body) return;
    observer = new MutationObserver(mutations => {
        for (const m of mutations) {
            m.addedNodes.forEach(node => {
                if (!(node instanceof HTMLElement)) return;
                if (node.matches(GATED)) gate(node);
                node.querySelectorAll<HTMLElement>(GATED).forEach(gate);
            });
        }
    });
    observer.observe(document.body, { childList: true, subtree: true });
}

function intercept(e: Event): void {
    const t = e.target as Element | null;
    const el = t?.closest?.(GATED);
    if (!el || !document.body.classList.contains('guest-mode')) return;
    if (e instanceof KeyboardEvent && e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!(e instanceof KeyboardEvent) || e.type === 'keydown') showToast(msg(), 'warning');
}

let listening = false;

/** Applies (or removes) all guest-mode affordances. Idempotent. */
export function applyGuestMode(guest: boolean): void {
    syncControls(guest);
    watchNewControls(guest);
    if (!listening) {
        listening = true;
        for (const type of ['click', 'keydown', 'keyup']) document.addEventListener(type, intercept, true);
        // Next frame: React writes the controls' own translated titles first.
        subscribe(() => requestAnimationFrame(() => document.querySelectorAll('[data-guest-prev-title]').forEach((el) => el.setAttribute('title', msg()))));
    }
}
