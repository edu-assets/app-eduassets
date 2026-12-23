// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { guardarRascunho, lerRascunho, montarLinhas, temDiferenca } from '../features/dashboard/contagem.js';
import type { Equipamento } from '../types/index.js';

const equipamento = (dados: Partial<Equipamento> = {}) =>
    ({ id: 1, categoriaId: 1, modelo: 'Tablet', quantidadeTotal: 10, quantidadeDisponivel: 6, quantidadeQuebrada: 1, ...dados }) as Equipamento;
/** 2 on loan and 1 under repair: 6 + 1 + 2 + 1 = 10. */
const contagens = { emprestado: new Map([['1', 2]]), manutencao: new Map([['1', 1]]) };
const linha = (eq: Equipamento, contagem?: { esperado: number; contado: number }) => montarLinhas([eq], contagens, contagem ? { 1: contagem } : {})[0]!;

describe('conferência de estoque', () => {
    beforeEach(() => localStorage.clear());

    it('o total certo é o contado mais o que está fora da prateleira', () => {
        const falta = linha(equipamento(), { esperado: 6, contado: 4 });
        expect(falta).toMatchObject({ contado: 4, naoFecha: false, totalCerto: 8 });
        expect(temDiferenca(falta)).toBe(true);
        expect(temDiferenca(linha(equipamento(), { esperado: 6, contado: 6 }))).toBe(false);
        expect(temDiferenca(linha(equipamento()))).toBe(false);
    });

    it('empréstimo durante a contagem pede para contar de novo', () => {
        expect(linha(equipamento({ quantidadeDisponivel: 5 }), { esperado: 6, contado: 6 })).toMatchObject({ contado: null, mudou: true });
    });

    it('total que não fecha aparece mesmo com a prateleira certa', () => {
        const desvio = linha(equipamento({ quantidadeTotal: 12 }), { esperado: 6, contado: 6 });
        expect(desvio).toMatchObject({ naoFecha: true, totalCerto: 10 });
        expect(temDiferenca(desvio)).toBe(true);
    });

    it('equipamento desativado fica de fora', () => {
        expect(montarLinhas([equipamento({ ativo: false })], contagens, {})).toEqual([]);
    });

    it('a contagem em andamento fica no aparelho, só para quem começou', () => {
        guardarRascunho(7, { 1: { esperado: 6, contado: 4 } });
        expect(lerRascunho(7)).toEqual({ 1: { esperado: 6, contado: 4 } });
        expect(lerRascunho(8)).toEqual({});
        guardarRascunho(7, {});
        expect(localStorage).toHaveLength(0);
        localStorage.setItem('eduassets_conferencia', '{quebrado');
        expect(lerRascunho(7)).toEqual({});
    });
});
