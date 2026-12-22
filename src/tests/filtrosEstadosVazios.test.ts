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
import { renderDevolucaoSemResultados, renderDevolucaoEmptyState } from '../features/devolucao/templates.js';
import { renderEmptyStateSemResultados } from '../shared/components/emptyState.js';
import { renderListaRegistros } from '../features/cadastros/render.js';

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
    it('estados vazios distintos', () => {
        expect(renderDevolucaoEmptyState()).not.toContain('data-limpar-busca');
        const sem = renderDevolucaoSemResultados('<i>');
        expect(sem).toContain('data-limpar-busca');
        expect(sem).not.toContain('<i>');
    });
});

describe('estado vazio compartilhado e Cadastros', () => {
    it('sem consulta fala de filtros atuais e usa Limpar filtros', () => {
        const out = renderEmptyStateSemResultados({ limpar: 'filtros' });
        expect(out).toContain('Nenhum resultado com os filtros atuais');
        expect(out).toContain('Limpar filtros');
    });
    it('cadastros: lista vazia com busca mostra sem resultados', () => {
        const listaWrap = document.createElement('div');
        renderListaRegistros({ listaWrap }, [], undefined, 'abc');
        expect(listaWrap.textContent).toContain('Nenhum resultado para “abc”');
        renderListaRegistros({ listaWrap }, [], undefined, '');
        expect(listaWrap.textContent).toContain('Nenhum registro cadastrado');
    });
});
