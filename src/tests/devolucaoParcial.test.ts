// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import type { LoanUI } from '../types/index.js';

vi.mock('../core/state/equipamentoStore.js', () => ({
    getEquipamentos: () => [{ id: 2, quantidadeDisponivel: 5 }],
    subscribe: vi.fn()
}));

const {
    atualizarAvisoDevolucao, lerEscolha, resumoParcial, linhaDevolvidos, pendentesPorEquipamento, renderizarQuantidades, textoQuantidade
} = await import('../features/devolucao/quantidades.js');
const { contarEmprestadoPorEquipamento, intervalosOcupados, unidadesPendentes } = await import('../core/utils/estoque.js');
const { atualizarQuantidadeComValidacao } = await import('../features/devolucao/service.js');
const { renderDevolucaoCard } = await import('../features/devolucao/templates.js');

function loan(itens: LoanUI['itens']): LoanUI {
    return {
        id: 1, numero: 1, aluno: 'Turma', responsavel: 'Prof. Exemplo', responsavelId: 1, status: 'aberto',
        data: '2026-12-14T10:00:00.000Z', dataAgendada: null, dataPrevistaDevolucao: null, dataDevolucao: null,
        observacao: '', createdAt: new Date(), itens
    };
}

const tablets = { id: 2, nome: 'Tablet', quantidade: 28, devolvida: 10 };
const carregadores = { id: 6, nome: 'Carregador', quantidade: 4 };

function montar(l: LoanUI) {
    const lista = document.createElement('div');
    const total = document.createElement('span');
    const parcial = document.createElement('span');
    parcial.className = 'is-hidden';
    const aoMudar = vi.fn(() => atualizarAvisoDevolucao(lista, total, parcial));
    renderizarQuantidades(lista, l, aoMudar);
    const campos = [...lista.querySelectorAll<HTMLInputElement>('.devolucao-qtd-input')];
    return { lista, total, parcial, campos, aoMudar };
}

describe('devolução parcial: unidades pendentes', () => {
    it('counts only units still out', () => {
        expect(unidadesPendentes(tablets)).toBe(18);
        expect(unidadesPendentes(carregadores)).toBe(4);
        expect(unidadesPendentes({ quantidade: 3, devolvida: 9 })).toBe(0);
    });

    it('frees returned units in the stock map and in the occupation windows', () => {
        expect(contarEmprestadoPorEquipamento([{ itens: [tablets] }]).get('2')).toBe(18);
        const janelas = intervalosOcupados(2, [{ ...loan([tablets]), id: 1 }], Date.parse('2026-12-14T12:00:00.000Z'));
        expect(janelas[0]?.quantidade).toBe(18);
    });

    it('lists each equipment with what is still out and skips the ones fully back', () => {
        const linhas = pendentesPorEquipamento(loan([tablets, carregadores, { id: 5, nome: 'Mouse', quantidade: 2, devolvida: 2 }]));
        expect(linhas).toEqual([
            { equipamentoId: 2, nome: 'Tablet', pendente: 18, total: 28 },
            { equipamentoId: 6, nome: 'Carregador', pendente: 4, total: 4 }
        ]);
    });

    it('says "N de Mx" only while part is still out, and how many came back', () => {
        expect(textoQuantidade(tablets)).toMatch(/^18 \S+ 28x Tablet$/);
        expect(textoQuantidade(carregadores)).toBe('4x Carregador');
        expect(linhaDevolvidos(tablets)).toMatch(/>10 \S+ 28 \S+</);
        expect(linhaDevolvidos(carregadores)).toBe('');
    });
});

describe('devolução parcial: modal', () => {
    it('starts with everything pending coming back (a full return)', () => {
        const { lista, campos, total, parcial } = montar(loan([tablets, carregadores]));
        expect(campos.map((c) => [c.value, c.max])).toEqual([['18', '18'], ['4', '4']]);
        expect(lerEscolha(lista)).toEqual({ itens: undefined, faltam: 0, vazio: false });
        atualizarAvisoDevolucao(lista, total, parcial);
        expect(total.classList.contains('is-hidden')).toBe(false);
        expect(parcial.classList.contains('is-hidden')).toBe(true);
    });

    it('sends only what came back and tells how many units are still out', () => {
        const { lista, campos, total, parcial, aoMudar } = montar(loan([tablets, carregadores]));
        campos[0]!.value = '15';
        campos[0]!.dispatchEvent(new Event('input'));
        campos[1]!.value = '0';
        campos[1]!.dispatchEvent(new Event('input'));
        expect(aoMudar).toHaveBeenCalledTimes(2);
        expect(lerEscolha(lista)).toEqual({ itens: [{ equipamentoId: 2, quantidade: 15 }], faltam: 7, vazio: false });
        expect(total.classList.contains('is-hidden')).toBe(true);
        expect(parcial.textContent).toContain('7');
    });

    it('clamps typed values to 0..pending and flags an empty choice', () => {
        const { lista, campos } = montar(loan([carregadores]));
        campos[0]!.value = '99';
        campos[0]!.dispatchEvent(new Event('blur'));
        expect(campos[0]!.value).toBe('4');
        campos[0]!.value = '-3';
        campos[0]!.dispatchEvent(new Event('blur'));
        expect(campos[0]!.value).toBe('0');
        expect(lerEscolha(lista).vazio).toBe(true);
    });
});

describe('devolução parcial: editar itens', () => {
    it('never goes below what already came back and checks stock on pending units only', () => {
        const itens = [{ ...tablets }];
        // 5 on the shelf + 18 still held by this loan + 10 already back = up to 33 in total.
        expect(atualizarQuantidadeComValidacao(itens, itens, 2, 33).ok).toBe(true);
        expect(atualizarQuantidadeComValidacao(itens, itens, 2, 34).ok).toBe(false);
        const abaixo = atualizarQuantidadeComValidacao(itens, itens, 2, 3);
        expect(abaixo.ok).toBe(true);
        expect(abaixo.itens[0]?.quantidade).toBe(10);
    });
});

describe('devolução parcial: destaque', () => {
    it('sums what came back and what is still out, only once part is back', () => {
        expect(resumoParcial([tablets, carregadores])).toEqual({ devolvidas: 10, faltam: 22, total: 32 });
        expect(resumoParcial([carregadores])).toBeNull();
        expect(resumoParcial([{ ...carregadores, devolvida: 4 }])).toBeNull();
    });

    it('marks the card of a partly returned loan with the strip, and leaves the others plain', () => {
        const parcial = renderDevolucaoCard(loan([tablets, carregadores]));
        expect(parcial).toContain('devolucao-item--parcial');
        expect(parcial).toContain('devolucao-parcial-faixa');
        expect(parcial).toMatch(/22 \S+ 32/);
        const normal = renderDevolucaoCard(loan([carregadores]));
        expect(normal).not.toContain('devolucao-item--parcial');
        expect(normal).not.toContain('devolucao-parcial-faixa');
    });
});
