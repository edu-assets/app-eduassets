// @vitest-environment jsdom
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import type { Equipamento, LoanUI, OcorrenciaUI } from '../types/index.js';

const dados = vi.hoisted(() => ({
    equipamentos: [] as Equipamento[],
    abertos: [] as LoanUI[],
    agendados: [] as LoanUI[],
    ocorrencias: [] as OcorrenciaUI[],
    status: { equipamentos: 'pronto', emprestimos: 'pronto', ocorrencias: 'pronto' } as Record<string, string>
}));

vi.mock('../core/state/equipamentoStore.js', () => ({ getEquipamentos: () => dados.equipamentos, subscribe: () => () => {} }));
vi.mock('../core/state/loanStore.js', () => ({ getLoansAbertos: () => dados.abertos, getAgendamentos: () => dados.agendados, subscribe: () => () => {} }));
vi.mock('../core/state/ocorrenciasStore.js', () => ({ getOcorrencias: () => dados.ocorrencias, subscribe: () => () => {} }));
vi.mock('../core/state/loadStatus.js', () => ({
    getLoadStatus: (chave: string) => ({ status: dados.status[chave] }),
    subscribeLoadStatus: () => () => {}
}));

import { carregarIngles, definirIdioma } from '../core/state/i18nStore.js';
import { calcularResumoOperacoes, textosIndicadores } from '../features/inicio/resumo.js';
import { InicioPainel } from '../features/inicio/InicioPainel.js';
import { ResumoAgora } from '../features/inicio/ResumoAgora.js';

beforeAll(carregarIngles);

const eq = (id: number, modelo: string, total: number, disponivel: number): Equipamento =>
    ({ id, modelo, categoriaId: 1, quantidadeTotal: total, quantidadeDisponivel: disponivel, quantidadeQuebrada: 0, createdAt: '', updatedAt: '' });
// Loans of today, so the "Mais antigo" line reads "Hoje 08:10".
const hoje = (hora: string) => { const d = new Date(); const [h, m] = hora.split(':').map(Number); d.setHours(h, m, 0, 0); return d; };
const loan = (id: number, hora: string, itens: Array<[number, number]>): LoanUI =>
    ({ id, numero: id, aluno: 'A', responsavel: 'R', responsavelId: 1, status: 'aberto', data: '', dataDevolucao: null, observacao: '',
        createdAt: hoje(hora), itens: itens.map(([i, quantidade]) => ({ id: i, quantidade })) } as unknown as LoanUI);
const oc = (id: number, tipo: string, status: 'aberto' | 'resolvidos' = 'aberto'): OcorrenciaUI =>
    ({ id, tipo, status, equipamentoId: 1 } as unknown as OcorrenciaUI);

const renderResumoOperacoes = () => render(<ResumoAgora />);
const card = (chave: string) => document.querySelector<HTMLElement>(`[data-resumo="${chave}"]`)!;
const texto = (chave: string, sel: string) => card(chave).querySelector(sel)!.textContent;
/** Rows as "label=value" (value marked with ! for errors and ? for warnings); a lone sentence comes back as is. */
const linhas = (chave: string): string[] => {
    const lista = card(chave).querySelector('[data-resumo-linhas]')!;
    const vazio = lista.querySelector('.inicio-resumo-vazio');
    if (vazio) return [vazio.textContent ?? ''];
    return [...lista.querySelectorAll<HTMLElement>('.inicio-resumo-linha')].map((l) => {
        const dd = l.querySelector<HTMLElement>('dd')!;
        const marca = dd.dataset.estado === 'erro' ? '!' : dd.dataset.estado === 'alerta' ? '?' : '';
        return `${l.querySelector('dt')!.textContent}=${dd.textContent}${marca}`;
    });
};

