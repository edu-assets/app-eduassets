// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OcorrenciaUI } from '../types/index.js';

const m = vi.hoisted(() => ({
    adicionar: vi.fn(), editar: vi.fn().mockResolvedValue([]), remover: vi.fn(), resolver: vi.fn(), resolverVarios: vi.fn(),
    confirmarAcao: vi.fn(), confirmarExclusao: vi.fn(), showToast: vi.fn(), lista: [] as unknown[], admin: false, professor: false
}));

vi.mock('../features/controle/service.js', async (original) => ({
    ...await original<object>(),
    adicionarRegistro: m.adicionar, editarRegistro: m.editar, removerRegistro: m.remover, resolverRegistro: m.resolver
}));
vi.mock('../core/state/ocorrenciasStore.js', () => ({
    subscribe: () => () => undefined,
    getOcorrencias: () => m.lista,
    getOcorrenciasPorTipo: (tipo: string) => (m.lista as { tipo: string }[]).filter((o) => o.tipo === tipo),
    resolveOcorrencias: m.resolverVarios
}));
vi.mock('../core/state/equipamentoStore.js', () => ({
    getEquipamentos: () => [{ id: 1, modelo: 'Dell', categoria: { nome: 'Notebook' } }, { id: 2, modelo: 'T2072D', categoria: { nome: 'Tablet' } }]
}));
vi.mock('../core/auth/permissions.js', () => ({ isAdmin: () => m.admin, isProfessor: () => m.professor }));
vi.mock('../core/auth/guestGate.js', () => ({ bloquearSeConvidado: () => false, bloquearSeNaoAdmin: () => false }));
vi.mock('../core/ui/index.js', () => ({ showToast: m.showToast, confirmarAcao: m.confirmarAcao, confirmarExclusao: m.confirmarExclusao }));

import { definirIdioma } from '../core/state/i18nStore.js';
import { ControlePainel } from '../features/controle/ControlePainel.js';

const oc = (id: number, tipo: string, extra: Partial<OcorrenciaUI> = {}): OcorrenciaUI => ({
    id, equipamentoId: 1, tipo, status: tipo === 'resolvidos' ? 'resolvidos' : 'aberto', categoria: 'Notebook', modelo: 'Dell',
    numero: `NB-${id}`, problema: 'tela', descricao: `desc ${id}`, registradoEm: '2026-01-01T10:00:00Z', resolvidoEm: '', medidas: '', desfecho: null, devolvidoPorPessoa: '', ...extra
});

const el = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const linha = (id: number) => el(`.registros-row[data-id="${id}"]`);
const tecla = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
const mudar = (id: string, value: string) => fireEvent.change(el(`#${id}`), { target: { value } });
const valor = (id: string) => el<HTMLInputElement>(`#${id}`).value;
const aberto = (id: string) => el(`#${id}`).classList.contains('active');
const escolher = (id: number, acao: string) => fireEvent.click(linha(id).querySelector(`[data-acao="${acao}"]`)!);

function abrirPainel(): void {
    // Another screen's tabs share the classes and come first in the page.
    const fora = document.body.appendChild(document.createElement('div'));
    fora.innerHTML = '<div role="tablist"><button role="tab" class="controle-tab-link active" id="dev-a">A</button><button role="tab" class="controle-tab-link" id="dev-b">B</button></div>';
    render(<ControlePainel />);
}

function novo(tipo = 'quebrado'): void {
    fireEvent.click(el('#btn-novo-registro'));
    fireEvent.click(el(`.novo-registro-opcao[data-tipo="${tipo}"]`));
}

function preencher(): void {
    mudar('controle-modal-modelo', '1');
    mudar('controle-modal-numero', 'NB-9');
    mudar('controle-modal-problema', 'tela');
}

