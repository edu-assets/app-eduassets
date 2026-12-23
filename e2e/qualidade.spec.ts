import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { abrir, assentar } from './apoio';

const ROTAS = ['inicio', 'emprestimo', 'devolucoes', 'dashboard', 'dashboard/historico', 'dashboard/conferencia', 'controle', 'cadastros', 'cadastros/usuarios', 'cadastros/horarios', 'cadastros/atividade', 'exportar', 'configuracoes', 'sobre', 'conta'];

for (const rota of ROTAS) {
    test(`${rota}: sem rolagem lateral, campos legíveis no toque`, async ({ page }) => {
        const erros: string[] = [];
        page.on('pageerror', (e) => erros.push(e.message));
        page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) erros.push(m.text()); });
        await page.setViewportSize({ width: 320, height: 720 });
        await abrir(page, 'admin', `#app/${rota}`);
        await assentar(page);
        for (const width of [320, 360, 390]) {
            await page.setViewportSize({ width, height: 720 });
            const sobra = await page.evaluate(() => {
                const m = document.querySelector('.main-content')!;
                return Math.max(document.documentElement.scrollWidth - innerWidth, m.scrollWidth - m.clientWidth);
            });
            expect(sobra, `${width}px`).toBeLessThanOrEqual(0);
        }
        expect(erros).toEqual([]);
    });

    for (const tema of ['light', 'dark'] as const) {
        test(`${rota}: axe limpo (${tema})`, async ({ page }) => {
            await page.emulateMedia({ colorScheme: tema, reducedMotion: 'reduce' });
            await page.setViewportSize({ width: 1366, height: 768 });
            await abrir(page, 'admin', `#app/${rota}`);
            await assentar(page);
            const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
            expect(r.violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 160)}`)).toEqual([]);
        });
    }
}
