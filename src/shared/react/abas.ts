import type { KeyboardEvent } from 'react';

/** Arrow keys, Home and End on a `role="tablist"`: moves focus and activates the tab (its onClick runs). */
export function teclasDasAbas(e: KeyboardEvent<HTMLElement>): void {
    const abas = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]'));
    const i = abas.indexOf((e.target as HTMLElement).closest<HTMLElement>('[role="tab"]')!);
    if (i < 0) return;
    const proxima = { ArrowRight: (i + 1) % abas.length, ArrowLeft: (i - 1 + abas.length) % abas.length, Home: 0, End: abas.length - 1 }[e.key];
    if (proxima === undefined) return;
    e.preventDefault();
    abas[proxima].click();
    abas[proxima].focus();
}

/** Attributes of one tab; the active one is the only tab stop. */
export function propsAba(ativa: boolean) {
    return { type: 'button', role: 'tab', 'aria-selected': ativa, tabIndex: ativa ? 0 : -1 } as const;
}
