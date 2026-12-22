import type { Page } from '@playwright/test';
import { AGORA, mockApi } from './mock-api.mjs';

export type Perfil = 'convidado' | 'admin' | 'editor' | 'professor' | 'saida';

/**
 * Opens the app with sample data as the given profile ("saida" = nobody signed in, at the login screen). The clock is
 * stopped; `andando` lets it run, for page.clock.fastForward().
 */
export async function abrir(page: Page, perfil: Perfil, rota = '#app/inicio', andando = false): Promise<void> {
    if (andando) await page.clock.install({ time: new Date(AGORA) });
    else await page.clock.setFixedTime(new Date(AGORA));
    const convidado = perfil === 'convidado';
    await page.addInitScript((guest) => {
        localStorage.setItem('eduassets_analytics_consent', JSON.stringify({ v: 1, choice: 'denied', at: '2026-12-01T12:00:00.000Z' }));
        if (guest) sessionStorage.setItem('eduassets_guest_entry_authorized', 'true');
    }, convidado);
    await mockApi(page, convidado || perfil === 'saida' ? false : perfil === 'admin' ? true : perfil);
    await page.goto(`/${rota}`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
}

export async function abrirPainel(page: Page, slug: string): Promise<void> {
    await page.evaluate((s) => { location.hash = `#app/${s}`; }, slug);
    await assentar(page);
}

/** Lets data, measured layout and the panel's own timers settle. */
export async function assentar(page: Page, ms = 350): Promise<void> {
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(ms);
}

/** Clicks through the DOM: also reaches controls that are off screen or under a drawer in one of the layouts. */
export async function clicar(page: Page, seletor: string): Promise<void> {
    await page.locator(seletor).first().evaluate((el: HTMLElement) => el.click());
    await assentar(page);
}
