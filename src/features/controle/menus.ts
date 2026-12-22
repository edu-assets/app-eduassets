/** Keyboard of an open row menu or "Registrar ocorrência" menu; its trigger is the previous sibling. */
const SELETOR_ITEM_MENU = '[role="menuitem"]:not(:disabled)';

export function focarPrimeiroItem(menu: HTMLElement): void {
    menu.querySelector<HTMLElement>(SELETOR_ITEM_MENU)?.focus();
}

/** `fechar` must take the menu off the screen before returning (Tab moves on from there). */
export function teclasDoMenu(e: KeyboardEvent, menu: HTMLElement, fechar: () => void): void {
    if (e.key === 'Escape') {
        e.preventDefault();
        fechar();
        (menu.previousElementSibling as HTMLElement | null)?.focus();
        return;
    }
    if (e.key === 'Tab') {
        fechar();
        return;
    }
    if (!menu.contains(e.target as Node)) return;
    const itens = Array.from(menu.querySelectorAll<HTMLElement>(SELETOR_ITEM_MENU));
    const i = itens.indexOf(e.target as HTMLElement);
    const proximo = { ArrowDown: (i + 1) % itens.length, ArrowUp: (i - 1 + itens.length) % itens.length, Home: 0, End: itens.length - 1 }[e.key];
    if (proximo === undefined) return;
    e.preventDefault();
    itens[proximo]?.focus();
}
