// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';

const mocks = vi.hoisted(() => ({ abertos: [] as unknown[], manutencao: [] as unknown[] }));
vi.mock('../core/state/equipamentoStore.js', () => ({ getEquipamentos: () => [] }));
vi.mock('../core/state/loanStore.js', () => ({ getLoansAbertos: () => mocks.abertos }));
vi.mock('../core/state/ocorrenciasStore.js', () => ({ getOcorrenciasPorTipo: () => mocks.manutencao }));
vi.mock('../core/state/i18nStore.js', () => ({
    t: (chave: string) => ({
        'dashboard.estoque_esgotado': 'Esgotado',
        'dashboard.estoque_baixo': 'Estoque baixo'
    } as Record<string, string>)[chave] ?? chave
}));

import { filtrarEquipamentos, gerarCsvEstoque } from '../features/dashboard/service.js';
import { Estoque } from '../features/dashboard/Estoque.js';
import { statusEstoqueEquipamento } from '../core/utils/estoque.js';
import type { Equipamento } from '../types/index.js';

afterEach(cleanup);

const estoque = (equipamentos: Equipamento[]) =>
    render(<Estoque equipamentos={equipamentos} aoAbrir={vi.fn()} aoLimpar={vi.fn()} />).container;

function equipamento(id: number, modelo: string, categoria: string): Equipamento {
    return {
        id,
        categoriaId: id,
        modelo,
        quantidadeTotal: 10,
        quantidadeDisponivel: 8,
        quantidadeQuebrada: 1,
        createdAt: '',
        updatedAt: '',
        categoria: { id, nome: categoria } as Equipamento['categoria']
    };
}

const equipamentos = [
    equipamento(1, 'Galaxy Tab A8', 'Tablet'),
    equipamento(2, 'iPad 9', 'Tablet'),
    equipamento(3, 'ThinkPad E14', 'Notebook')
];

describe('filtrarEquipamentos', () => {
    it('encontra equipamentos pelo modelo', () => {
        expect(filtrarEquipamentos(equipamentos, 'ipad').map((e) => e.id)).toEqual([2]);
    });

    it('continua encontrando equipamentos pela categoria', () => {
        expect(filtrarEquipamentos(equipamentos, 'tablet').map((e) => e.id)).toEqual([1, 2]);
    });
});

function comEstoque(quantidadeTotal: number, quantidadeDisponivel: number): Equipamento {
    return { ...equipamento(9, 'Teste', 'Tablet'), quantidadeTotal, quantidadeDisponivel };
}

describe('statusEstoqueEquipamento (badges da linha de estoque)', () => {
    it('disponível 0 com total > 0 → esgotado', () => {
        expect(statusEstoqueEquipamento(comEstoque(5, 0))).toBe('esgotado');
        const linha = estoque([comEstoque(5, 0)]);
        expect(linha.querySelector('.status-badge--esgotado')?.textContent).toBe('Esgotado');
    });

    it('1 de 20 disponível → estoque baixo', () => {
        expect(statusEstoqueEquipamento(comEstoque(20, 1))).toBe('estoque-baixo');
        expect(estoque([comEstoque(20, 1)]).textContent).toContain('Estoque baixo');
    });

    it('total pequeno (< 10): 1 disponível → estoque baixo; 2 de 5 → sem badge', () => {
        expect(statusEstoqueEquipamento(comEstoque(5, 1))).toBe('estoque-baixo');
        expect(statusEstoqueEquipamento(comEstoque(9, 1))).toBe('estoque-baixo');
        expect(statusEstoqueEquipamento(comEstoque(5, 2))).toBeNull();
        expect(statusEstoqueEquipamento(comEstoque(20, 3))).toBeNull();
    });

    it('5 de 20 disponível → sem badge', () => {
        expect(statusEstoqueEquipamento(comEstoque(20, 5))).toBeNull();
        expect(estoque([comEstoque(20, 5)]).querySelector('.status-badge')).toBeNull();
    });

    it('total 0 → sem badge', () => {
        expect(statusEstoqueEquipamento(comEstoque(0, 0))).toBeNull();
        expect(estoque([comEstoque(0, 0)]).querySelector('.status-badge')).toBeNull();
    });
});

describe('gerarCsvEstoque', () => {
    it('inclui o modelo para diferenciar equipamentos da mesma categoria', () => {
        const linhas = gerarCsvEstoque(equipamentos).replace('﻿', '').split('\r\n');

        expect(linhas[0]).toBe('exportar.uso_modelo;exportar.uso_categoria;exportar.uso_valor;dashboard.disponivel;dashboard.manutencao;dashboard.quebrado');
        expect(linhas[1].startsWith('Galaxy Tab A8;Tablet;')).toBe(true);
        expect(linhas[2].startsWith('iPad 9;Tablet;')).toBe(true);
    });
});

describe('Estoque: colunas Emprestados e Em manutenção (F8)', () => {
    it('mostra as unidades emprestadas e em manutenção de cada equipamento, 0 quando não há', () => {
        mocks.abertos = [{ itens: [{ id: 1, quantidade: 3 }] }];
        mocks.manutencao = [{ equipamentoId: 2 }, { equipamentoId: 2 }];
        const tela = estoque([equipamento(1, 'iPad 9', 'Tablet'), equipamento(2, 'Epson', 'Projetor')]);
        const celula = (id: number, col: string) => tela.querySelector(`[data-id="${id}"] [data-col="${col}"]`)!;
        expect(celula(1, 'emprestado').getAttribute('data-label')).toBe('dashboard.emprestados');
        expect(celula(1, 'manutencao').getAttribute('data-label')).toBe('dashboard.manutencao');
        expect([celula(1, 'emprestado').textContent, celula(1, 'manutencao').textContent]).toEqual(['3', '0']);
        expect([celula(2, 'emprestado').textContent, celula(2, 'manutencao').textContent]).toEqual(['0', '2']);
    });
});
