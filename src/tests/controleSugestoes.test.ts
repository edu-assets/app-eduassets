import { describe, expect, it, vi } from 'vitest';

vi.mock('../core/state/equipamentoStore.js', () => ({
    getEquipamentos: () => [
        { id: 2, modelo: 'Tablet T2072D', categoria: { nome: 'Tablet' } },
        { id: 1, modelo: 'Notebook N3150', categoria: { nome: 'Notebook' } }
    ]
}));
vi.mock('../core/state/ocorrenciasStore.js', () => ({
    addOcorrencia: vi.fn(),
    updateOcorrencia: vi.fn(),
    deleteOcorrencia: vi.fn(),
    resolveOcorrencia: vi.fn(),
    getOcorrencias: () => [
        { equipamentoId: 1, numero: 'NB-10' },
        { equipamentoId: 1, numero: 'NB-2' },
        { equipamentoId: 1, numero: 'NB-2 ' },
        { equipamentoId: 2, numero: 'TB-1' }
    ]
}));

import { categoriaDoEquipamento, listarEquipamentosPorCategoria, numerosConhecidos } from '../features/controle/service.js';

describe('Registrar ocorrência: modelo define a categoria (crítica F17)', () => {
    it('sem categoria lista todos os modelos em ordem; com categoria, só os dela', () => {
        expect(listarEquipamentosPorCategoria(null).map((e) => e.modelo)).toEqual(['Notebook N3150', 'Tablet T2072D']);
        expect(listarEquipamentosPorCategoria('Tablet').map((e) => e.id)).toEqual([2]);
    });

    it('a categoria vem do modelo escolhido', () => {
        expect(categoriaDoEquipamento('2')).toBe('Tablet');
        expect(categoriaDoEquipamento(99)).toBe('');
    });

    it('sugere os números já registrados do modelo, sem repetir e em ordem natural', () => {
        expect(numerosConhecidos(1)).toEqual(['NB-2', 'NB-10']);
        expect(numerosConhecidos(3)).toEqual([]);
    });
});
