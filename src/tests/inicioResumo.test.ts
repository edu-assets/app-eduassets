// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Equipamento, LoanUI, OcorrenciaUI } from '../types/index.js';

const dados = vi.hoisted(() => ({
    equipamentos: [] as Equipamento[],
    abertos: [] as LoanUI[],
    agendados: [] as LoanUI[],
    ocorrencias: [] as OcorrenciaUI[],
    status: { equipamentos: 'pronto', emprestimos: 'pronto', ocorrencias: 'pronto' } as Record<string, string>,
    agora: new Date(2026, 10, 18, 11, 0),
    usuario: { nome: 'Marina Souza' } as { nome: string } | null,
    convidado: false
}));

vi.mock('../core/state/equipamentoStore.js', () => ({ getEquipamentos: () => dados.equipamentos, subscribe: vi.fn() }));
vi.mock('../core/state/loanStore.js', () => ({ getLoansAbertos: () => dados.abertos, getAgendamentos: () => dados.agendados, subscribe: vi.fn() }));
vi.mock('../core/state/ocorrenciasStore.js', () => ({ getOcorrencias: () => dados.ocorrencias, subscribe: vi.fn() }));
vi.mock('../core/state/loadStatus.js', () => ({
    getLoadStatus: (chave: string) => ({ status: dados.status[chave] }),
    subscribeLoadStatus: vi.fn()
}));
vi.mock('../core/state/authStore.js', () => ({
    getUsuario: () => dados.usuario,
    isAcessoConvidadoAutorizado: () => dados.convidado,
    subscribe: vi.fn()
}));
vi.mock('../core/time/serverClock.js', () => ({ agora: () => dados.agora }));
vi.mock('../core/layout/navigation.js', () => ({ navegarPara: vi.fn() }));

import { definirIdioma } from '../core/state/i18nStore.js';
import { calcularResumoOperacoes, renderResumoOperacoes, textoSaudacao, textosNumeros } from '../features/inicio/resumo.js';

const eq = (id: number, modelo: string, total: number, disponivel: number): Equipamento =>
    ({ id, modelo, categoriaId: 1, quantidadeTotal: total, quantidadeDisponivel: disponivel, quantidadeQuebrada: 0, createdAt: '', updatedAt: '' });
const loan = (id: number, quando: Date, itens: Array<[number, number, string]>, responsavel = 'Rafael Lima'): LoanUI =>
    ({ id, numero: id, aluno: 'Turma 2º B', responsavel, responsavelId: 1, status: 'aberto', data: '', dataDevolucao: null, observacao: '',
        dataAgendada: null, dataPrevistaDevolucao: null, createdAt: quando,
        itens: itens.map(([i, quantidade, nome]) => ({ id: i, quantidade, nome })) } as unknown as LoanUI);
const oc = (id: number, tipo: string, status: 'aberto' | 'resolvidos' = 'aberto'): OcorrenciaUI =>
    ({ id, tipo, status, equipamentoId: 1 } as unknown as OcorrenciaUI);
const agendado = (id: number, inicio: Date, fim: Date): LoanUI =>
    ({ ...loan(id, inicio, [[3, 30, 'Tablet']]), status: 'agendado', dataAgendada: inicio.toISOString(), data: inicio.toISOString(),
        dataPrevistaDevolucao: fim.toISOString() } as LoanUI);

function montarDom(): void {
    const numero = (chave: string) => `<div class="inicio-numero" data-numero="${chave}">
        <dt class="inicio-numero-rotulo"></dt><dd class="inicio-numero-valor">—</dd></div>`;
    document.body.innerHTML = `<section id="panel-inicio">
        <p id="inicio-data"></p><h2 id="inicio-saudacao"></h2>
        <dl class="inicio-numeros" aria-busy="true">${['abertos', 'disponiveis', 'hoje'].map(numero).join('')}</dl>
        <div id="inicio-lista-abertos" aria-busy="true"></div>
        <div id="inicio-lista-hoje" aria-busy="true"></div>
        <div id="inicio-lista-atencao" aria-busy="true"></div></section>`;
}
const valor = (chave: string) => document.querySelector(`[data-numero="${chave}"] .inicio-numero-valor`)!.textContent;
const rotulo = (chave: string) => document.querySelector(`[data-numero="${chave}"] .inicio-numero-rotulo`)!.textContent;
const lista = (id: string) => document.getElementById(`inicio-lista-${id}`)!;

