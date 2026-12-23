import { expect, test } from '@playwright/test';
import { abrir, abrirPainel, assentar, clicar } from './apoio';

test.use({ viewport: { width: 1366, height: 768 } });

test('login: senha errada avisa, senha certa abre o app, sair volta ao login', async ({ page }) => {
    await abrir(page, 'saida', '#login');
    await page.fill('#login-email', 'admin.demo');
    await page.fill('#login-senha', 'errada');
    await page.click('#login-btn-entrar');
    await expect(page.locator('#login-erro')).not.toBeEmpty();
    await page.fill('#login-senha', 'senha-demo');
    await page.click('#login-btn-entrar');
    await expect(page.locator('#modal-login')).not.toHaveClass(/active/);
    await expect(page.locator('#panel-inicio')).toHaveClass(/active/);
    await clicar(page, '#user-menu-trigger');
    await clicar(page, '#btn-user-menu-sair');
    await expect(page.locator('#modal-login')).toHaveClass(/active/);
});

test('Minha conta: Sair volta ao login', async ({ page }) => {
    await abrir(page, 'admin', '#app/conta');
    await clicar(page, '#conta-sair');
    await expect(page.locator('#modal-login')).toHaveClass(/active/);
});

test('sair em uma aba leva a outra ao login', async ({ page, context }) => {
    await abrir(page, 'admin', '#app/dashboard');
    const outra = await context.newPage();
    await abrir(outra, 'admin', '#app/conta');
    await clicar(outra, '#conta-sair');
    await expect(page.locator('#modal-login')).toHaveClass(/active/);
});

test('convidado entra e não abre Cadastros', async ({ page }) => {
    await abrir(page, 'saida', '#login');
    await page.click('#login-continuar-convidado');
    await abrirPainel(page, 'cadastros');
    await expect(page.locator('#panel-inicio')).toHaveClass(/active/);
});

test('empréstimo: registra e aparece em Devoluções', async ({ page }) => {
    await abrir(page, 'admin', '#app/emprestimo');
    await page.selectOption('#responsavel', { index: 1 });
    await page.fill('#solicitante', 'Turma Nova');
    await page.selectOption('#equipamento', '1');
    await page.fill('#quantidade', '3');
    await page.click('#btn-adicionar-item');
    await page.click('#form-emprestimo button[type="submit"]');
    await expect(page.locator('.toast-success')).toBeVisible();
    await abrirPainel(page, 'devolucoes');
    await expect(page.locator('#lista-devolucoes-items')).toContainText('Turma Nova');
});

test('empréstimo: sem itens não envia', async ({ page }) => {
    let enviados = 0;
    page.on('request', (r) => { if (r.method() === 'POST' && r.url().endsWith('/emprestimos')) enviados++; });
    await abrir(page, 'admin', '#app/emprestimo');
    await page.selectOption('#responsavel', { index: 1 });
    await page.click('#form-emprestimo button[type="submit"]');
    await assentar(page);
    expect(enviados).toBe(0);
});

test('devolução total e Desfazer', async ({ page }) => {
    await abrir(page, 'admin', '#app/devolucoes');
    const linha = page.locator('.devolucao-item[data-id="102"]:not(.is-saindo)');
    await linha.locator('.devolver-btn').click();
    await clicar(page, '#modal-confirmar-devolucao-btn, #modal-confirmar-devolucao .modal-footer .btn:not(.btn-neutral)');
    await expect(linha).toHaveCount(0);
    await page.click('.toast-acao');
    await expect(linha).toHaveCount(1);
});

test('devolução parcial mantém o empréstimo na lista', async ({ page }) => {
    await abrir(page, 'admin', '#app/devolucoes');
    await page.locator('.devolucao-item[data-id="109"] .devolver-btn').click();
    await page.locator('#modal-devolucao-itens input[type="number"]').first().fill('5');
    const [req] = await Promise.all([
        page.waitForRequest((r) => r.url().endsWith('/emprestimos/109/devolver')),
        clicar(page, '#modal-confirmar-devolucao .modal-footer .btn:not(.btn-neutral)'),
    ]);
    expect(req.postDataJSON().itens[0]).toEqual({ equipamentoId: 1, quantidade: 5 });
    await expect(page.locator('.devolucao-item[data-id="109"]')).toHaveCount(1);
});

