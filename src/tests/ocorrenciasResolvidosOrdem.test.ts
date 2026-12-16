import { describe, it, expect, vi } from 'vitest';

const ocorrencia = (id: number, createdAt: string, resolvidoEm: string | null) => ({
    id, equipamentoId: 1, tipo: 'QUEBRADO', status: resolvidoEm ? 'RESOLVIDO' : 'ABERTO', createdAt, resolvidoEm
});

vi.mock('../core/api/ocorrencias.js', () => ({
    // The API sorts by createdAt desc.
    listarOcorrencias: async () => [
        ocorrencia(3, '2026-12-10T10:00:00Z', '2026-12-11T09:00:00Z'),
        ocorrencia(2, '2026-12-09T10:00:00Z', '2026-12-15T09:00:00Z'),
        ocorrencia(1, '2026-12-08T10:00:00Z', '2026-12-12T09:00:00Z'),
        ocorrencia(4, '2026-12-07T10:00:00Z', null)
    ],
    criarOcorrencia: vi.fn(), atualizarOcorrencia: vi.fn(), resolverOcorrencia: vi.fn(), excluirOcorrencia: vi.fn()
}));
vi.mock('../core/state/equipamentoStore.js', () => ({ carregarEquipamentos: vi.fn() }));

import { carregarOcorrencias, getOcorrenciasPorTipo } from '../core/state/ocorrenciasStore.js';

describe('Ocorrências › Resolvidos em ordem de resolução (F7)', () => {
    it('lista a resolução mais recente primeiro; as outras abas mantêm a ordem da API', async () => {
        await carregarOcorrencias();
        expect(getOcorrenciasPorTipo('resolvidos').map((o) => o.id)).toEqual([2, 1, 3]);
        expect(getOcorrenciasPorTipo('quebrado').map((o) => o.id)).toEqual([4]);
    });
});