describe('painel do dia (Início)', () => {
    beforeEach(() => {
        definirIdioma('pt');
        dados.agora = new Date(2026, 10, 18, 11, 0);
        dados.usuario = { nome: 'Marina Souza' };
        dados.convidado = false;
        dados.equipamentos = [eq(1, 'USB-C 20W', 10, 0), eq(2, 'Notebook', 20, 2), eq(3, 'Tablet', 10, 9)];
        dados.abertos = [
            loan(1, new Date(2026, 10, 18, 10, 30), [[2, 3, 'Notebook']], 'Ana Costa'),
            loan(2, new Date(2026, 10, 18, 8, 10), [[1, 2, 'USB-C 20W'], [3, 1, 'Tablet']])
        ];
        dados.agendados = [];
        dados.ocorrencias = [oc(1, 'manutencao'), oc(2, 'manutencao'), oc(3, 'quebrado'), oc(4, 'quebrado', 'resolvidos')];
        dados.status = { equipamentos: 'pronto', emprestimos: 'pronto', ocorrencias: 'pronto' };
        montarDom();
    });

    it('calcula os números com as regras do Dashboard', () => {
        const r = calcularResumoOperacoes(dados.equipamentos, dados.abertos, dados.ocorrencias);
        expect(r.abertos.total).toBe(2);
        expect(r.abertos.maisAntigo?.getHours()).toBe(8);
        expect(r.estoque).toEqual({ disponivel: 11, total: 40, emprestado: 6 });
        expect(r.ocorrencias).toEqual({ abertas: 3, manutencao: 2, quebrado: 1, observacao: 0 });
        expect(r.alertas.esgotados.map((e) => e.modelo)).toEqual(['USB-C 20W']);
        expect(r.alertas.baixos.map((e) => e.modelo)).toEqual(['Notebook']);
    });

    it('conta só os agendamentos que começam hoje, sem mexer no total de abertos', () => {
        const hoje = new Date(2026, 10, 23, 12, 0);
        const r = calcularResumoOperacoes([], dados.abertos, [], [
            agendado(10, new Date(2026, 10, 23, 8, 0), new Date(2026, 10, 23, 9, 0)),
            agendado(11, new Date(2026, 10, 23, 23, 30), new Date(2026, 10, 24, 0, 30)),
            agendado(12, new Date(2026, 10, 24, 9, 0), new Date(2026, 10, 24, 10, 0))
        ], hoje);
        expect(r.abertos.total).toBe(2);
        expect(r.abertos.agendadosHoje).toBe(2);
    });

    it('saudação pelo período do dia, com o primeiro nome', () => {
        expect(textoSaudacao(new Date(2026, 0, 1, 9), 'Marina Souza')).toBe('Bom dia, Marina');
        expect(textoSaudacao(new Date(2026, 0, 1, 14), 'Marina')).toBe('Boa tarde, Marina');
        expect(textoSaudacao(new Date(2026, 0, 1, 20), null)).toBe('Boa noite');
    });

    it('os três números da faixa, com singular e plural', () => {
        const um = textosNumeros(calcularResumoOperacoes([], [dados.abertos[0]], [], []));
        expect(um.abertos).toEqual({ valor: '1', rotulo: 'empréstimo em aberto' });
        renderResumoOperacoes();
        expect(document.getElementById('inicio-saudacao')!.textContent).toBe('Bom dia, Marina');
        expect(valor('abertos')).toBe('2');
        expect(rotulo('abertos')).toBe('empréstimos em aberto');
        expect(valor('disponiveis')).toBe('11');
        expect(rotulo('disponiveis')).toBe('disponíveis de\u00a040');
        expect(valor('hoje')).toBe('0');
        expect(document.querySelector('.inicio-numeros')!.hasAttribute('aria-busy')).toBe(false);
    });

    it('"Em aberto": o mais antigo primeiro, responsável à frente, itens e horário', () => {
        renderResumoOperacoes();
        const linhas = lista('abertos').querySelectorAll<HTMLElement>('.inicio-linha');
        expect(linhas).toHaveLength(2);
        expect(linhas[0].dataset.inicioId).toBe('2');
        expect(linhas[0].querySelector('.inicio-linha-titulo')!.textContent).toBe('Rafael Lima');
        expect(linhas[0].querySelector('.inicio-linha-itens')!.textContent).toBe('2x USB-C 20W · 1x Tablet');
        expect(linhas[0].querySelector('.inicio-linha-tempo')!.textContent).toBe('08:10');
        expect(lista('abertos').hasAttribute('aria-busy')).toBe(false);
    });

    it('empréstimo de outro dia mostra a data; mais de cinco vira um link para Devoluções', () => {
        dados.abertos = Array.from({ length: 7 }, (_, i) => loan(i + 1, new Date(2026, 10, 10 + i, 9, 0), [[3, 1, 'Tablet']]));
        renderResumoOperacoes();
        expect(lista('abertos').querySelectorAll('.inicio-linha')).toHaveLength(5);
        expect(lista('abertos').querySelector('.inicio-linha-tempo')!.textContent).toBe('desde 10/11');
        expect(lista('abertos').querySelector('.inicio-mais')!.textContent).toBe('+2 em Devoluções');
    });

    it('convidado não vê nomes', () => {
        dados.convidado = true;
        renderResumoOperacoes();
        expect(lista('abertos').textContent).not.toContain('Rafael Lima');
        expect(lista('abertos').querySelector('.dado-restrito')).not.toBeNull();
    });

    it('"Retiradas de hoje": só as de hoje, em ordem, com a janela', () => {
        dados.agendados = [
            agendado(21, new Date(2026, 10, 18, 13, 30), new Date(2026, 10, 18, 15, 10)),
            agendado(20, new Date(2026, 10, 18, 7, 0), new Date(2026, 10, 18, 9, 0)),
            agendado(22, new Date(2026, 10, 19, 10, 0), new Date(2026, 10, 19, 11, 0))
        ];
        renderResumoOperacoes();
        const tempos = [...lista('hoje').querySelectorAll('.inicio-linha-tempo')].map((e) => e.textContent);
        expect(tempos).toEqual(['07:00–09:00', '13:30–15:10']);
        expect(valor('hoje')).toBe('2');
    });

    it('"Precisa de atenção": esgotado, estoque baixo e ocorrências abertas, com estado', () => {
        renderResumoOperacoes();
        const linhas = [...lista('atencao').querySelectorAll<HTMLElement>('.inicio-linha')].map((l) => [
            l.querySelector('.inicio-linha-titulo')!.textContent,
            l.querySelector('.inicio-linha-estado')!.textContent,
            l.querySelector<HTMLElement>('.inicio-linha-estado')!.dataset.estado
        ]);
        expect(linhas).toEqual([
            ['USB-C 20W', 'Esgotado', 'bad'],
            ['Notebook', '2 disponíveis', 'warn'],
            ['Quebrados', '1', 'bad'],
            ['Manutenção', '2', 'warn']
        ]);
    });

    it('sem pendências: estados vazios', () => {
        dados.equipamentos = [eq(1, 'Notebook', 10, 10)];
        dados.abertos = [];
        dados.ocorrencias = [];
        renderResumoOperacoes();
        expect(lista('abertos').textContent).toContain('Nenhum empréstimo em aberto');
        expect(lista('hoje').textContent).toContain('Nenhuma retirada agendada para hoje.');
        expect(lista('atencao').textContent).toContain('Estoque e equipamentos sem pendências.');
    });

    it('carga inicial: esqueleto; falha: "Indisponível no momento" sem quebrar as outras listas', () => {
        dados.status.emprestimos = 'carregando';
        dados.status.ocorrencias = 'erro';
        renderResumoOperacoes();
        expect(lista('abertos').querySelector('.inicio-esqueleto')).not.toBeNull();
        expect(lista('abertos').getAttribute('aria-busy')).toBe('true');
        expect(valor('abertos')).toBe('—');
        expect(lista('atencao').textContent).toContain('Indisponível no momento');
    });
});
