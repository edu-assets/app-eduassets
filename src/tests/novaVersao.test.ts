// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => { vi.resetModules(); vi.doUnmock('../core/i18n/en.json'); localStorage.clear(); });

describe('parts of the app downloaded on demand', () => {
    it('a part that no longer exists on the server offers a reload, and never reloads alone', async () => {
        const { initNovaVersao } = await import('../core/ui/novaVersao.js');
        initNovaVersao();
        window.dispatchEvent(new Event('vite:preloadError'));
        window.dispatchEvent(new Event('vite:preloadError'));
        const avisos = document.querySelectorAll('.toast');
        expect(avisos).toHaveLength(1);
        expect(avisos[0].textContent).toContain('recarregue a página');
        expect(avisos[0].querySelector('.toast-acao')?.textContent).toBe('Recarregar');
    });

    it('English is loaded before the first screen, and switching to it waits for the texts', async () => {
        localStorage.setItem('eduassets_lang', 'en');
        vi.resetModules();
        const i18n = await import('../core/state/i18nStore.js');
        await i18n.initI18n();
        expect(i18n.t('feedback.recarregar_pagina')).toBe('Reload');

        localStorage.setItem('eduassets_lang', 'pt');
        vi.resetModules();
        const outra = await import('../core/state/i18nStore.js');
        await outra.initI18n();
        outra.definirIdioma('en');
        expect(outra.getIdioma()).toBe('pt');
        await vi.waitFor(() => expect(outra.getIdioma()).toBe('en'));
        expect(outra.traduzirTexto('Recarregar')).toBe('Reload');
    });
});
