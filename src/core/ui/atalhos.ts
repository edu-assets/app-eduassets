/**
 * Keyboard accelerators (F26), for people who use the app all day at the counter:
 * - "/" focuses the search field of the screen in use (as in most web apps);
 * - Ctrl+Enter (Cmd+Enter on Mac) registers the loan from anywhere in the "Novo empréstimo" form.
 * Esc and the arrow keys keep working as before (modals, menus, tabs).
 */
const SELETOR_BUSCA = 'main .panel.active input[id$="-busca"], main .panel.active input[type="search"]';

function campoEditavel(alvo: EventTarget | null): boolean {
    if (!(alvo instanceof HTMLElement)) return false;
    return alvo.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(alvo.tagName);
}

/** A dialog is on screen. Cadastros' form is an always-active overlay in the page (--inline), not a dialog. */
export function modalAberto(): boolean {
    return Boolean(document.querySelector('.modal-overlay.active:not(.modal-overlay--inline)'));
}

export function tratarAtalho(e: KeyboardEvent): void {
    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !campoEditavel(e.target) && !modalAberto()) {
        const busca = document.querySelector<HTMLInputElement>(SELETOR_BUSCA);
        if (!busca || busca.offsetParent === null) return;
        e.preventDefault();
        busca.focus();
        busca.select();
        return;
    }

    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        const form = (e.target as HTMLElement | null)?.closest?.('#form-emprestimo') as HTMLFormElement | null;
        if (!form) return;
        e.preventDefault();
        form.requestSubmit();
    }
}

export function initAtalhos(): void {
    document.addEventListener('keydown', tratarAtalho);
}
