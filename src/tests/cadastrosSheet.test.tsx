// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Categoria, Equipamento, Responsavel, Usuario } from '../types/index.js';

const mocks = vi.hoisted(() => ({
    listarRegistros: vi.fn(),
    criarRegistro: vi.fn(),
    atualizarUsuario: vi.fn(),
    editarEquipamento: vi.fn(),
    renomearCategoria: vi.fn(),
    atualizarResponsavel: vi.fn(),
    redefinirSenhaUsuario: vi.fn(),
    gerarCartaoRfid: vi.fn(),
    revogarCartaoRfid: vi.fn(),
    reenviarConvite: vi.fn(),
    showToast: vi.fn(),
    confirmarExclusao: vi.fn()
}));

vi.mock('../features/cadastros/service.js', async (importOriginal) => ({
    ...await importOriginal<object>(),
    listarRegistros: mocks.listarRegistros,
    criarRegistro: mocks.criarRegistro,
    carregarOpcoesCampo: async () => [{ value: '1', label: 'Notebook' }],
    atualizarUsuario: mocks.atualizarUsuario,
    editarEquipamento: mocks.editarEquipamento,
    renomearCategoria: mocks.renomearCategoria,
    atualizarResponsavel: mocks.atualizarResponsavel,
    redefinirSenhaUsuario: mocks.redefinirSenhaUsuario,
    gerarCartaoRfid: mocks.gerarCartaoRfid,
    revogarCartaoRfid: mocks.revogarCartaoRfid,
    reenviarConvite: mocks.reenviarConvite
}));
vi.mock('../core/ui/index.js', async (importOriginal) => ({
    ...await importOriginal<object>(), showToast: mocks.showToast, confirmarExclusao: mocks.confirmarExclusao
}));
vi.mock('../core/auth/guestGate.js', () => ({ bloquearSeNaoAdmin: () => false, bloquearSeConvidado: () => false }));
vi.mock('../core/state/authStore.js', async (importOriginal) => ({
    ...await importOriginal<object>(),
    getUsuario: () => ({ id: 99, nome: 'Admin', login: 'admin@x.com', nivelAcesso: 'ADMINISTRADOR' })
}));
vi.mock('../core/state/equipamentoStore.js', () => ({
    getEquipamentos: () => [],
    carregarEquipamentos: async () => undefined,
    atualizarEquipamentoPorId: () => undefined
}));
vi.mock('../core/state/responsavelStore.js', () => ({ carregarResponsaveis: async () => undefined, getResponsaveis: () => [] }));

import { EVENTO_PAINEL_ATIVADO } from '../core/layout/appRoutes.js';
import { t } from '../core/state/i18nStore.js';
import { CadastrosPainel } from '../features/cadastros/CadastrosPainel.js';
import { manterCampoVisivel, sincronizarViewport } from '../features/cadastros/sheet.js';

const flush = async (): Promise<void> => {
    await act(async () => {
        for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0));
    });
};

const usuarios: Usuario[] = [
    { id: 1, nome: 'Ana Souza', login: 'ana.souza.com.um.login.bem.comprido@escola.exemplo.com', nivelAcesso: 'EDITOR', createdAt: '', possuiCartaoRfid: false },
    { id: 2, nome: 'Bruno Lima', login: 'bruno@escola.com', nivelAcesso: 'EDITOR', createdAt: '', possuiCartaoRfid: true }
];
const equipamentos = [
    { id: 7, categoriaId: 1, categoria: { id: 1, nome: 'Notebook' }, modelo: 'Dell', quantidadeTotal: 10, quantidadeDisponivel: 8, quantidadeQuebrada: 0, createdAt: '', updatedAt: '' }
] as unknown as Equipamento[];
const categorias: Categoria[] = [{ id: 3, nome: 'Notebook' }, { id: 4, nome: 'Projetor' }];
const responsaveis: Responsavel[] = [{ id: 5, nome: 'Carla', cargo: 'Professora', ativo: true }];

const DADOS: Record<string, unknown[]> = { usuarios, equipamentos, categorias, responsaveis };

