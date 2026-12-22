// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { definirIdioma } from '../core/state/i18nStore.js';
import { DetalheEmprestimo, textoRetiradaDetalhe } from '../features/dashboard/Detalhes.js';
import { Filtros, Historico } from '../features/dashboard/Historico.js';
import type { LoanUI } from '../types/index.js';

const mocks = vi.hoisted(() => ({ filtros: {} as Record<string, string> }));
vi.mock('../core/state/loanStore.js', () => ({
    getFiltrosHistorico: () => mocks.filtros,
    getHistorico: () => ({ items: [], nextCursor: null, filtros: {}, carregando: false, erro: null })
}));

const hora = (d: Date) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const loan = (parcial: Partial<LoanUI>): LoanUI => ({
    id: 5, numero: 5, aluno: 'Beto', responsavel: 'Ana', responsavelId: 1, status: 'aberto',
    data: new Date(2026, 10, 25, 10, 50).toISOString(), dataAgendada: null, dataPrevistaDevolucao: null, dataDevolucao: null,
    observacao: '', createdAt: new Date(2026, 10, 25, 10, 50), itens: [{ id: 1, nome: 'Notebook', quantidade: 2 }], ...parcial
} as LoanUI);
const detalhe = (parcial: Partial<LoanUI>) => render(<DetalheEmprestimo loan={loan(parcial)} />).container.textContent;

describe('histórico com agendamentos', () => {
    beforeEach(() => definirIdioma('pt'));
    afterEach(cleanup);

    it('chip "Agendados" aplica status=AGENDADO e fica pressionado', () => {
        mocks.filtros = { status: 'AGENDADO' };
        const { container } = render(<Filtros aoLimpar={vi.fn()} />);
        const chip = container.querySelector<HTMLElement>('[data-filtro-grupo="status"][data-filtro-valor="AGENDADO"]')!;
        expect(chip.textContent).toBe('Agendados');
        expect(chip.getAttribute('aria-pressed')).toBe('true');
        expect(container.querySelector('[data-filtro-valor="TODOS"]')!.getAttribute('aria-pressed')).toBe('false');
    });

    it('a linha do histórico mostra o status Agendado', () => {
        mocks.filtros = {};
        const agendado = loan({ status: 'agendado', dataAgendada: new Date(2026, 10, 26, 9, 0).toISOString(), dataPrevistaDevolucao: '2099-01-01T00:00:00Z' });
        const { container } = render(<Historico loans={[agendado]} aoAbrir={vi.fn()} aoLimpar={vi.fn()} />);
        expect(container.querySelector('.status-badge--agendado')!.textContent).toBe('Agendado');
    });

    it('detalhe de agendamento já retirado: "Agendado para {data} · Retirado às {hora}"', () => {
        const agendada = new Date(2026, 10, 25, 10, 30);
        const retirada = new Date(2026, 10, 25, 10, 50);
        const texto = textoRetiradaDetalhe(loan({ dataAgendada: agendada.toISOString(), data: retirada.toISOString() }));
        expect(texto).toContain('Agendado para');
        expect(texto).toContain(`Retirado às ${hora(retirada)}`);
        expect(texto).toContain(agendada.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }));
    });

    it('empréstimo comum e agendamento pendente mantêm "Retirada em"', () => {
        expect(textoRetiradaDetalhe(loan({}))).toMatch(/^Retirada em /);
        expect(textoRetiradaDetalhe(loan({ status: 'agendado', dataAgendada: new Date().toISOString() }))).toMatch(/^Retirada em /);
    });

    it('detalhe mostra a devolução prevista quando existe', () => {
        const prevista = new Date(2026, 10, 25, 12, 0);
        expect(detalhe({ dataPrevistaDevolucao: prevista.toISOString() }))
            .toContain(`Devolução prevista: ${prevista.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`);
        expect(detalhe({})).not.toContain('Devolução prevista');
    });
});
