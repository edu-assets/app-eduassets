import { expect, test, type Page } from '@playwright/test';
import { abrir, assentar, clicar } from './apoio';

test.use({ viewport: { width: 1366, height: 768 } });

const legenda = (page: Page) => page.locator('.sidebar-legenda');

test('menu recolhido: legenda no mouse e no teclado, escolha guardada', async ({ page }) => {
    await abrir(page, 'admin', '#app/inicio');
    await page.click('#btn-sidebar-recolher');
    await expect(page.locator('#sidebar')).toHaveClass(/is-recolhida/);
    await expect(page.locator('#btn-sidebar-recolher')).toHaveAttribute('aria-expanded', 'false');
    await page.mouse.move(700, 700);
    await assentar(page, 500);
    await page.hover('#sidebar [data-panel="panel-dashboard"]');
    await expect(legenda(page)).toHaveClass(/is-visivel/);
    await expect(legenda(page)).toHaveText('Dashboard');
    await page.hover('#sidebar [data-panel="panel-exportar"]');
    await expect(legenda(page)).toHaveText('Exportar');
    await page.keyboard.press('Escape');
    await expect(legenda(page)).not.toHaveClass(/is-visivel/);
    await page.mouse.move(700, 700);
    await page.focus('#btn-sidebar-recolher');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(legenda(page)).toHaveClass(/is-visivel/);
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('#sidebar')).toHaveClass(/is-recolhida/);
    await page.click('#btn-sidebar-recolher');
    await expect(page.locator('#sidebar')).not.toHaveClass(/is-recolhida/);
});

test('menu da pessoa: abre, Esc e clique fora fecham, leva à conta e à ajuda da tela', async ({ page }) => {
    await abrir(page, 'admin', '#app/devolucoes');
    const menu = page.locator('#user-menu-dropdown');
    await page.click('#user-menu-trigger');
    await expect(menu).toHaveClass(/active/);
    await page.keyboard.press('Escape');
    await expect(menu).not.toHaveClass(/active/);
    await page.click('#user-menu-trigger');
    await page.click('.main-content', { position: { x: 600, y: 60 } });
    await expect(menu).not.toHaveClass(/active/);
    await page.click('#user-menu-trigger');
    await page.click('#btn-user-menu-ajuda');
    await expect(page.locator('#modal-documentacao')).toHaveClass(/active/);
    await page.keyboard.press('Escape');
    await expect(page.locator('#modal-documentacao')).not.toHaveClass(/active/);
    await page.click('#user-menu-trigger');
    await page.click('#user-menu-dropdown [data-panel="panel-conta"]');
    await expect(page.locator('#panel-conta')).toHaveClass(/active/);
    await expect(page.locator('#user-menu-trigger')).toHaveAttribute('aria-current', 'page');
    await expect(menu).not.toHaveClass(/active/);
});

test('navegar: link marcado, título da aba, foco no título, pular para o conteúdo', async ({ page }) => {
    await abrir(page, 'admin', '#app/inicio');
    await page.click('#sidebar [data-panel="panel-exportar"]');
    await expect(page.locator('#sidebar .nav-link.active')).toHaveCount(1);
    await expect(page.locator('#sidebar [data-panel="panel-exportar"]')).toHaveAttribute('aria-current', 'page');
    await expect(page).toHaveTitle('Exportar · eduAssets');
    await expect(page.locator('#panel-exportar .panel-title')).toBeFocused();
    expect(new URL(page.url()).hash).toBe('#app/exportar');
    await clicar(page, '.skip-link');
    await expect(page.locator('#panel-exportar .panel-title')).toBeFocused();
    await expect(page.locator('#sidebar [data-panel="panel-cadastros"]')).toHaveAttribute('href', '#app/cadastros');
});

test('celular: menu abre, navega e fecha; Esc e fundo também fecham', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await abrir(page, 'admin', '#app/inicio');
    const sidebar = page.locator('#sidebar');
    await page.click('#btn-mobile-menu');
    await expect(sidebar).toHaveClass(/open/);
    await page.keyboard.press('Escape');
    await expect(sidebar).not.toHaveClass(/open/);
    await page.click('#btn-mobile-menu');
    await page.click('#sidebar-backdrop', { position: { x: 380, y: 400 } });
    await expect(sidebar).not.toHaveClass(/open/);
    await page.click('#btn-mobile-menu');
    await page.click('#sidebar [data-panel="panel-controle"]');
    await expect(sidebar).not.toHaveClass(/open/);
    await expect(page.locator('#panel-controle')).toHaveClass(/active/);
});