function el<T extends HTMLElement = HTMLElement>(seletor: string): T {
    const encontrado = document.querySelector<T>(seletor);
    if (!encontrado) throw new Error(`missing ${seletor}`);
    return encontrado;
}
const achar = (seletor: string) => document.querySelector(seletor);
const digitar = (seletor: string, value: string) => fireEvent.change(el(seletor), { target: { value } });
const clicar = (seletor: string) => fireEvent.click(el(seletor));
const enviar = () => fireEvent.submit(el('#cadastro-edicao-form'));

async function abrir(tipo: string): Promise<void> {
    clicar(`.cadastro-aba[data-cadastro="${tipo}"]`);
    await flush();
}

const emDetalhe = (): boolean => !el('#cadastro-modal-detalhe').hidden;

beforeEach(() => {
    Object.values(mocks).forEach((m) => m.mockReset());
    mocks.listarRegistros.mockImplementation(async (tipo: string) => DADOS[tipo] ?? []);
    mocks.criarRegistro.mockResolvedValue(undefined);
    mocks.atualizarUsuario.mockResolvedValue({});
    mocks.editarEquipamento.mockResolvedValue(undefined);
    mocks.renomearCategoria.mockResolvedValue({});
    mocks.atualizarResponsavel.mockResolvedValue({});
    mocks.redefinirSenhaUsuario.mockResolvedValue(undefined);
    mocks.gerarCartaoRfid.mockResolvedValue({ token: 'x' });
    mocks.revogarCartaoRfid.mockResolvedValue(undefined);
    render(<CadastrosPainel />);
});
afterEach(cleanup);

