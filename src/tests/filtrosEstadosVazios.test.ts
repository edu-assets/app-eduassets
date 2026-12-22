// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LoanUI } from '../types/index.js';

vi.hoisted(() => localStorage.setItem('eduassets_lang', 'pt'));

const mocks = vi.hoisted(() => ({
    filtros: {} as Record<string, string | undefined>,
    definir: vi.fn(),
    limpar: vi.fn(),
    historico: { items: [] as unknown[], nextCursor: null, filtros: {}, carregando: false, erro: null }
}));

vi.mock('../core/state/loanStore.js', () => ({
    getHistorico: () => mocks.historico,
    getFiltrosHistorico: () => mocks.filtros,
    definirFiltrosHistorico: mocks.definir,
    limparFiltrosHistorico: mocks.limpar,
    carregarMaisHistorico: vi.fn(),
    subscribe: () => () => undefined,
    subscribeHistorico: () => () => undefined,
    getLoansAbertos: () => []
}));
vi.mock('../core/state/authStore.js', () => ({
    isAutenticado: () => true,
    getUsuario: () => null,
    subscribe: () => () => undefined
}));
vi.mock('../core/state/equipamentoStore.js', () => ({
    getEquipamentos: () => [],
    subscribe: () => () => undefined
}));
vi.mock('../core/state/ocorrenciasStore.js', () => ({ subscribe: () => () => undefined, getOcorrenciasPorTipo: () => [] }));

import { filtrarOrdenarDevolucoes, criarFiltroDevolucoes } from '../features/devolucao/filtro.js';
import { SemResultados } from '../shared/react/estados.js';
import { cleanup, render } from '@testing-library/react';
import { createElement } from 'react';
import { Registros, type PropsLinhas } from '../features/cadastros/Linhas.js';

function loan(id: number, extra: Partial<LoanUI> = {}): LoanUI {
    return {
        id, numero: id, aluno: `Aluno ${id}`, responsavel: 'Maria', responsavelId: 1, status: 'aberto',
        data: '', dataAgendada: null, dataPrevistaDevolucao: null, dataDevolucao: null, observacao: '', createdAt: new Date(2026, 0, id), itens: [], ...extra
    };
}

describe('Devoluções: busca e ordenação', () => {
    const base = [
        loan(1, { aluno: 'José', createdAt: new Date(2026, 0, 3) }),
        loan(2, { aluno: 'Ana', responsavel: 'Conceição', createdAt: new Date(2026, 0, 1), itens: [{ id: 5, nome: 'Projetor', quantidade: 1 }] }),
        loan(3, { aluno: 'Bia', createdAt: new Date(2026, 0, 2), criadoPor: { id: 9, nome: 'Zélia Admin' } })
    ];
    it('ordena (antigos é o padrão)', () => {
        expect(filtrarOrdenarDevolucoes(base, criarFiltroDevolucoes()).map((l) => l.id)).toEqual([2, 3, 1]);
        expect(filtrarOrdenarDevolucoes(base, { termo: '', ordem: 'recentes' }).map((l) => l.id)).toEqual([1, 3, 2]);
    });
    it('busca sem acento/caixa em todos os campos', () => {
        const ids = (termo: string) => filtrarOrdenarDevolucoes(base, { termo, ordem: 'antigos' }).map((l) => l.id);
        expect(ids('jose')).toEqual([1]);
        expect(ids('CONCEICAO')).toEqual([2]);
        expect(ids('projetor')).toEqual([2]);
        expect(ids('zelia')).toEqual([3]);
        expect(ids('nada')).toEqual([]);
    });
});

describe('estado vazio compartilhado e Cadastros', () => {
    it('sem consulta fala de filtros atuais e usa Limpar filtros', () => {
        const out = render(createElement(SemResultados, { limpar: 'filtros', aoLimpar: () => undefined })).container.textContent;
        cleanup();
        expect(out).toContain('Nenhum resultado com os filtros atuais');
        expect(out).toContain('Limpar filtros');
    });
    it('cadastros: lista vazia com busca mostra sem resultados', () => {
        const vazia = (termo: string): string => {
            const { container } = render(createElement(Registros, {
                tipo: 'categorias', itens: [], termo, aoLimpar: () => undefined,
                acoes: {} as PropsLinhas['acoes'], carregando: [], usuarioAtualId: null, menuAberto: null, aoMenu: () => undefined
            }));
            const texto = container.textContent ?? '';
            cleanup();
            return texto;
        };
        expect(vazia('abc')).toContain('Nenhum resultado para “abc”');
        expect(vazia('')).toContain('Nenhum registro cadastrado');
    });
});
