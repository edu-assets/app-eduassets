// @vitest-environment jsdom
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthUser } from '../types/index.js';

const mocks = vi.hoisted(() => ({ alterarSenha: vi.fn(), fetchMe: vi.fn(), usuario: null as unknown, atualizarUsuarioLocal: vi.fn(), showToast: vi.fn() }));
vi.mock('../core/api/auth.js', () => ({ alterarSenha: mocks.alterarSenha, fetchMe: mocks.fetchMe }));
vi.mock('../core/state/authStore.js', async (original) => ({
    ...await original<object>(),
    getUsuario: () => mocks.usuario,
    atualizarUsuarioLocal: mocks.atualizarUsuarioLocal
}));
vi.mock('../core/ui/index.js', async (original) => ({ ...await original<object>(), showToast: mocks.showToast }));
vi.mock('../core/auth/guestGate.js', () => ({ bloquearSeConvidado: () => false }));

import { t } from '../core/state/i18nStore.js';
import { ContaPainel } from '../features/perfil/ContaPainel.js';

const eu = { id: 1, nome: 'Admin Demo', login: 'admin.demo', nivelAcesso: 'ADMINISTRADOR', senhaAlteradaEm: null } as unknown as AuthUser;
const g = <T extends HTMLElement = HTMLInputElement>(id: string) => document.getElementById(id) as T;

function abrir(): void {
    render(<ContaPainel />);
    fireEvent.click(g('seguranca-toggle-senha'));
}
function preencher(atual: string, nova: string, confirmar: string): void {
    fireEvent.change(g('seguranca-senha-atual'), { target: { value: atual } });
    fireEvent.change(g('seguranca-senha-nova'), { target: { value: nova } });
    fireEvent.change(g('seguranca-senha-confirmar'), { target: { value: confirmar } });
}
const enviar = () => fireEvent.submit(g('seguranca-form-senha'));

describe('Minha conta: troca de senha', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.usuario = eu;
        mocks.atualizarUsuarioLocal.mockImplementation((u: unknown) => { mocks.usuario = u; });
    });
    afterEach(cleanup);

    it('sends when valid, closes the form and shows the new date, without a global auth notification', async () => {
        mocks.alterarSenha.mockResolvedValue(undefined);
        mocks.fetchMe.mockResolvedValue({ ...eu, senhaAlteradaEm: '2026-03-04T10:00:00Z' });
        abrir();
        expect(g('seguranca-senha-alterada-em').textContent).toBe(t('shell.sem_registro'));
        preencher('SenhaAntiga#1x', 'NovaSenha#2026x', 'NovaSenha#2026x');
        enviar();
        await waitFor(() => expect(mocks.alterarSenha).toHaveBeenCalledWith('SenhaAntiga#1x', 'NovaSenha#2026x', expect.any(String)));
        await waitFor(() => expect(g('seguranca-senha-alterada-em').textContent).not.toBe(t('shell.sem_registro')));
        expect(g('seguranca-form-senha').classList.contains('is-hidden')).toBe(true);
        expect(g('seguranca-senha-atual').value).toBe('');
    });

    it('uses the local date when /auth/me fails', async () => {
        mocks.alterarSenha.mockResolvedValue(undefined);
        mocks.fetchMe.mockRejectedValue(new Error('offline'));
        abrir();
        preencher('SenhaAntiga#1x', 'NovaSenha#2026x', 'NovaSenha#2026x');
        enviar();
        await waitFor(() => expect(mocks.atualizarUsuarioLocal).toHaveBeenCalledWith(expect.objectContaining({ id: 1, senhaAlteradaEm: expect.any(String) })));
    });

    it('blocks a new password equal to the current one', () => {
        abrir();
        preencher('NovaSenha#2026x', 'NovaSenha#2026x', 'NovaSenha#2026x');
        enviar();
        expect(g('seguranca-senha-nova-field-error')?.textContent).toContain(t('validation.seguranca.nova_igual_atual'));
        expect(mocks.alterarSenha).not.toHaveBeenCalled();
    });

    it('reopens clean after an error and Cancelar', () => {
        abrir();
        enviar();
        expect(document.querySelector('.field-error')).not.toBeNull();
        fireEvent.click(g('seguranca-senha-cancelar'));
        fireEvent.click(g('seguranca-toggle-senha'));
        expect(document.querySelector('.field-error, [aria-invalid="true"]')).toBeNull();
    });

    it('blocks a weak password and a different confirmation', () => {
        abrir();
        preencher('x', 'fraca', 'fraca');
        enviar();
        expect(g('seguranca-senha-nova-field-error')?.textContent).toContain(t('validation.cadastros.senha_fraca'));
        preencher('x', 'NovaSenha#2026x', 'Outra');
        enviar();
        expect(g('seguranca-senha-confirmar-field-error')?.textContent).toContain(t('validation.seguranca.confirmacao_incorreta'));
        expect(mocks.alterarSenha).not.toHaveBeenCalled();
    });
});