test('convidado: Entrar no menu e no celular abrem o login, com o foco no e-mail', async ({ page }) => {
    await abrir(page, 'convidado', '#app/inicio');
    await page.click('#btn-auth-toggle');
    await expect(page.locator('#modal-login')).toHaveClass(/active/);
    await expect(page.locator('#login-email')).toBeFocused();
    await page.click('#login-continuar-convidado');
    await expect(page.locator('#panel-inicio')).toBeVisible();
    await page.setViewportSize({ width: 390, height: 800 });
    await page.click('#btn-mobile-entrar');
    await expect(page.locator('#modal-login')).toHaveClass(/active/);
});

test('login: idioma, tema e telas legais', async ({ page }) => {
    await abrir(page, 'saida', '#login');
    await page.click('[data-entry-language="en"]');
    await expect(page.locator('#login-btn-entrar')).toContainText('Sign in');
    await expect(page.locator('[data-entry-language="en"]')).toHaveAttribute('aria-pressed', 'true');
    await page.click('[data-entry-language="pt"]');
    await page.click('[data-entry-theme-toggle]');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.click('.login-gate-footnote a[href="#privacidade"]');
    await expect(page.locator('#modal-privacy')).toHaveClass(/active/);
    await page.click('.terms-screen__back--secondary >> visible=true');
    await expect(page.locator('#cookie-consent')).toBeVisible();
    await expect(page.locator('[data-consent-choice="granted"]')).toBeFocused();
    await page.click('[data-consent-choice="denied"]');
    await expect(page.locator('#cookie-consent')).toBeHidden();
    await page.click('#modal-privacy [data-privacy-close] >> nth=-1');
    await expect(page.locator('#modal-login')).toHaveClass(/active/);
    await page.goBack();
    await expect(page.locator('#modal-privacy')).toHaveClass(/active/);
});

test('recuperar senha: valida o e-mail e volta; link do e-mail abre a nova senha', async ({ page }) => {
    await abrir(page, 'saida', '#login');
    await page.locator('#login-esqueci-senha').evaluate((el: HTMLElement) => { el.hidden = false; });
    await page.click('#login-esqueci-senha');
    await expect(page.locator('#recuperar-email')).toBeFocused();
    await page.fill('#recuperar-email', 'x');
    await page.click('#recuperar-enviar');
    await expect(page.locator('#recuperar-email')).toHaveAttribute('aria-invalid', 'true');
    await page.click('#recuperar-senha-form [data-voltar-login]');
    await expect(page.locator('#login-email')).toBeFocused();
    await page.goto(`/?r=1#redefinir-senha=${'a'.repeat(43)}`, { waitUntil: 'networkidle' });
    await expect(page.locator('#redefinir-nova')).toBeFocused();
    expect(page.url()).not.toContain('redefinir-senha');
    await page.fill('#redefinir-nova', 'NovaSenha#2026x');
    await page.fill('#redefinir-confirmar', 'outra');
    await page.click('#redefinir-salvar');
    await expect(page.locator('#redefinir-confirmar')).toHaveAttribute('aria-invalid', 'true');
});

test('sessão expirando: aviso com contagem, Esc continua', async ({ page }) => {
    await abrir(page, 'admin', '#app/dashboard', true);
    await page.focus('#sidebar [data-panel="panel-exportar"]');
    await page.clock.fastForward('28:30');
    await expect(page.locator('#modal-sessao-expirando')).toHaveClass(/active/);
    await expect(page.locator('#sessao-aviso-continuar')).toBeFocused();
    await expect(page.locator('#sessao-aviso-contagem')).toHaveText(/^01:[0-3]\d$/);
    await page.keyboard.press('Escape');
    await expect(page.locator('#modal-sessao-expirando')).not.toHaveClass(/active/);
    await expect(page.locator('#sidebar [data-panel="panel-exportar"]')).toBeFocused();
    await page.clock.fastForward('31:00');
    await expect(page.locator('#modal-login')).toHaveClass(/active/);
});

test('cookies: o aviso aparece sem escolha e some ao recusar', async ({ page }) => {
    await abrir(page, 'admin', '#app/inicio');
    await page.evaluate(() => localStorage.removeItem('eduassets_analytics_consent'));
    await page.addInitScript(() => localStorage.removeItem('eduassets_analytics_consent'));
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('#cookie-consent')).toBeVisible();
    await page.click('[data-consent-choice="denied"]');
    await expect(page.locator('#cookie-consent')).toBeHidden();
});
