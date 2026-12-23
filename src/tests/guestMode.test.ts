// @vitest-environment jsdom
import { beforeAll, describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('../core/ui/index.js', () => ({ showToast: vi.fn() }));

import { applyGuestMode, GUEST_MESSAGE } from '../core/auth/guestMode.js';
import { carregarIngles, definirIdioma } from '../core/state/i18nStore.js';
import { Estoque } from '../features/dashboard/Estoque.js';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { showToast } from '../core/ui/index.js';

beforeAll(carregarIngles);

describe('guestMode', () => {
    beforeEach(() => {
        sessionStorage.clear();
        definirIdioma('pt');
        document.body.className = 'guest-mode';
        document.body.innerHTML =
            '<main class="main-content"><button id="b" data-requires-auth title="orig">Salvar</button></main>';
        vi.clearAllMocks();
    });

    it('applies and restores aria-disabled and title', () => {
        const b = document.getElementById('b')!;
        applyGuestMode(true);
        expect(b.getAttribute('aria-disabled')).toBe('true');
        expect(b.title).toBe(GUEST_MESSAGE);
        applyGuestMode(false);
        expect(b.hasAttribute('aria-disabled')).toBe(false);
        expect(b.title).toBe('orig');
    });

    it('blocks click and keyboard activation', () => {
        const b = document.getElementById('b')!;
        const spy = vi.fn();
        b.addEventListener('click', spy);
        applyGuestMode(true);
        b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
        b.click();
        expect(spy).not.toHaveBeenCalled();
        expect(showToast).toHaveBeenCalled();
    });

    it('translates titles when switching to English', async () => {
        applyGuestMode(true);
        definirIdioma('en');
        await new Promise(requestAnimationFrame);
        expect(document.getElementById('b')!.title).toBe('Sign in to save changes.');
        definirIdioma('pt');
    });

    it('blocks and marks gated controls added after applyGuestMode', async () => {
        applyGuestMode(true);
        const late = document.createElement('div');
        late.innerHTML = '<button id="late" data-requires-admin>Excluir</button>';
        document.querySelector('main')!.append(late);
        await Promise.resolve();
        const btn = document.getElementById('late')!;
        expect(btn.getAttribute('aria-disabled')).toBe('true');
        const spy = vi.fn();
        btn.addEventListener('click', spy);
        btn.click();
        expect(spy).not.toHaveBeenCalled();
        applyGuestMode(false);
        expect(btn.hasAttribute('aria-disabled')).toBe(false);
    });

    it('intercepts gated controls even without aria-disabled while in guest-mode', () => {
        applyGuestMode(true);
        const btn = document.createElement('button');
        btn.setAttribute('data-requires-auth', '');
        document.body.append(btn);
        const spy = vi.fn();
        btn.addEventListener('click', spy);
        btn.click();
        expect(spy).not.toHaveBeenCalled();
    });

    it('does not block gated controls for authenticated users', async () => {
        document.body.className = '';
        applyGuestMode(false);
        const btn = document.createElement('button');
        btn.setAttribute('data-requires-auth', '');
        document.body.append(btn);
        await Promise.resolve();
        const spy = vi.fn();
        btn.addEventListener('click', spy);
        btn.click();
        expect(spy).toHaveBeenCalledTimes(1);
        expect(btn.hasAttribute('aria-disabled')).toBe(false);
    });

    it('restores the original title after a language switch', () => {
        const b = document.getElementById('b')!;
        applyGuestMode(true);
        definirIdioma('en');
        applyGuestMode(false);
        expect(b.title).toBe('orig');
        definirIdioma('pt');
    });

    it('stock badge follows the language on re-render', () => {
        const eq = { id: 1, modelo: 'M', categoria: { nome: 'C' }, quantidadeTotal: 20, quantidadeDisponivel: 1, quantidadeQuebrada: 0 } as never;
        definirIdioma('en');
        const estoque = () => renderToStaticMarkup(createElement(Estoque, { equipamentos: [eq], aoAbrir: vi.fn(), aoLimpar: vi.fn() }));
        expect(estoque()).toContain('Low stock');
        definirIdioma('pt');
        expect(estoque()).toContain('Estoque baixo');
    });
});
