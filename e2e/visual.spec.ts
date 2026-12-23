import { expect, test, type Page } from '@playwright/test';
import { abrir, assentar, clicar, type Perfil } from './apoio';

/**
 * Same-pixels check between two builds on this machine. Take the reference from one build, then compare the other:
 *   E2E_URL=http://localhost:5174 npx playwright test e2e/visual.spec.ts --update-snapshots
 *   npx playwright test e2e/visual.spec.ts
 * Up to 4 px pass: Chromium varies by one pixel between runs of the same build.
 * The reference (e2e/.referencia) stays out of git: font rendering changes between systems.
 */
interface Tela { nome: string; rota: string; perfil?: Perfil; passos?: (p: Page) => Promise<void> }

const c = (...seletores: string[]) => async (p: Page) => { for (const s of seletores) await clicar(p, s); };

const adicionar = async (p: Page, id: string, qtd: string) => {
    await p.selectOption('#equipamento', id); await p.fill('#quantidade', qtd); await clicar(p, '#btn-adicionar-item');
};

const TELAS: Tela[] = [
    { nome: 'login', rota: '#login', perfil: 'saida' },
    { nome: 'termos', rota: '#termos', perfil: 'saida' },
    { nome: 'privacidade', rota: '#privacidade', perfil: 'saida' },
    { nome: 'inicio', rota: '#app/inicio' },
    { nome: 'inicio-convidado', rota: '#app/inicio', perfil: 'convidado' },
    { nome: 'inicio-professor', rota: '#app/inicio', perfil: 'professor' },
    { nome: 'emprestimo', rota: '#app/emprestimo' },
    { nome: 'emprestimo-convidado', rota: '#app/emprestimo', perfil: 'convidado' },
    { nome: 'emprestimo-professor', rota: '#app/emprestimo', perfil: 'professor', passos: async (p) => { await adicionar(p, '2', '20'); } },
    { nome: 'emprestimo-itens', rota: '#app/emprestimo', passos: async (p) => {
        await p.fill('#solicitante', 'Turma 2º C'); await p.selectOption('#responsavel', { index: 1 });
        await adicionar(p, '1', '10'); await adicionar(p, '6', '5'); await adicionar(p, '5', '3'); await adicionar(p, '2', '1');
    } },
    { nome: 'emprestimo-vazio-erro', rota: '#app/emprestimo', passos: c('#form-emprestimo button[type="submit"]') },
    { nome: 'devolucoes', rota: '#app/devolucoes' },
    { nome: 'devolucoes-convidado', rota: '#app/devolucoes', perfil: 'convidado' },
    { nome: 'devolucoes-professor', rota: '#app/devolucoes', perfil: 'professor', passos: c('.devolucao-item[data-id="103"]') },
    { nome: 'devolucoes-detalhe', rota: '#app/devolucoes', passos: c('.devolucao-item[data-id="109"]') },
    { nome: 'devolucoes-parcial', rota: '#app/devolucoes', passos: c('.devolucao-item[data-id="101"]') },
    { nome: 'devolucoes-modal', rota: '#app/devolucoes', passos: c('.devolucao-item[data-id="101"] .devolver-btn') },
    { nome: 'devolucoes-lote', rota: '#app/devolucoes', passos: c('.lote-checkbox[data-lote-id="101"]', '.lote-checkbox[data-lote-id="102"]') },
    { nome: 'devolucoes-busca-vazia', rota: '#app/devolucoes', passos: async (p) => { await p.locator('#devolucao-busca').fill('zzz'); await assentar(p, 600); } },
    { nome: 'agendamentos', rota: '#app/devolucoes', passos: c('#panel-devolucao [data-tab="agendamentos"]') },
    { nome: 'agendamentos-resolver', rota: '#app/devolucoes', passos: c('#panel-devolucao [data-tab="agendamentos"]', '.confirmar-retirada-btn.btn-warning', '[data-resolucao="NAO_RETIRADO"]') },
    { nome: 'devolucoes-estender', rota: '#app/devolucoes', perfil: 'professor', passos: c('.devolucao-item[data-id="103"]', '#btn-detalhe-estender') },
    { nome: 'dashboard', rota: '#app/dashboard' },
    { nome: 'dashboard-convidado', rota: '#app/dashboard', perfil: 'convidado' },
    { nome: 'dashboard-detalhe', rota: '#app/dashboard', passos: c('.estoque-row') },
    { nome: 'historico', rota: '#app/dashboard/historico' },
    { nome: 'historico-detalhe', rota: '#app/dashboard/historico', passos: c('.historico-row') },
    { nome: 'conferencia', rota: '#app/dashboard/conferencia' },
    { nome: 'conferencia-contar', rota: '#app/dashboard/conferencia', passos: async (p) => {
        await clicar(p, '#btn-conferir'); await p.fill('#conferencia-2', '17'); await p.fill('#conferencia-4', '3'); await clicar(p, '[data-equipamento-id="5"] .conferencia-confere');
    } },
    { nome: 'conferencia-revisar', rota: '#app/dashboard/conferencia', passos: async (p) => {
        await clicar(p, '#btn-conferir'); await p.fill('#conferencia-2', '17'); await p.fill('#conferencia-4', '3'); await clicar(p, '#btn-conferencia-revisar');
    } },
    { nome: 'ocorrencias', rota: '#app/controle' },
    { nome: 'ocorrencias-convidado', rota: '#app/controle', perfil: 'convidado' },
    { nome: 'ocorrencias-manutencao', rota: '#app/controle', passos: c('[data-controle-tab="manutencao"]') },
    { nome: 'ocorrencias-quebrado', rota: '#app/controle', passos: c('[data-controle-tab="quebrado"]') },
    { nome: 'ocorrencias-resolvidos', rota: '#app/controle', passos: c('[data-controle-tab="resolvidos"]') },
    { nome: 'ocorrencias-menu', rota: '#app/controle', passos: c('.registros-row') },
    { nome: 'ocorrencias-lote', rota: '#app/controle', passos: c('[data-controle-tab="manutencao"]', '#panel-controle .lote-checkbox') },
    { nome: 'ocorrencias-registrar', rota: '#app/controle', passos: c('#btn-novo-registro', '.novo-registro-opcao[data-tipo="quebrado"]') },
    { nome: 'cadastros-equipamentos', rota: '#app/cadastros' },
    { nome: 'cadastros-responsaveis', rota: '#app/cadastros/responsaveis' },
    { nome: 'cadastros-usuarios', rota: '#app/cadastros/usuarios' },
    { nome: 'cadastros-categorias', rota: '#app/cadastros/categorias' },
    { nome: 'cadastros-horarios', rota: '#app/cadastros/horarios' },
    { nome: 'cadastros-editar-equipamento', rota: '#app/cadastros', passos: c('[data-ajustar-total-id="2"]') },
    { nome: 'cadastros-editar-usuario', rota: '#app/cadastros/usuarios', passos: c('[data-editar-usuario-id="3"]') },
    { nome: 'exportar', rota: '#app/exportar' },
    { nome: 'exportar-equipamentos', rota: '#app/exportar', passos: c('.exportar-tipo-card[data-tipo="equipamentos"]') },
    { nome: 'configuracoes', rota: '#app/configuracoes' },
    { nome: 'configuracoes-convidado', rota: '#app/configuracoes', perfil: 'convidado' },
    { nome: 'ajuda', rota: '#app/sobre' },
    { nome: 'documentacao', rota: '#app/sobre', passos: async (p) => { await clicar(p, '#sobre-doc-grid button, #sobre-doc-grid a'); await assentar(p, 900); } },
    { nome: 'conta', rota: '#app/conta' },
    { nome: 'conta-senha', rota: '#app/conta', passos: async (p) => { await clicar(p, '#seguranca-toggle-senha'); await p.fill('#seguranca-senha-nova', 'Abc1'); await assentar(p); } },
    { nome: '404', rota: '#app/inicio', passos: async (p) => { await p.evaluate(() => { document.querySelectorAll('.panel').forEach((x) => x.classList.toggle('active', x.id === 'panel-404')); }); await assentar(p); } },
];

for (const tela of TELAS) {
    test(tela.nome, async ({ page, colorScheme }) => {
        await abrir(page, tela.perfil ?? 'admin', tela.rota);
        await tela.passos?.(page);
        await page.evaluate(() => {
            document.querySelectorAll('.toast-container > * > *').forEach((x) => x.remove());
            (document.activeElement as HTMLElement | null)?.blur();
        });
        await page.mouse.move(0, 0);
        expect(await page.evaluate(() => document.documentElement.dataset.theme ?? 'light')).toBe(colorScheme ?? 'light');
        await expect(page).toHaveScreenshot(`${tela.nome}.png`, { maxDiffPixels: 4, threshold: 0.02, animations: 'disabled', caret: 'hide' });
    });
}