describe('Cadastros sheet: edit replaces the list (no nested modal, no inner scroll)', () => {
    it('Usuários: Editar opens a detail view in the same sheet, Voltar restores search, scroll and focus', async () => {
        await abrir('usuarios');
        digitar('#cadastro-modal-busca', 'ana');
        expect(el('#cadastro-modal-list').querySelectorAll('.cadastro-usuario-row')).toHaveLength(1);

        const box = el('#modal-cadastro .modal-box');
        box.scrollTop = 120;
        clicar('[data-editar-usuario-id="1"]');

        expect(emDetalhe()).toBe(true);
        expect(el('#modal-cadastro .modal-body').hidden).toBe(true);
        expect(el('#modal-cadastro .modal-header').hidden).toBe(true);
        expect(el('#cadastro-detalhe-titulo').textContent).toBe(t('cadastros.editar_usuario'));
        expect(el('#cadastro-modal-detalhe [data-editar-usuario-form="1"]')).toBeTruthy();
        expect(el('#cadastro-modal-list').querySelector('form')).toBeNull();
        expect(document.activeElement?.id).toBe('edit-usuario-nome');
        expect(box.getAttribute('aria-labelledby')).toBe('cadastro-detalhe-titulo');
        expect(box.scrollTop).toBe(0);
        expect(document.querySelectorAll('.modal-overlay.active')).toHaveLength(1);

        clicar('#cadastro-modal-detalhe .cadastro-detalhe-voltar');
        expect(emDetalhe()).toBe(false);
        expect(el('#modal-cadastro .modal-body').hidden).toBe(false);
        expect(el<HTMLInputElement>('#cadastro-modal-busca').value).toBe('ana');
        expect(el('#cadastro-modal-list').querySelectorAll('.cadastro-usuario-row')).toHaveLength(1);
        expect(box.scrollTop).toBe(120);
        expect((document.activeElement as HTMLElement).dataset.editarUsuarioId).toBe('1');
    });

    it('Usuários: saving keeps inline validation, then returns to the list and refreshes it silently', async () => {
        await abrir('usuarios');
        clicar('[data-editar-usuario-id="1"]');
        digitar('#edit-usuario-nome', '  ');
        enviar();
        await flush();
        expect(emDetalhe()).toBe(true);
        expect(el('#edit-usuario-nome-erro').hidden).toBe(false);
        expect(el('#edit-usuario-nome').getAttribute('aria-invalid')).toBe('true');
        expect(mocks.atualizarUsuario).not.toHaveBeenCalled();

        digitar('#edit-usuario-nome', 'Ana Maria');
        expect(el('#edit-usuario-nome').hasAttribute('aria-invalid')).toBe(false);
        enviar();
        expect(el('#cadastro-modal-list').textContent).not.toContain(t('cadastros.carregando'));
        await flush();
        expect(mocks.atualizarUsuario).toHaveBeenCalledWith(1, { nome: 'Ana Maria' });
        expect(emDetalhe()).toBe(false);
        expect(mocks.listarRegistros).toHaveBeenCalledTimes(2);
    });

    it('Usuários: the pinned footer submit button belongs to the edit form', async () => {
        await abrir('usuarios');
        clicar('[data-editar-usuario-id="2"]');
        const salvar = el<HTMLButtonElement>('#cadastro-detalhe-footer [data-edicao-salvar]');
        expect(salvar.form?.id).toBe('cadastro-edicao-form');
        expect(achar('#cadastro-detalhe-footer [data-edicao-voltar]')).toBeNull();
        clicar('.cadastro-detalhe-header [data-edicao-voltar]');
        expect(emDetalhe()).toBe(false);
    });

    it('Usuários: Redefinir senha is hosted in the sheet and keeps nothing after leaving', async () => {
        await abrir('usuarios');
        clicar('[data-reset-senha-usuario-id="1"]');

        expect(emDetalhe()).toBe(true);
        expect(document.querySelectorAll('.modal-overlay.active')).toHaveLength(1);
        expect(el('#cadastro-modal-detalhe #reset-senha-form')).toBeTruthy();
        expect(el('#cadastro-detalhe-footer #reset-senha-salvar')).toBeTruthy();
        expect(el('#reset-senha-nome').textContent).toBe('Ana Souza');
        expect(document.activeElement?.id).toBe('reset-senha-nova');

        digitar('#reset-senha-nova', 'Temporaria#2026');
        clicar('#reset-senha-cancelar');
        expect(emDetalhe()).toBe(false);
        expect(achar('#reset-senha-form')).toBeNull();
        clicar('[data-reset-senha-usuario-id="1"]');
        expect(el<HTMLInputElement>('#reset-senha-nova').value).toBe('');
    });

    it('Usuários: an invalid new password is flagged on its field; a valid one is sent', async () => {
        await abrir('usuarios');
        clicar('[data-reset-senha-usuario-id="1"]');
        fireEvent.submit(el('#reset-senha-form'));
        expect(el('#reset-senha-nova').getAttribute('aria-invalid')).toBe('true');
        expect(mocks.redefinirSenhaUsuario).not.toHaveBeenCalled();

        digitar('#reset-senha-nova', 'Temporaria#2026');
        digitar('#reset-senha-confirmar', 'Temporaria#2026');
        fireEvent.submit(el('#reset-senha-form'));
        await flush();
        expect(mocks.redefinirSenhaUsuario).toHaveBeenCalledWith(1, 'Temporaria#2026');
        expect(emDetalhe()).toBe(false);
    });

    it('Usuários: Cartão RFID is hosted in the sheet too', async () => {
        await abrir('usuarios');
        clicar('[data-rfid-usuario-id="2"]');
        expect(emDetalhe()).toBe(true);
        expect(document.querySelectorAll('.modal-overlay.active')).toHaveLength(1);
        expect(el('#cadastro-modal-detalhe #btn-rfid-revogar')).toBeTruthy();
        expect(document.activeElement?.id).toBe('cadastro-detalhe-titulo');
        clicar('#cadastro-modal-detalhe .cadastro-detalhe-voltar');
        expect(achar('#btn-rfid-revogar')).toBeNull();
    });

    it('Cartão RFID: generating shows the recording state and the list gets the badge; revoking asks first', async () => {
        await abrir('usuarios');
        clicar('[data-rfid-usuario-id="1"]');
        expect(el('#rfid-estado-vazio').classList.contains('is-hidden')).toBe(false);
        clicar('#btn-rfid-gerar');
        await flush();
        expect(el('#rfid-estado-gravacao').classList.contains('is-hidden')).toBe(false);
        expect(el('#cadastro-modal-list').querySelectorAll('.cadastro-badge--info')).toHaveLength(2);

        clicar('.cadastro-detalhe-voltar');
        clicar('[data-rfid-usuario-id="2"]');
        mocks.confirmarExclusao.mockResolvedValueOnce(false);
        clicar('#btn-rfid-revogar');
        await flush();
        expect(mocks.revogarCartaoRfid).not.toHaveBeenCalled();
        mocks.confirmarExclusao.mockResolvedValueOnce(true);
        clicar('#btn-rfid-revogar');
        await flush();
        expect(mocks.revogarCartaoRfid).toHaveBeenCalledWith(2);
        expect(el('#rfid-estado-vazio').classList.contains('is-hidden')).toBe(false);
    });

    it('Equipamentos: Editar (total) opens its own view; unchanged value just goes back', async () => {
        await abrir('equipamentos');
        clicar('[data-ajustar-total-id="7"]');
        expect(emDetalhe()).toBe(true);
        expect(el('#cadastro-detalhe-titulo').textContent).toBe(t('cadastros.editar_equipamento'));
        expect(el('#cadastro-detalhe-subtitulo').textContent).toContain('Dell');
        digitar('#ajuste-total-valor', '1');
        enviar();
        await flush();
        expect(el('#ajuste-total-valor-erro').hidden).toBe(false);
        expect(el('#ajuste-total-valor-erro').textContent).toBe(t('validation.cadastros.total_abaixo_em_uso').replace('{emUso}', '2'));
        expect(document.activeElement?.id).toBe('ajuste-total-valor');
        expect(emDetalhe()).toBe(true);

        digitar('#ajuste-total-valor', '10');
        enviar();
        await flush();
        expect(mocks.editarEquipamento).not.toHaveBeenCalled();
        expect(emDetalhe()).toBe(false);
    });

    it('Categorias: rename errors stay inline in the detail view', async () => {
        await abrir('categorias');
        mocks.renomearCategoria.mockRejectedValueOnce(new Error('Já existe uma categoria com esse nome.'));
        clicar('[data-renomear-categoria-id="3"]');
        expect(el('#cadastro-detalhe-titulo').textContent).toBe(t('cadastros.editar_categoria'));
        digitar('#edit-categoria-nome', 'Projetor');
        enviar();
        await flush();
        expect(emDetalhe()).toBe(true);
        expect(el('#edit-categoria-nome-erro').hidden).toBe(false);
    });

    it('Responsáveis: Escape steps back to the list and the row action gets the focus back', async () => {
        await abrir('responsaveis');
        clicar('[data-editar-responsavel-id="5"]');
        expect(el('#cadastro-detalhe-titulo').textContent).toBe(t('cadastros.editar_responsavel'));
        fireEvent.keyDown(el('#edit-responsavel-nome'), { key: 'Escape' });
        expect(emDetalhe()).toBe(false);
        expect((document.activeElement as HTMLElement).dataset.editarResponsavelId).toBe('5');
    });

    it('switching tabs while editing resets to the list view', async () => {
        await abrir('responsaveis');
        clicar('[data-editar-responsavel-id="5"]');
        expect(emDetalhe()).toBe(true);
        await abrir('categorias');
        expect(emDetalhe()).toBe(false);
        expect(el('#cadastro-detalhe-body').innerHTML).toBe('');
    });

    it('F43/F20: tabs on the page; Usuários keep Editar visible and the rare actions in Mais opções', async () => {
        await abrir('usuarios');
        expect(el('.cadastro-aba[data-cadastro="usuarios"]').getAttribute('aria-selected')).toBe('true');
        expect(el('#modal-cadastro').getAttribute('aria-labelledby')).toBe('cadastros-tab-usuarios');
        const linha = el('#cadastro-modal-list .cadastro-usuario-row');
        expect(linha.querySelector('.cadastro-registro-acoes > [data-editar-usuario-id]')).not.toBeNull();
        expect(linha.querySelector('.registros-row-menu [data-reset-senha-usuario-id]')).not.toBeNull();
        expect(linha.querySelector('.registros-row-menu [data-rfid-usuario-id]')).not.toBeNull();
        const botaoMenu = linha.querySelector<HTMLElement>('.registros-row-menu-btn')!;
        fireEvent.click(botaoMenu);
        expect(botaoMenu.getAttribute('aria-expanded')).toBe('true');
        fireEvent.click(botaoMenu);
        expect(botaoMenu.getAttribute('aria-expanded')).toBe('false');
    });

    it('Mais opções: focus goes into the menu, arrows move, Escape returns to the button, outside click closes', async () => {
        await abrir('usuarios');
        const botao = el('[data-menu-usuario-id="1"]');
        fireEvent.click(botao);
        expect((document.activeElement as HTMLElement).dataset.resetSenhaUsuarioId).toBe('1');
        fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
        expect((document.activeElement as HTMLElement).dataset.rfidUsuarioId).toBe('1');
        fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
        expect((document.activeElement as HTMLElement).dataset.resetSenhaUsuarioId).toBe('1');
        fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
        expect(botao.getAttribute('aria-expanded')).toBe('false');
        expect(document.activeElement).toBe(botao);

        fireEvent.click(botao);
        fireEvent.click(document.body);
        expect(botao.getAttribute('aria-expanded')).toBe('false');
    });

    it('list rows do not embed edit forms and the list has no inner scroll class', async () => {
        await abrir('usuarios');
        expect(el('#cadastro-modal-list').querySelector('form, input')).toBeNull();
        expect(el('#modal-cadastro .modal-box').classList.contains('cadastro-sheet')).toBe(true);
    });

    it('deactivating asks first, then sends and refreshes the list', async () => {
        await abrir('usuarios');
        mocks.confirmarExclusao.mockResolvedValueOnce(true);
        clicar('[data-desativar-usuario-id="2"]');
        await flush();
        expect(mocks.atualizarUsuario).toHaveBeenCalledWith(2, { ativo: false });
        expect(mocks.listarRegistros).toHaveBeenCalledTimes(2);
    });
});