describe('resumo de operações do Início', () => {
    beforeEach(() => {
        definirIdioma('pt');
        dados.equipamentos = [eq(1, 'USB-C 20W', 10, 0), eq(2, 'Notebook', 20, 2), eq(3, 'Tablet', 10, 9)];
        dados.abertos = [loan(1, '10:30', [[2, 3]]), loan(2, '08:10', [[1, 2], [3, 1]])];
        dados.agendados = [];
        dados.ocorrencias = [oc(1, 'manutencao'), oc(2, 'manutencao'), oc(3, 'quebrado'), oc(4, 'quebrado', 'resolvidos')];
        dados.status = { equipamentos: 'pronto', emprestimos: 'pronto', ocorrencias: 'pronto' };
        vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 404 })));
    });
    afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

    it('calcula os indicadores com as regras do Dashboard', () => {
        const r = calcularResumoOperacoes(dados.equipamentos, dados.abertos, dados.ocorrencias);
        expect(r.abertos.total).toBe(2);
        expect(r.abertos.maisAntigo?.getHours()).toBe(8);
        expect(r.estoque).toEqual({ disponivel: 11, total: 40, emprestado: 6 });
        expect(r.ocorrencias).toEqual({ abertas: 3, manutencao: 2, quebrado: 1, observacao: 0 });
        expect(r.alertas.esgotados.map((e) => e.modelo)).toEqual(['USB-C 20W']);
        expect(r.alertas.baixos.map((e) => e.modelo)).toEqual(['Notebook']);
    });

    it('preenche cada card com o número e linhas "rótulo … valor", cor só no valor com problema', () => {
        renderResumoOperacoes();
        expect(texto('abertos', '[data-resumo-numero]')).toBe('2');
        expect(texto('abertos', '[data-resumo-unidade]')).toBe('empréstimos');
        expect(linhas('abertos')).toEqual(['Mais antigo=Hoje 08:10', 'Agendados hoje=0']);
        expect(texto('disponiveis', '[data-resumo-unidade]')).toBe('de 40 unidades');
        expect(linhas('disponiveis')).toEqual(['Emprestadas agora=6']);
        expect(linhas('ocorrencias')).toEqual(['Quebrados=1!', 'Em manutenção=2?']);
        expect(texto('estoque', '[data-resumo-numero]')).toBe('2');
        expect(texto('estoque', '[data-resumo-unidade]')).toBe('modelos em alerta');
        expect(linhas('estoque')).toEqual(['USB-C 20W=Esgotado!', 'Notebook=2 disponíveis?']);
        expect(card('estoque').querySelector('.inicio-resumo-icone')!.classList.contains('icon-badge--error')).toBe(true);
        expect(document.querySelector('.inicio-resumo')!.hasAttribute('aria-busy')).toBe(false);
        expect(document.getElementById('inicio-resumo-atualizado')!.hidden).toBe(false);
    });

    it('mais de três modelos em alerta: dois nomes e uma linha "Outros em alerta"', () => {
        dados.equipamentos = [eq(1, 'A', 10, 0), eq(2, 'B', 10, 0), eq(3, 'C', 10, 1), eq(4, 'D', 10, 1)];
        renderResumoOperacoes();
        expect(linhas('estoque')).toEqual(['A=Esgotado!', 'B=Esgotado!', 'Outros em alerta=2']);
    });

    it('sem pendências: frase única e ícone verde', () => {
        dados.equipamentos = [eq(1, 'Notebook', 10, 10)];
        dados.abertos = [];
        dados.ocorrencias = [];
        renderResumoOperacoes();
        expect(linhas('abertos')).toEqual(['Nenhum empréstimo em aberto']);
        expect(texto('ocorrencias', '[data-resumo-unidade]')).toBe('abertas');
        expect(linhas('ocorrencias')).toEqual(['Nenhuma ocorrência aberta']);
        expect(linhas('estoque')).toEqual(['Tudo certo']);
        expect(card('estoque').querySelector('.inicio-resumo-icone')!.classList.contains('icon-badge--success')).toBe(true);
    });

    it('carga inicial: esqueleto; falha: "Indisponível no momento" sem quebrar os outros cards', () => {
        dados.status.emprestimos = 'carregando';
        dados.status.ocorrencias = 'erro';
        renderResumoOperacoes();
        expect(card('abertos').classList.contains('is-carregando')).toBe(true);
        expect(texto('abertos', '[data-resumo-numero]')).toBe('—');
        expect(linhas('ocorrencias')).toEqual(['Indisponível no momento']);
        expect(card('ocorrencias').classList.contains('is-carregando')).toBe(false);
        expect(texto('estoque', '[data-resumo-numero]')).toBe('2');
        expect(document.querySelector('.inicio-resumo')!.getAttribute('aria-busy')).toBe('true');
        expect(document.getElementById('inicio-resumo-atualizado')!.hidden).toBe(true);
    });

    describe('agendamentos de hoje', () => {
        const agendado = (id: number, quando: Date): LoanUI =>
            ({ ...loan(id, '09:00', [[1, 1]]), status: 'agendado', dataAgendada: quando.toISOString(), data: quando.toISOString() } as LoanUI);
        const hoje = new Date(2026, 10, 23, 12, 0);

        it('conta só os que começam no dia local de hoje, sem mexer no total de abertos', () => {
            const r = calcularResumoOperacoes(dados.equipamentos, dados.abertos, dados.ocorrencias, [
                agendado(10, new Date(2026, 10, 23, 8, 0)),
                agendado(11, new Date(2026, 10, 23, 23, 30)),
                agendado(12, new Date(2026, 10, 24, 9, 0))
            ], hoje);
            expect(r.abertos.total).toBe(2);
            expect(r.abertos.agendadosHoje).toBe(2);
        });

        it('sem abertos mas com agendamento hoje: só a linha "Agendados hoje"', () => {
            const um = textosIndicadores(calcularResumoOperacoes([], [], [], [agendado(10, new Date(2026, 10, 23, 8, 0))], hoje));
            expect(um.abertos.linhas).toEqual([{ rotulo: 'Agendados hoje', valor: '1' }]);
            const nenhum = textosIndicadores(calcularResumoOperacoes([], [], [], [agendado(10, new Date(2026, 10, 25, 8, 0))], hoje));
            expect(nenhum.abertos.linhas).toEqual([]);
        });

        it('o card lê os agendamentos do store', () => {
            dados.agendados = [agendado(10, new Date())];
            renderResumoOperacoes();
            expect(texto('abertos', '[data-resumo-numero]')).toBe('2');
            expect(linhas('abertos')).toEqual(['Mais antigo=Hoje 08:10', 'Agendados hoje=1']);
        });
    });

    it('mostra o guia rápido só quando o PDF existe, no idioma da tela', async () => {
        const { container } = render(<InicioPainel />);
        await act(async () => {});
        const guia = () => container.querySelector<HTMLAnchorElement>('#inicio-guia-rapido')!;
        expect(guia().hidden).toBe(true);
        cleanup();

        vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { headers: { 'content-type': 'application/pdf' } })));
        const outro = render(<InicioPainel />).container;
        await act(async () => {});
        const visivel = outro.querySelector<HTMLAnchorElement>('#inicio-guia-rapido')!;
        expect(visivel.hidden).toBe(false);
        expect(visivel.getAttribute('href')).toBe('/docs/guia-rapido/pt.html');
        act(() => definirIdioma('en'));
        expect(visivel.getAttribute('href')).toBe('/docs/guia-rapido/en.html');
    });

    it('textos seguem o idioma escolhido', () => {
        definirIdioma('en');
        const textos = textosIndicadores(calcularResumoOperacoes(dados.equipamentos, dados.abertos, dados.ocorrencias));
        expect(textos.disponiveis.linhas).toEqual([{ rotulo: 'On loan now', valor: '6' }]);
        expect(textos.estoque.unidade).toBe('models on alert');
        expect(textos.estoque.linhas[0]).toEqual({ rotulo: 'USB-C 20W', valor: 'Out of stock', estado: 'erro' });
    });
});