test('agendamento: confirmar retirada passa para Em andamento', async ({ page }) => {
    await abrir(page, 'admin', '#app/devolucoes');
    await clicar(page, '#devolucao-tab-agendamentos');
    await page.locator('.devolucao-item[data-id="104"] .confirmar-retirada-btn').click();
    await clicar(page, '#confirmar-exclusao-btn');
    await clicar(page, '#devolucao-tab-andamento');
    await expect(page.locator('.devolucao-item[data-id="104"]')).toHaveCount(1);
});

test('ocorrência: resolver pela seleção', async ({ page }) => {
    await abrir(page, 'admin', '#app/controle');
    const linhas = page.locator('.registros-row:not(.is-saindo):visible');
    await clicar(page, '[data-controle-tab="manutencao"]');
    await page.locator('#panel-controle .lote-checkbox').first().click();
    const antes = await linhas.count();
    await page.click('#panel-controle .lote-acao');
    await page.locator('#lote-medidas').fill('Resolvido no teste.');
    await clicar(page, '#confirmar-exclusao-btn');
    await expect(linhas).toHaveCount(antes - 1);
});

test('cadastros: editar o total de um equipamento', async ({ page }) => {
    await abrir(page, 'admin', '#app/cadastros');
    await clicar(page, '[data-ajustar-total-id="2"]');
    await page.locator('#panel-cadastros input[type="number"]:visible').first().fill('61');
    const [req] = await Promise.all([
        page.waitForRequest((r) => r.method() === 'PATCH' && r.url().endsWith('/equipamentos/2')),
        page.keyboard.press('Enter'),
    ]);
    expect(req.postDataJSON().quantidadeTotal).toBe(61);
});

test('exportar CSV baixa um arquivo', async ({ page }) => {
    await abrir(page, 'admin', '#app/exportar');
    const [arquivo] = await Promise.all([page.waitForEvent('download'), page.click('.exportar-card-resumo .btn-primary')]);
    expect(arquivo.suggestedFilename()).toMatch(/\.csv$/);
});

test('trocar de idioma traduz todas as telas e volta sem sobras', async ({ page }) => {
    await abrir(page, 'admin', '#app/configuracoes');
    const textos = async () => {
        const saida: string[] = [];
        for (const s of ['inicio', 'emprestimo', 'devolucoes', 'dashboard', 'controle', 'cadastros', 'exportar', 'configuracoes', 'sobre', 'conta']) {
            await abrirPainel(page, s);
            saida.push(await page.locator('.panel.active').innerText());
        }
        return saida;
    };
    const antes = await textos();
    const trocar = async (rotulo: string) => {
        await abrirPainel(page, 'configuracoes');
        await clicar(page, `#config-idioma-group button:has-text("${rotulo}")`);
    };
    await trocar('English');
    await textos();
    await trocar('Portugu');
    expect(await textos()).toEqual(antes);
});

test('voltar do navegador reabre a tela anterior', async ({ page }) => {
    await abrir(page, 'admin');
    await page.click('.sidebar [data-panel="panel-dashboard"]');
    await page.click('.sidebar [data-panel="panel-config"]');
    await page.goBack();
    await expect(page.locator('#panel-dashboard')).toHaveClass(/active/);
});

test('atalhos: "/" vai para a busca, setas percorrem o painel lateral', async ({ page }) => {
    await abrir(page, 'admin', '#app/dashboard');
    await page.click('#tab-btn-estoque');
    await page.keyboard.press('/');
    await expect(page.locator('#dashboard-busca')).toBeFocused();
    await clicar(page, '.estoque-row');
    const titulo = page.locator('#dashboard-detalhe-titulo');
    const primeiro = await titulo.textContent();
    await page.keyboard.press('ArrowDown');
    await expect(titulo).not.toHaveText(primeiro!);
    await page.keyboard.press('Escape');
    await expect(page.locator('#dashboard-detalhe-drawer')).not.toHaveClass(/open/);
});