describe('painel de ocorrências', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        m.professor = false;
        definirIdioma('pt');
        m.lista = [oc(1, 'observacao'), oc(2, 'manutencao'), oc(3, 'quebrado'), oc(4, 'resolvidos', { medidas: 'trocado' })];
    });
    afterEach(() => { cleanup(); document.body.innerHTML = ''; });

    it('lists each tab with its counter and the count of the open one', () => {
        abrirPainel();
        expect(el('#contagem-manutencao').textContent).toBe('1');
        expect(el('#tab-resolvidos [data-col="medidas"]').textContent).toBe('trocado');
        expect(el('#controle-paginacao-texto').textContent).toContain('1');
    });

    it('teachers edit but never resolve nor put a unit back on the shelf', () => {
        m.professor = true;
        abrirPainel();
        expect(document.querySelector('[data-acao="resolver"], .lote-checkbox')).toBeNull();
        const tipos = () => Array.from(el<HTMLSelectElement>('#controle-modal-tipo').options, (o) => o.value);
        escolher(3, 'editar');
        expect(tipos()).toEqual(['manutencao', 'quebrado']);
        escolher(1, 'editar');
        expect(tipos()).toEqual(['observacao', 'manutencao', 'quebrado']);
    });

    it('search filters the lists and leaves the empty state', () => {
        abrirPainel();
        mudar('controle-busca', 'desc 2');
        expect(el('#contagem-observacao').textContent).toBe('0');
        expect(el('#tab-observacao .controle-empty-state')).not.toBeNull();
        expect(el('#controle-paginacao-texto').textContent).toBe('');
    });

    it('the menu of a resolved record has no edit or resolve action', () => {
        abrirPainel();
        expect(linha(4).querySelector('[data-acao="editar"]')).toBeNull();
        expect(linha(4).querySelector('[data-acao="resolver"]')).toBeNull();
        expect(linha(2).querySelector('[data-acao="editar"]')).not.toBeNull();
    });

    it('authorship: who registered, or who resolved, with every line in the tooltip; none for the guest', () => {
        m.lista = [oc(1, 'quebrado', { criadoPor: { id: 1, nome: 'A' }, resolvidoPor: null }), oc(2, 'resolvidos', { criadoPor: null, resolvidoPor: { id: 2, nome: 'R' } }), oc(3, 'quebrado')];
        abrirPainel();
        expect(linha(1).querySelector('.autoria-bloco')!.getAttribute('title')).toBe('Criada por A');
        expect(linha(2).querySelector('.autoria-bloco')!.getAttribute('title')).toBe('Resolvida por R');
        expect(linha(2).querySelector('.registros-autor')!.textContent).toBe('R');
        expect(linha(3).querySelector('.autoria-bloco')).toBeNull();
    });

    it('double click on save sends a single request', async () => {
        let liberar: () => void = () => {};
        m.adicionar.mockReturnValue(new Promise<void>((r) => { liberar = r; }));
        abrirPainel();
        novo();
        preencher();

        fireEvent.click(el('#controle-modal-salvar'));
        fireEvent.click(el('#controle-modal-salvar'));
        expect(m.adicionar).toHaveBeenCalledTimes(1);
        expect(m.adicionar).toHaveBeenCalledWith('quebrado', { categoria: 'Notebook', modelo: 'Dell', equipamentoId: '1', numero: 'NB-9', problema: 'tela', descricao: '—' });
        expect(el<HTMLButtonElement>('#controle-modal-salvar').disabled).toBe(true);

        await act(async () => liberar());
        expect(el<HTMLButtonElement>('#controle-modal-salvar').disabled).toBe(false);
        expect(aberto('modal-controle-novo')).toBe(false);
    });

    it('shows inline errors, focuses the first invalid field and clears on input', () => {
        abrirPainel();
        novo();
        fireEvent.click(el('#controle-modal-salvar'));

        expect(m.adicionar).not.toHaveBeenCalled();
        const num = el('#controle-modal-numero');
        expect(num.getAttribute('aria-invalid')).toBe('true');
        expect(document.getElementById(num.getAttribute('aria-describedby')!)?.textContent).toBeTruthy();
        expect(document.activeElement).toBe(el('#controle-modal-categoria'));

        mudar('controle-modal-numero', 'x');
        expect(num.hasAttribute('aria-invalid')).toBe(false);
        expect(document.getElementById('controle-modal-numero-field-error')).toBeNull();

        // Reopening starts clean.
        fireEvent.click(el('#controle-modal-cancelar'));
        novo();
        expect(el('#modal-controle-novo .field-error')).toBeNull();
        expect(valor('controle-modal-numero')).toBe('');
    });

    it('a failed save keeps the dialog open', async () => {
        m.adicionar.mockRejectedValue(new Error('x y'));
        abrirPainel();
        novo();
        preencher();
        fireEvent.click(el('#controle-modal-salvar'));
        await waitFor(() => expect(m.showToast).toHaveBeenCalledWith('x y', 'error'));
        expect(aberto('modal-controle-novo')).toBe(true);
    });

    it('warns about the schedules the new record left without units', async () => {
        m.adicionar.mockResolvedValue([{ id: 1, solicitanteNome: 'Beto', dataAgendada: '2026-01-02T12:00:00Z', dataPrevistaDevolucao: null }]);
        abrirPainel();
        novo();
        preencher();
        fireEvent.click(el('#controle-modal-salvar'));
        await waitFor(() => expect(m.confirmarAcao).toHaveBeenCalled());
    });

    it('the model sets the category and the known numbers; another category drops the model', () => {
        abrirPainel();
        novo();
        mudar('controle-modal-modelo', '1');
        expect(valor('controle-modal-categoria')).toBe('Notebook');
        expect(Array.from(document.querySelectorAll<HTMLOptionElement>('#controle-numeros-sugeridos option'), (o) => o.value)).toEqual(['NB-1', 'NB-2', 'NB-3', 'NB-4']);
        mudar('controle-modal-categoria', 'Tablet');
        expect(valor('controle-modal-modelo')).toBe('');
        expect(el('#controle-numeros-sugeridos').children).toHaveLength(0);
    });

    it('editing can move the record to another type; the equipment stays', async () => {
        abrirPainel();
        escolher(2, 'editar');
        expect(el<HTMLSelectElement>('#controle-modal-modelo').disabled).toBe(true);
        mudar('controle-modal-tipo', 'quebrado');
        await act(async () => { fireEvent.click(el('#controle-modal-salvar')); });
        expect(m.editar).toHaveBeenCalledWith(2, 'quebrado', expect.objectContaining({ numero: 'NB-2' }));
    });

    it('only an administrator can write a unit off', async () => {
        abrirPainel();
        escolher(3, 'resolver');
        expect(el('[data-desfecho="BAIXA"]')).toBeNull();
        fireEvent.click(el('#controle-resolver-cancelar'));
        m.admin = true;
        escolher(3, 'resolver');
        fireEvent.click(el('[data-desfecho="BAIXA"]'));
        mudar('controle-resolver-medidas', 'sem conserto');
        await act(async () => { fireEvent.click(el('#controle-resolver-confirmar')); });
        expect(m.resolver).toHaveBeenCalledWith(3, 'sem conserto', 'BAIXA');
        expect(m.showToast).toHaveBeenLastCalledWith('Baixa registrada. A unidade saiu do estoque.', 'success');
    });

    it('editing from the row menu fills the form, marks the row and saves over the record', async () => {
        abrirPainel();
        escolher(2, 'editar');
        expect(linha(2).classList.contains('selected')).toBe(true);
        expect(valor('controle-modal-numero')).toBe('NB-2');
        expect(valor('controle-modal-descricao')).toBe('desc 2');
        await act(async () => { fireEvent.click(el('#controle-modal-salvar')); });
        expect(m.editar).toHaveBeenCalledWith(2, 'manutencao', expect.objectContaining({ numero: 'NB-2', problema: 'tela' }));
        fireEvent.click(el('#controle-tab-btn-manutencao'));
        expect(linha(2).classList.contains('selected')).toBe(false);
    });

    it('resolving requires the measures and then sends them', async () => {
        abrirPainel();
        escolher(3, 'resolver');
        expect(el('#controle-resolver-categoria-modelo').textContent).toBe('Notebook — Dell');
        expect(el('#controle-resolver-numero-problema').textContent).toBe('Nº NB-3');

        fireEvent.click(el('#controle-resolver-confirmar'));
        expect(m.resolver).not.toHaveBeenCalled();
        expect(el('#controle-resolver-medidas').getAttribute('aria-invalid')).toBe('true');

        mudar('controle-resolver-medidas', '  trocada  ');
        await act(async () => { fireEvent.click(el('#controle-resolver-confirmar')); });
        expect(m.resolver).toHaveBeenCalledWith(3, 'trocada', 'CONSERTADO');
        expect(aberto('modal-controle-resolver')).toBe(false);
    });

    it('deletes only after the confirmation', async () => {
        m.confirmarExclusao.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
        abrirPainel();
        await act(async () => { escolher(1, 'excluir'); });
        expect(m.remover).not.toHaveBeenCalled();
        await act(async () => { escolher(1, 'excluir'); });
        expect(m.remover).toHaveBeenCalledWith(1);
    });

    it('bulk resolve sends the picked records and clears the selection', async () => {
        m.confirmarAcao.mockResolvedValue({ medidas: 'ok' });
        m.resolverVarios.mockResolvedValue({ resolvidas: [2, 3], falhas: [] });
        abrirPainel();
        fireEvent.click(linha(2).querySelector('.lote-checkbox')!);
        fireEvent.click(linha(3).querySelector('.lote-checkbox')!);
        expect(linha(2).classList.contains('is-selecionado')).toBe(true);
        await act(async () => { fireEvent.click(el('.lote-acao')); });
        expect(m.resolverVarios).toHaveBeenCalledWith([2, 3], 'ok');
        expect(el('.lote-barra').hidden).toBe(true);
    });

    it('a picked row that leaves the list does not come back picked', () => {
        abrirPainel();
        fireEvent.click(linha(2).querySelector('.lote-checkbox')!);
        mudar('controle-busca', 'desc 3');
        mudar('controle-busca', '');
        expect(linha(2).querySelector<HTMLInputElement>('.lote-checkbox')!.checked).toBe(false);
        expect(el('.lote-barra').hidden).toBe(true);
    });

    it('the Returns tabs (same class, earlier in the page) do not touch the Controle tabs', () => {
        abrirPainel();
        fireEvent.click(el('#dev-b'));
        expect(el('.controle-tab-link[data-controle-tab="observacao"]').classList.contains('active')).toBe(true);
        expect(el('.controle-tab-content.active').id).toBe('tab-observacao');
        expect(el('#dev-a').getAttribute('aria-selected')).toBeNull();
    });

    it('tabs: arrows, Home and End move focus and selection (roving tabindex)', () => {
        abrirPainel();
        const tabs = Array.from(document.querySelectorAll<HTMLElement>('.controle-tab-link[data-controle-tab]'));
        tabs[0].focus();

        tecla('ArrowRight');
        expect(document.activeElement).toBe(tabs[1]);
        expect(tabs[1].getAttribute('aria-selected')).toBe('true');
        expect(tabs[1].tabIndex).toBe(0);
        expect(tabs[0].tabIndex).toBe(-1);

        tecla('End');
        expect(document.activeElement).toBe(tabs[3]);
        tecla('ArrowRight');
        expect(document.activeElement).toBe(tabs[0]);
        tecla('ArrowLeft');
        expect(document.activeElement).toBe(tabs[3]);
        tecla('Home');
        expect(document.activeElement).toBe(tabs[0]);
    });

    it('Novo menu: opens with aria-expanded and Esc closes it returning focus to the trigger', () => {
        abrirPainel();
        const botao = el('#btn-novo-registro');

        fireEvent.click(botao);
        expect(aberto('novo-registro-menu')).toBe(true);
        expect(botao.getAttribute('aria-expanded')).toBe('true');
        expect(document.activeElement).toBe(el('#novo-registro-menu [role="menuitem"]'));

        tecla('Escape');
        expect(aberto('novo-registro-menu')).toBe(false);
        expect(botao.getAttribute('aria-expanded')).toBe('false');
        expect(document.activeElement).toBe(botao);
    });

    it('Novo menu marks and focuses the type of the last record', () => {
        abrirPainel();
        novo('manutencao');
        fireEvent.click(el('#controle-modal-cancelar'));
        fireEvent.click(el('#btn-novo-registro'));
        const opcao = el('.novo-registro-opcao[data-tipo="manutencao"]');
        expect(opcao.classList.contains('is-sugerida')).toBe(true);
        expect(document.activeElement).toBe(opcao);
    });

    it('row menu: a click on the row opens it, arrows move, Tab and a click outside close it', () => {
        abrirPainel();
        const botao = linha(2).querySelector('.registros-row-menu-btn')!;
        const itens = linha(2).querySelectorAll<HTMLElement>('[role="menuitem"]');

        fireEvent.click(linha(2));
        expect(botao.getAttribute('aria-expanded')).toBe('true');
        expect(document.activeElement).toBe(itens[0]);
        tecla('ArrowUp');
        expect(document.activeElement).toBe(itens[itens.length - 1]);
        tecla('Tab');
        expect(botao.getAttribute('aria-expanded')).toBe('false');

        fireEvent.click(botao);
        fireEvent.click(document.body);
        expect(botao.getAttribute('aria-expanded')).toBe('false');
    });

});
