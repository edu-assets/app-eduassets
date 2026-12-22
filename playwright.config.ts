import { defineConfig } from '@playwright/test';

/** E2E_PORT lets two checkouts run the suite at the same time. */
const PORTA = Number(process.env.E2E_PORT ?? 4174);
/** E2E_URL points the suite at another build (e.g. the baseline one) instead of this checkout. */
const url = process.env.E2E_URL ?? `http://localhost:${PORTA}`;

export default defineConfig({
    testDir: 'e2e',
    fullyParallel: true,
    workers: process.env.CI ? 2 : 12,
    reporter: process.env.CI ? 'github' : 'line',
    // Reference shots are local only (rendering differs per system): see e2e/visual.spec.ts.
    snapshotPathTemplate: 'e2e/.referencia/{projectName}/{arg}{ext}',
    use: { baseURL: url, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', contextOptions: { reducedMotion: 'reduce' } },
    projects: [
        { name: 'fluxos', testMatch: ['fluxos.spec.ts', 'qualidade.spec.ts', 'casca.spec.ts', 'gestao.spec.ts'] },
        { name: 'claro', testMatch: 'visual.spec.ts', use: { viewport: { width: 1366, height: 768 } } },
        { name: 'escuro', testMatch: 'visual.spec.ts', use: { viewport: { width: 1366, height: 2200 }, colorScheme: 'dark' } },
        { name: 'ingles', testMatch: 'visual.spec.ts', use: { viewport: { width: 1366, height: 2200 }, locale: 'en-US' } },
        { name: 'celular', testMatch: 'visual.spec.ts', use: { viewport: { width: 390, height: 2400 }, hasTouch: true, isMobile: true } },
    ],
    webServer: process.env.E2E_URL ? undefined : {
        command: `npx vite build --logLevel error && npx vite preview --port ${PORTA} --strictPort`,
        env: { VITE_API_BASE_URL: 'http://localhost:3000' },
        url,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
    },
});
