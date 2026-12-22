// @vitest-environment jsdom
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { LoanUI } from '../types/index.js';

vi.mock('../core/state/equipamentoStore.js', () => ({
    getEquipamentos: () => [{ id: 2, quantidadeDisponivel: 5 }],
    subscribe: vi.fn()
}));

const {
    limitarQuantidade, montarEscolha, resumoParcial, linhaDevolvidos, pendentesPorEquipamento, textoQuantidade
} = await import('../features/devolucao/quantidades.js');
const { contarEmprestadoPorEquipamento, intervalosOcupados, unidadesPendentes } = await import('../core/utils/estoque.js');
const { atualizarQuantidadeComValidacao } = await import('../features/devolucao/service.js');
const { CartaoEmprestimo } = await import('../features/devolucao/Cartoes.js');
const { UnidadesDevolvidas } = await import('../features/devolucao/UnidadesDevolvidas.js');
const renderDevolucaoCard = (l: LoanUI) => renderToStaticMarkup(<CartaoEmprestimo loan={l} />);

function loan(itens: LoanUI['itens']): LoanUI {
    return {
        id: 1, numero: 1, aluno: 'Turma', responsavel: 'Prof. Exemplo', responsavelId: 1, status: 'aberto',
        data: '2026-12-14T10:00:00.000Z', dataAgendada: null, dataPrevistaDevolucao: null, dataDevolucao: null,
        observacao: '', createdAt: new Date(), itens
    };
}

const tablets = { id: 2, nome: 'Tablet', quantidade: 28, devolvida: 10 };
const carregadores = { id: 6, nome: 'Carregador', quantidade: 4 };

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
        expect(renderToStaticMarkup(<UnidadesDevolvidas item={tablets} />)).toBe(linhaDevolvidos(tablets));
        expect(renderToStaticMarkup(<UnidadesDevolvidas item={carregadores} />)).toBe('');
    });
});

// The dialog itself (notes, field errors, what is sent) is covered in devolucaoPainel.test.tsx.
describe('devolução parcial: o que volta agora', () => {
    const linhas = (...valores: string[]) => [
        { equipamentoId: 2, pendente: 18, valor: valores[0]! },
        { equipamentoId: 6, pendente: 4, valor: valores[1]! }
    ];
    it('everything pending is a full return; less than that lists only what came back', () => {
        expect(montarEscolha(linhas('18', '4'))).toEqual({ itens: undefined, faltam: 0, vazio: false });
        expect(montarEscolha(linhas('15', '0'))).toEqual({ itens: [{ equipamentoId: 2, quantidade: 15 }], faltam: 7, vazio: false });
    });

    it('clamps typed values to 0..pending and flags an empty choice', () => {
        expect(['99', '-3', '', 'x', '2.9'].map((v) => limitarQuantidade(v, 4))).toEqual([4, 0, 0, 0, 2]);
        expect(montarEscolha(linhas('0', '')).vazio).toBe(true);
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
