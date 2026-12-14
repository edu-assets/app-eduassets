// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { tratarAtalho } from '../core/ui/atalhos.js';

function tecla(key: string, alvo: EventTarget, extra: KeyboardEventInit = {}): KeyboardEvent {
    const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra });
    Object.defineProperty(e, 'target', { value: alvo });
    return e;
}

describe('atalhos de teclado', () => {
    beforeEach(() => {
        document.body.innerHTML = `
            <main>
                <section class="panel active"><input id="controle-busca"></section>
                <section class="panel"><input id="dashboard-busca"></section>
                <form id="form-emprestimo"><input id="quantidade"></form>
            </main>`;
        // jsdom has no layout: treat every element as visible.
        Object.defineProperty(HTMLElement.prototype, 'offsetParent', { configurable: true, get() { return document.body; } });
    });

    it('"/" focuses the search of the active screen', () => {
        const e = tecla('/', document.body);
        tratarAtalho(e);
        expect(document.activeElement?.id).toBe('controle-busca');
        expect(e.defaultPrevented).toBe(true);
    });

    it('"/" typed inside a field stays a character', () => {
        const campo = document.getElementById('quantidade')!;
        const e = tecla('/', campo);
        tratarAtalho(e);
        expect(e.defaultPrevented).toBe(false);
    });

    it('Ctrl+Enter inside the loan form submits it; elsewhere does nothing', () => {
        const form = document.getElementById('form-emprestimo') as HTMLFormElement;
        const enviar = vi.fn();
        form.requestSubmit = enviar;
        tratarAtalho(tecla('Enter', document.getElementById('quantidade')!, { ctrlKey: true }));
        expect(enviar).toHaveBeenCalledTimes(1);
        tratarAtalho(tecla('Enter', document.body, { ctrlKey: true }));
        expect(enviar).toHaveBeenCalledTimes(1);
    });
});