describe('Cadastros: the list opens first, "Novo" opens the create form in its own view', () => {
    it('list view shows only the list and the Novo action; the create fields are not on it', async () => {
        await abrir('equipamentos');
        expect(emDetalhe()).toBe(false);
        expect(el('#cadastro-modal-novo-texto').textContent).toBe(t('cadastros.novo_equipamento'));
        expect(achar('#cadastro-modal-fields')).toBeNull();
        expect(achar('#cadastro-modal-salvar')).toBeNull();
        expect(achar('#cadastro-modal-cancelar')).toBeNull();
    });

    it('Novo shows the fields with Cancelar and Salvar; Cancelar steps back to the list', async () => {
        await abrir('equipamentos');
        clicar('#cadastro-modal-novo');
        expect(emDetalhe()).toBe(true);
        expect(el('#cadastro-detalhe-titulo').textContent).toBe(t('cadastros.novo_equipamento'));
        expect(el('#cadastro-detalhe-body #cadastro-modal-fields')).toBeTruthy();
        expect(el('#cadastro-detalhe-footer #cadastro-modal-salvar')).toBeTruthy();
        expect(document.activeElement?.id).toBe('cad-categoria');

        digitar('#cad-modelo', 'Rascunho');
        clicar('#cadastro-modal-cancelar');
        expect(emDetalhe()).toBe(false);
        expect(document.activeElement?.id).toBe('cadastro-modal-novo');
        expect(achar('#cadastro-modal-fields')).toBeNull();
        clicar('#cadastro-modal-novo');
        expect(el<HTMLInputElement>('#cad-modelo').value).toBe('');
    });

    it('a successful save returns to the refreshed list; validation errors keep the form open', async () => {
        await abrir('categorias');
        clicar('#cadastro-modal-novo');
        clicar('#cadastro-modal-salvar');
        await flush();
        expect(mocks.criarRegistro).not.toHaveBeenCalled();
        expect(emDetalhe()).toBe(true);

        digitar('#cad-nome-categoria', 'Tablet');
        fireEvent.keyDown(el('#cad-nome-categoria'), { key: 'Enter' });
        await flush();
        expect(mocks.criarRegistro).toHaveBeenCalledWith('categorias', { 'cad-nome-categoria': 'Tablet' });
        expect(emDetalhe()).toBe(false);
        expect(mocks.listarRegistros).toHaveBeenCalledTimes(2);
    });

    it('Usuários: no password means an invitation; a weak one is still refused', async () => {
        mocks.criarRegistro.mockResolvedValue({ id: 3, login: 'caio@escola.com', convitePendente: true, conviteEnviado: false });
        await abrir('usuarios');
        clicar('#cadastro-modal-novo');
        digitar('#cad-nome-usuario', 'Caio');
        digitar('#cad-login-usuario', 'caio@escola.com');
        digitar('#cad-senha-usuario', 'fraca');
        fireEvent.change(el('#cad-nivel-acesso'), { target: { value: 'EDITOR' } });
        clicar('#cadastro-modal-salvar');
        await flush();
        expect(mocks.criarRegistro).not.toHaveBeenCalled();
        digitar('#cad-senha-usuario', '');
        clicar('#cadastro-modal-salvar');
        await flush();
        expect(mocks.criarRegistro).toHaveBeenCalled();
        expect(mocks.showToast).toHaveBeenLastCalledWith(expect.stringContaining('caio@escola.com'), 'warning');
    });

    it('Usuários: a pending invitation has its badge and can be sent again', async () => {
        mocks.listarRegistros.mockResolvedValue([{ ...usuarios[0], convitePendente: true }, usuarios[1]]);
        mocks.reenviarConvite.mockResolvedValue({ conviteEnviado: true });
        await abrir('usuarios');
        expect(document.querySelectorAll('[data-convite-usuario-id]')).toHaveLength(1);
        expect(el('#cadastro-modal-list').textContent).toContain(t('cadastros.convite_pendente'));
        clicar('[data-convite-usuario-id="1"]');
        await flush();
        expect(mocks.reenviarConvite).toHaveBeenCalledWith(1);
        expect(mocks.showToast).toHaveBeenLastCalledWith(expect.any(String), 'success');
    });

    it('Responsáveis: deactivating someone whose account still signs in warns about it', async () => {
        mocks.confirmarExclusao.mockResolvedValue(true);
        mocks.atualizarResponsavel.mockResolvedValue({ usuario: { id: 8, nome: 'Carla', ativo: true } });
        await abrir('responsaveis');
        clicar('[data-desativar-responsavel-id="5"]');
        await flush();
        expect(mocks.showToast).toHaveBeenLastCalledWith(t('feedback.responsavel_conta_ativa').replace('{nome}', 'Carla'), 'warning');
    });

    it('opening the screen loads the active tab once, later visits refresh it silently', async () => {
        const abrirPainel = () => act(() => {
            document.dispatchEvent(new CustomEvent(EVENTO_PAINEL_ATIVADO, { detail: { painelId: 'panel-cadastros', slug: 'cadastros' } }));
        });
        abrirPainel();
        await flush();
        abrirPainel();
        await waitFor(() => expect(mocks.listarRegistros).toHaveBeenCalledTimes(2));
        expect(mocks.listarRegistros).toHaveBeenLastCalledWith('equipamentos');
    });
});

describe('sheet helpers', () => {
    it('sincronizarViewport exposes the visual viewport to CSS', () => {
        vi.stubGlobal('visualViewport', { height: 500.4, offsetTop: 12 });
        const div = document.createElement('div');
        sincronizarViewport(div);
        expect(div.style.getPropertyValue('--cadastro-vv-h')).toBe('500px');
        expect(div.style.getPropertyValue('--cadastro-vv-top')).toBe('12px');
        vi.unstubAllGlobals();
    });

    it('manterCampoVisivel centers the focused field after the keyboard opens', () => {
        vi.useFakeTimers();
        const input = document.createElement('input');
        document.body.appendChild(input);
        input.focus();
        const spy = vi.fn();
        input.scrollIntoView = spy;
        manterCampoVisivel(input, 300);
        expect(spy).not.toHaveBeenCalled();
        vi.advanceTimersByTime(300);
        expect(spy).toHaveBeenCalledWith({ block: 'center', inline: 'nearest' });
        vi.useRealTimers();
        input.remove();
    });
});
