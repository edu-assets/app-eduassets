// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ login: vi.fn(), fetchMe: vi.fn(), logoutSession: vi.fn(async () => undefined) }));
vi.mock('../core/api/auth.js', () => api);

import { entrar, sair } from '../core/state/authStore.js';
import { initOutrasAbas } from '../core/auth/outrasAbas.js';

const canais: CanalFalso[] = [];
class CanalFalso {
    onmessage: ((e: { data: unknown }) => void) | null = null;
    enviadas: unknown[] = [];
    constructor() { canais.push(this); }
    postMessage(data: unknown): void { this.enviadas.push(data); }
}
beforeEach(() => { vi.stubGlobal('BroadcastChannel', CanalFalso); });
afterEach(() => { vi.unstubAllGlobals(); });

it('avisa as outras abas e recarrega só quando a sessão delas é de outra pessoa', async () => {
    const recarregar = vi.fn();
    initOutrasAbas(recarregar);
    const canal = canais[0]!;

    api.login.mockResolvedValue({ user: { id: 7, nome: 'Ana', nivelAcesso: 'EDITOR' } });
    await entrar('ana@example.invalid', 'x');
    expect(canal.enviadas).toEqual([7]);

    canal.onmessage!({ data: 7 });
    expect(recarregar).not.toHaveBeenCalled();
    canal.onmessage!({ data: 8 });
    canal.onmessage!({ data: null });
    expect(recarregar).toHaveBeenCalledTimes(2);

    await sair();
    expect(canal.enviadas).toEqual([7, null]);
});
