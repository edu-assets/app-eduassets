import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ alterarSenha: vi.fn() }));

vi.mock('../core/api/auth.js', () => ({ alterarSenha: mocks.alterarSenha }));
vi.mock('../core/api/index.js', () => {
    class ApiError extends Error {
        status: number;
        payload: { erro?: string } | null;
        constructor(message: string, status: number, payload: { erro?: string } | null) {
            super(message);
            this.status = status;
            this.payload = payload;
        }
    }
    return { ApiError };
});
vi.mock('../core/state/i18nStore.js', () => ({ t: (chave: string) => chave, getIdioma: () => 'pt' }));

import { ApiError } from '../core/api/index.js';
import { SENHA_ATUAL_INCORRETA, trocarSenha } from '../features/perfil/senha.js';

const NOVA = 'Nova-senha-forte-2026';

describe('trocarSenha: wrong current password', () => {
    it('keeps the key, so the form can mark the current-password field', async () => {
        mocks.alterarSenha.mockRejectedValueOnce(new ApiError('Senha atual incorreta.', 422, { erro: SENHA_ATUAL_INCORRETA }));
        await expect(trocarSenha('errada', NOVA, NOVA)).rejects.toThrow(SENHA_ATUAL_INCORRETA);
    });

    it('passes any other API error on as its translated message', async () => {
        mocks.alterarSenha.mockRejectedValueOnce(new ApiError('Muitas tentativas.', 429, { erro: 'backend.geral.muitas_tentativas' }));
        await expect(trocarSenha('atual', NOVA, NOVA)).rejects.toThrow('Muitas tentativas.');
    });
});
