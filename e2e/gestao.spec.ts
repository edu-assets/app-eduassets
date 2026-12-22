import { expect, test } from '@playwright/test';
import { abrir, clicar } from './apoio';

test.use({ viewport: { width: 1366, height: 768 } });

test('dados demorando: menu e endereço já respondem', async ({ page }) => {
    let liberar = (): void => undefined;
    const espera = new Promise<void>((resolve) => { liberar = resolve; });
    await abrir(page, 'admin', '#app/inicio');
    await page.route(/\/(ready|equipamentos|emprestimos|ocorrencias|responsaveis)(\?|$)/, async (rota) => { await espera; await rota.fallback(); });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('.nav-link[data-panel="panel-exportar"]').first().click();
    await expect(page.locator('#panel-exportar')).toHaveClass(/active/);
    await expect(page).toHaveURL(/#app\/exportar$/);
    liberar();
    await page.locator('.nav-link[data-panel="panel-devolucao"]').first().click();
    await expect(page.locator('.devolucao-item').first()).toBeVisible();
});

test('administrador: #app/dashboard abre em Estoque', async ({ page }) => {
    await abrir(page, 'admin', '#app/dashboard');
    await expect(page.locator('#tab-btn-estoque')).toHaveAttribute('aria-selected', 'true');
    await expect(page).toHaveURL(/#app\/dashboard$/);
});

test('atividade: filtra por tipo e carrega mais', async ({ page }) => {
    await abrir(page, 'admin', '#app/cadastros/atividade');
    const linhas = page.locator('.atividade-linha');
    const antes = await linhas.count();
    await clicar(page, '#btn-atividade-mais');
    expect(await linhas.count()).toBeGreaterThan(antes);
    await page.selectOption('#atividade-tipo', 'Responsavel');
    await expect(linhas).toHaveCount(1);
});

test('novo usuário sem senha recebe convite; lista de professores mostra o resultado', async ({ page }) => {
    await abrir(page, 'admin', '#app/cadastros/usuarios');
    await clicar(page, '#cadastro-modal-novo');
    await page.fill('#cad-nome-usuario', 'Caio Dias');
    await page.fill('#cad-login-usuario', 'caio@escola.example');
    await page.selectOption('#cad-nivel-acesso', 'EDITOR');
    await clicar(page, '#cadastro-modal-salvar');
    await expect(page.locator('.cadastro-usuario-row', { hasText: 'Caio Dias' })).toContainText('Convite pendente');
    await clicar(page, '#cadastro-lista-professores');
    await page.fill('#lista-professores', 'Ana Lima; ana@escola.example\nCaio de Novo; caio@escola.example');
    await clicar(page, '#lista-professores-enviar');
    await expect(page.locator('#lista-professores-resultado .cadastro-registro')).toHaveCount(2);
    await clicar(page, '#lista-professores-corrigir');
    await expect(page.locator('#lista-professores')).toHaveValue('Caio de Novo; caio@escola.example');
});

test('Minha conta: sair de todos os aparelhos volta ao login', async ({ page }) => {
    await abrir(page, 'editor', '#app/conta');
    await clicar(page, '#conta-sair-todos');
    const [req] = await Promise.all([page.waitForRequest((r) => r.url().endsWith('/auth/logout')), clicar(page, '#confirmar-exclusao-btn')]);
    expect(req.postDataJSON()).toEqual({ todos: true });
    await expect(page.locator('#modal-login')).toHaveClass(/active/);
});

test('relatório de uso: administrador baixa a planilha', async ({ page }) => {
    await abrir(page, 'admin', '#app/exportar');
    await clicar(page, '[data-tipo="uso"]');
    await clicar(page, '[data-formato="excel"]');
    const [arquivo] = await Promise.all([page.waitForEvent('download'), page.locator('#panel-exportar button[type="submit"]').click()]);
    expect(arquivo.suggestedFilename()).toMatch(/^relatorio-uso-.*\.xlsx$/);
});

test('professor: Exportar não oferece o relatório de uso; Configurações mostra só os lembretes', async ({ page }) => {
    await abrir(page, 'professor', '#app/exportar');
    await expect(page.locator('[data-tipo="devolucoes"]')).toBeVisible();
    await expect(page.locator('[data-tipo="uso"]')).toHaveCount(0);
    await abrir(page, 'professor', '#app/configuracoes');
    await expect(page.locator('#config-notif-card')).toBeVisible();
    await expect(page.locator('#config-notif-prazo')).toHaveCount(1);
    await expect(page.locator('#config-notif-emprestimo')).toHaveCount(0);
});

test('corrigir um empréstimo e alterar um agendamento', async ({ page }) => {
    await abrir(page, 'admin', '#app/devolucoes');
    await clicar(page, '.devolucao-item[data-id="102"]');
    await clicar(page, '#btn-detalhe-editar-dados');
    await page.fill('#editar-dados-observacao', 'Corrigido no teste');
    const [dados] = await Promise.all([page.waitForRequest((r) => r.url().endsWith('/emprestimos/102/dados')), clicar(page, '#confirmar-exclusao-btn')]);
    expect(dados.postDataJSON()).toMatchObject({ observacao: 'Corrigido no teste' });
    await clicar(page, '#devolucao-tab-agendamentos');
    await clicar(page, '.devolucao-item[data-id="105"]');
    await clicar(page, '#btn-detalhe-editar-agendamento');
    await page.locator('#modal-confirmar-exclusao .devolucao-qtd-input').first().fill('2');
    const [agenda] = await Promise.all([page.waitForRequest((r) => r.url().endsWith('/emprestimos/105/agendamento')), clicar(page, '#confirmar-exclusao-btn')]);
    expect(agenda.postDataJSON().itens[0].quantidade).toBe(2);
});

test('devolver com problema registra a ocorrência junto', async ({ page }) => {
    await abrir(page, 'admin', '#app/devolucoes');
    await clicar(page, '.devolucao-item[data-id="102"]');
    await clicar(page, '#btn-detalhe-registrar-problema');
    const problema = page.locator('#modal-confirmar-devolucao input[id$="descricao"]').first();
    await page.locator('#modal-confirmar-devolucao select[id$="problema"]').first().selectOption({ index: 1 });
    await problema.fill('Tela trincada');
    const [req] = await Promise.all([
        page.waitForRequest((r) => r.url().endsWith('/emprestimos/102/devolver')),
        clicar(page, '#modal-confirmar-devolucao .modal-footer .btn:not(.btn-neutral)'),
    ]);
    expect(req.postDataJSON().problemas[0]).toMatchObject({ descricao: 'Tela trincada' });
});
