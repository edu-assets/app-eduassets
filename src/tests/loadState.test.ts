// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Carga de empréstimos = abertos (completo) + primeira página do histórico; `listarEmprestimos` simula os abertos.
const listarEmprestimos = vi.fn();
vi.mock('../core/api/emprestimos.js', () => ({
    listarEmprestimosAtivos: (...args: unknown[]) => listarEmprestimos(...args),
    listarPaginaEmprestimos: vi.fn(async () => ({ items: [], nextCursor: null, limit: 50 })),
    normalizarFiltros: (f: object) => f,
    LIMITE_PAGINA_PADRAO: 50,
    LIMITE_PAGINA_MAXIMO: 100,
    MAX_PAGINAS: 200,
    criarEmprestimo: vi.fn(),
    atualizarItensEmprestimo: vi.fn(),
    devolverEmprestimo: vi.fn()
}));
vi.mock('../core/api/equipamentos.js', () => ({ listarEquipamentos: vi.fn(async () => []), atualizarEquipamento: vi.fn() }));
vi.mock('../core/state/authStore.js', () => ({ isAutenticado: () => true }));
vi.mock('../core/state/i18nStore.js', () => ({ t: (key: string) => key, subscribe: vi.fn() }));

import { carregarEmprestimos, limparEmprestimos } from '../core/state/loanStore.js';
import { getLoadStatus, subscribeLoadStatus, tentarNovamente } from '../core/state/loadStatus.js';

describe('estado da carga inicial dos stores', () => {
    beforeEach(() => {
        listarEmprestimos.mockReset();
        limparEmprestimos();
    });

    it('carregando na primeira carga e pronto depois; refresh em segundo plano não volta a carregando', async () => {
        listarEmprestimos.mockResolvedValue([]);
        const eventos: string[] = [];
        const cancelar = subscribeLoadStatus((chave, s) => { if (chave === 'emprestimos') eventos.push(s.status); });

        const primeira = carregarEmprestimos();
        expect(getLoadStatus('emprestimos').status).toBe('carregando');
        await primeira;
        expect(getLoadStatus('emprestimos').status).toBe('pronto');

        eventos.length = 0;
        await carregarEmprestimos({ passivo: true });
        expect(eventos).toEqual([]);
        expect(getLoadStatus('emprestimos').status).toBe('pronto');
        cancelar();
    });

    it('falha em segundo plano mantém pronto; falha inicial vira erro e a nova tentativa recarrega', async () => {
        listarEmprestimos.mockRejectedValueOnce(new Error('x'));
        await expect(carregarEmprestimos()).rejects.toThrow();
        expect(getLoadStatus('emprestimos').status).toBe('erro');

        listarEmprestimos.mockResolvedValue([]);
        const promessa = tentarNovamente('emprestimos');
        expect(getLoadStatus('emprestimos').status).toBe('carregando');
        await promessa;
        expect(listarEmprestimos).toHaveBeenCalledTimes(2);
        expect(getLoadStatus('emprestimos').status).toBe('pronto');

        listarEmprestimos.mockRejectedValueOnce(new Error('y'));
        await expect(carregarEmprestimos({ passivo: true })).rejects.toThrow();
        expect(getLoadStatus('emprestimos').status).toBe('pronto');
    });
});
