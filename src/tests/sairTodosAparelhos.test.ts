// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ logoutSession: vi.fn(), sair: vi.fn(), registrar: vi.fn(), confirmar: vi.fn(), toast: vi.fn(), rota: vi.fn() }));
vi.mock('../core/api/auth.js', () => ({ logoutSession: mocks.logoutSession }));
vi.mock('../core/state/authStore.js', () => ({ isAutenticado: () => true, sair: mocks.sair }));
vi.mock('../core/auth/sessionTimeout.js', () => ({ registrarLogoutExplicito: mocks.registrar }));
vi.mock('../core/auth/permissions.js', () => ({ recebeNotificacoes: () => false }));
vi.mock('../core/notifications/pushNotifications.js', () => ({ desativarDispositivoSilenciosamente: vi.fn() }));
vi.mock('../core/layout/entryRoute.js', () => ({ setEntryRoute: mocks.rota }));
vi.mock('../core/ui/index.js', () => ({ confirmarAcao: mocks.confirmar, showToast: mocks.toast }));

import { sairDeTodosOsAparelhos } from '../features/auth/sair.js';

describe('Sair de todos os aparelhos', () => {
    beforeEach(() => {
        Object.values(mocks).forEach((m) => m.mockReset());
        mocks.confirmar.mockResolvedValue(true);
        mocks.logoutSession.mockResolvedValue(undefined);
    });

    it('confirma, encerra tudo no servidor e sai aqui sem uma segunda chamada', async () => {
        await sairDeTodosOsAparelhos();
        expect(mocks.logoutSession).toHaveBeenCalledWith(true);
        expect(mocks.registrar).toHaveBeenCalled();
        expect(mocks.sair).toHaveBeenCalledWith(false);
        expect(mocks.rota).toHaveBeenCalledWith('login');
    });

    it('cancelar não faz nada', async () => {
        mocks.confirmar.mockResolvedValue(undefined);
        await sairDeTodosOsAparelhos();
        expect(mocks.logoutSession).not.toHaveBeenCalled();
    });

    it('se o servidor falhar, a sessão continua e o erro aparece', async () => {
        mocks.logoutSession.mockRejectedValue(new Error('x'));
        await sairDeTodosOsAparelhos();
        expect(mocks.sair).not.toHaveBeenCalled();
        expect(mocks.toast).toHaveBeenCalledWith(expect.any(String), 'error');
    });
});
