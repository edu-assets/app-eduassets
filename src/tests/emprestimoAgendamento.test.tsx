// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => localStorage.setItem('eduassets_lang', 'pt'));

const mocks = vi.hoisted(() => ({
    equipamentos: [] as unknown[],
    loans: [] as unknown[],
    addLoan: vi.fn(),
    showToast: vi.fn(),
    confirmarAcao: vi.fn(),
    criarDataHoraPicker: vi.fn(),
    criarDataAutoPicker: vi.fn()
}));

vi.mock('../core/state/equipamentoStore.js', () => ({ getEquipamentos: () => mocks.equipamentos, subscribe: () => () => undefined }));
vi.mock('../core/state/loanStore.js', () => ({
    getLoansAtivos: () => mocks.loans, getLoansAbertos: () => mocks.loans, getHistorico: () => ({ items: [] }), addLoan: mocks.addLoan,
    subscribe: () => () => undefined, subscribeHistorico: () => () => undefined
}));
vi.mock('../core/state/responsavelStore.js', () => ({ getResponsaveis: () => [{ id: 1, nome: 'Ana Souza', ativo: true }], subscribe: () => () => undefined }));
vi.mock('../core/auth/guestGate.js', () => ({ bloquearSeConvidado: () => false }));
vi.mock('../core/ui/index.js', () => ({ showToast: mocks.showToast, openModal: vi.fn() }));
vi.mock('../core/state/ocorrenciasStore.js', () => ({ getOcorrenciasPorTipo: () => [] }));
vi.mock('../core/ui/confirm.js', () => ({ confirmarAcao: mocks.confirmarAcao }));
vi.mock('../core/ui/datepicker.js', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../core/ui/datepicker.js')>()),
    criarDataHoraPicker: mocks.criarDataHoraPicker,
    criarDataAutoPicker: mocks.criarDataAutoPicker
}));

import { ApiError } from '../core/api/apiClient.js';
import { registrarComFluxo, solicitarAgendamento, verificarDisponibilidade } from '../features/emprestimo/agendamento.js';
import { adicionarItemComValidacao } from '../features/emprestimo/service.js';
import { devolucaoPrevistaImediata } from '../features/emprestimo/logic.js';
import { EmprestimoPainel } from '../features/emprestimo/EmprestimoPainel.js';
import type { LoanDraft } from '../types/index.js';

const AGORA = new Date(2026, 10, 23, 9, 0, 0, 0);
const H = 3_600_000;
const FIM_DO_DIA = new Date(2026, 10, 23, 23, 59, 0, 0);
const em = (horas: number): Date => new Date(AGORA.getTime() + horas * H);

function equipamento(id: number, modelo: string, total: number, disponivel: number) {
    return { id, modelo, categoria: { nome: 'Informática' }, quantidadeTotal: total, quantidadeQuebrada: 0, quantidadeDisponivel: disponivel };
}

function emprestimoAberto(id: number, quantidade: number, previstaH: number | null) {
    return {
        id, status: 'aberto', data: em(-1).toISOString(), dataAgendada: null,
        dataPrevistaDevolucao: previstaH === null ? null : em(previstaH).toISOString(),
        itens: [{ id: 1, nome: 'Notebook', quantidade }]
    };
}

function rascunho(quantidade: number, extra: Partial<LoanDraft> = {}): LoanDraft {
    return { aluno: 'Ana', responsavelId: '1', itens: [{ id: '1', nome: 'Notebook', quantidade }], ...extra };
}

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(AGORA);
    mocks.equipamentos = [equipamento(1, 'Notebook', 5, 5), equipamento(2, 'Cabo', 1, 0)];
    mocks.loans = [];
    mocks.confirmarAcao.mockReset();
    mocks.criarDataHoraPicker.mockReset().mockImplementation(async (_input: unknown, opcoes: { defaultDate?: Date | null }) => ({
        selectedDates: opcoes.defaultDate ? [opcoes.defaultDate] : [],
        setDate: vi.fn(),
        clear: vi.fn(),
        destroy: vi.fn()
    }));
    mocks.criarDataAutoPicker.mockReset().mockImplementation(async (input: HTMLInputElement, opcoes: { aoMudar: (data: Date | null) => void }) => {
        escolherRetirada = (data) => act(() => { input.classList.remove('input-auto'); opcoes.aoMudar(data); });
        input.value = '23/11/2026, 09:00';
        return { input, setDate: vi.fn(), destroy: vi.fn() };
    });
    mocks.addLoan.mockReset().mockResolvedValue({});
    mocks.showToast.mockReset();
});

/** What the user does in the pickup field (the calendar itself is flatpickr's). */
let escolherRetirada: (data: Date | null) => void;
const g = <T extends HTMLElement = HTMLInputElement>(id: string) => document.getElementById(id) as T;
const mudar = (id: string, value: string) => fireEvent.change(g(id), { target: { value } });

async function abrirPainel(): Promise<HTMLButtonElement> {
    render(<EmprestimoPainel />);
    await act(async () => undefined);
    return document.querySelector<HTMLButtonElement>('.registrar-emprestimo')!;
}
function preencher(quantidade = '2'): void {
    mudar('responsavel', '1');
    mudar('solicitante', 'Ana');
    mudar('equipamento', '1');
    mudar('quantidade', quantidade);
    fireEvent.click(g('btn-adicionar-item'));
}

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

describe('botão de envio: Agendar', () => {
    it('retirada automática ou até 5 min à frente: rótulo normal', async () => {
        const botao = await abrirPainel();
        expect(botao.textContent).toContain('Registrar empréstimo');

        escolherRetirada(new Date(AGORA.getTime() + 5 * 60_000));
        expect(botao.textContent).toContain('Registrar empréstimo');
        expect(botao.dataset.agendar).toBe('false');
    });

    it('retirada a mais de 5 min no futuro: "Agendar"; voltando ao presente, volta o rótulo', async () => {
        const botao = await abrirPainel();
        escolherRetirada(new Date(AGORA.getTime() + 6 * 60_000));
        expect(botao.textContent).toContain('Agendar');
        expect(botao.textContent).not.toContain('Registrar');
        expect(botao.dataset.agendar).toBe('true');
        expect(botao.querySelector('.material-symbols-outlined')?.textContent).toBe('event');

        escolherRetirada(AGORA);
        expect(botao.textContent).toContain('Registrar empréstimo');
        expect(botao.querySelector('.material-symbols-outlined')?.textContent).toBe('check');
    });

    it('acompanha o relógio: a retirada que ficou a menos de 5 min deixa de ser agendamento, sem nova edição', async () => {
        vi.useRealTimers();
        vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'], now: AGORA });
        const botao = await abrirPainel();
        const data = () => g('emprestimo-resumo-data').textContent;
        expect(data()).toBe('23/11/2026, 09:00');
        escolherRetirada(new Date(AGORA.getTime() + 6 * 60_000));
        expect(data()).toBe('23/11/2026, 09:06');
        act(() => { vi.advanceTimersByTime(90_000); });
        expect(botao.dataset.agendar).toBe('false');
        expect(data()).toBe('23/11/2026, 09:06');
        cleanup();

        await abrirPainel();
        act(() => { vi.advanceTimersByTime(60_000); });
        expect(data()).toBe('23/11/2026, 09:02');
    });

    it('durante o envio de um agendamento: rótulo "Agendar" dentro de .btn-label, botão ocupado; depois o formulário volta ao início', async () => {
        const botao = await abrirPainel();
        preencher();
        escolherRetirada(em(24));
        mudar('observacao', 'abc');
        let concluir!: (v: unknown) => void;
        mocks.addLoan.mockImplementation(() => new Promise((r) => { concluir = r; }));
        mocks.confirmarAcao.mockResolvedValueOnce({ inicio: em(24), fim: em(25) });
        await act(async () => { fireEvent.submit(g('form-emprestimo')); });
        await vi.waitFor(() => expect(botao.querySelector('.btn-label')?.textContent).toContain('Agendar'));
        expect(botao.disabled).toBe(true);
        expect(botao.classList.contains('is-loading')).toBe(true);

        await act(async () => concluir({}));
        expect(mocks.showToast).toHaveBeenCalledWith(expect.stringContaining('24/11/2026, 09:00'), 'success');
        expect(botao.classList.contains('is-sucesso')).toBe(true);
        expect(botao.disabled).toBe(false);
        expect(botao.textContent).toContain('Registrar empréstimo');
        expect(g('solicitante').value).toBe('Aluno');
        expect(g('responsavel').value).toBe('');
        expect(g('observacao').value).toBe('');
        expect(g('data-emprestimo').classList.contains('input-auto')).toBe(true);
        expect(g('itens-emprestimo-count').textContent).toBe('(0)');
    });

    it('envio recusado: mostra o erro e mantém o que foi preenchido', async () => {
        const botao = await abrirPainel();
        preencher();
        mocks.addLoan.mockRejectedValue(new Error('feedback.erro_registrar_emprestimo'));
        await act(async () => { fireEvent.submit(g('form-emprestimo')); });
        await vi.waitFor(() => expect(mocks.showToast).toHaveBeenCalledWith(expect.any(String), 'error'));
        expect(botao.disabled).toBe(false);
        expect(g('solicitante').value).toBe('Ana');
        expect(g('itens-emprestimo-count').textContent).toBe('(1)');
    });
});

describe('adicionar item: até a capacidade, com aviso', () => {
    it('acima do disponível agora mas dentro da capacidade: ok com aviso', () => {
        mocks.equipamentos = [equipamento(1, 'Notebook', 5, 2)];
        const r = adicionarItemComValidacao([], { id: '1', nome: 'Notebook', quantidade: 4 });
        expect(r.ok).toBe(true);
        expect(r.itens[0].quantidade).toBe(4);
        expect(r.aviso).toBe('Só 2 disponíveis agora.');
    });

    it('dentro do disponível agora: sem aviso', () => {
        mocks.equipamentos = [equipamento(1, 'Notebook', 5, 2)];
        const r = adicionarItemComValidacao([], { id: '1', nome: 'Notebook', quantidade: 2 });
        expect(r.ok).toBe(true);
        expect(r.aviso).toBeUndefined();
    });

    it('soma o que já estava na lista e bloqueia acima da capacidade', () => {
        mocks.equipamentos = [equipamento(1, 'Notebook', 5, 2)];
        const base = [{ id: '1', nome: 'Notebook', quantidade: 3 }];
        expect(adicionarItemComValidacao(base, { id: '1', nome: 'Notebook', quantidade: 2 }).ok).toBe(true);
        const r = adicionarItemComValidacao(base, { id: '1', nome: 'Notebook', quantidade: 3 });
        expect(r.ok).toBe(false);
        expect(r.erro).toContain('Notebook');
    });
});

describe('verificarDisponibilidade', () => {
    it('ok / insuficiente (cabe na capacidade) / além da capacidade', () => {
        mocks.loans = [emprestimoAberto(1, 4, 3)];
        mocks.equipamentos = [equipamento(1, 'Notebook', 5, 1)];
        const janela = [AGORA, FIM_DO_DIA] as const;
        expect(verificarDisponibilidade(rascunho(1).itens, ...janela, true).situacao).toBe('ok');
        const insuf = verificarDisponibilidade(rascunho(3).itens, ...janela, true);
        expect(insuf.situacao).toBe('insuficiente');
        expect(insuf.itensFaltantes[0]).toMatchObject({ nome: 'Notebook', solicitado: 3, disponivel: 1 });
        expect(verificarDisponibilidade(rascunho(6).itens, ...janela, true).situacao).toBe('alem_capacidade');
    });
});

/** Entrada de retirada imediata: devolução prevista = fim do dia, sem retirada. */
const imediata = (quantidade = 3) => ({
    dados: rascunho(quantidade, { dataPrevistaDevolucaoISO: FIM_DO_DIA.toISOString() }),
    inicioFuturo: null
});

let conteudoModal = '';

/** Simula o modal: abre (aoAbrir, criando os dois pickers) e devolve a janela dada (null = cancelou). */
function simularModal(janela: { inicio: Date; fim: Date } | null) {
    mocks.confirmarAcao.mockImplementationOnce(async (opcoes) => {
        const { container } = render(opcoes.conteudo.elemento);
        conteudoModal = container.innerHTML;
        opcoes.conteudo.aoAbrir(container);
        await vi.waitFor(() => expect(mocks.criarDataHoraPicker).toHaveBeenCalledTimes(2));
        return janela;
    });
}

describe('formulário sem "Devolução prevista"', () => {
    it('o painel de empréstimo não tem o campo', async () => {
        await abrirPainel();
        expect(document.body.innerHTML).not.toContain('devolucao-prevista-emprestimo');
    });

    it('devolução prevista imediata = 23:59 do dia local', () => {
        expect(devolucaoPrevistaImediata(AGORA).getTime()).toBe(FIM_DO_DIA.getTime());
    });

    it('envio imediato leva o fim do dia como prevista, sem modal', async () => {
        await abrirPainel();
        preencher();
        await act(async () => { fireEvent.submit(g('form-emprestimo')); });
        await vi.waitFor(() => expect(mocks.addLoan).toHaveBeenCalledTimes(1));
        const enviado = mocks.addLoan.mock.calls[0][0] as LoanDraft;
        expect(enviado.dataPrevistaDevolucaoISO).toBe(FIM_DO_DIA.toISOString());
        expect(enviado.dataRetiradaISO).toBeUndefined();
        expect(enviado).toMatchObject({ aluno: 'Ana', responsavelId: '1', itens: [{ id: '1', nome: 'Notebook', quantidade: 2 }] });
        expect(mocks.confirmarAcao).not.toHaveBeenCalled();
    });

    it('registrarComFluxo imediato com estoque: envia direto, sem modal', async () => {
        const enviar = vi.fn(async () => undefined);
        const r = await registrarComFluxo(imediata(2), enviar);
        expect(mocks.confirmarAcao).not.toHaveBeenCalled();
        expect(enviar).toHaveBeenCalledWith(expect.objectContaining({ dataPrevistaDevolucaoISO: FIM_DO_DIA.toISOString() }));
        expect(r.tipo === 'registrado' && r.agendado).toBe(false);
    });
});

describe('modal único: retirada futura', () => {
    const inicio = em(24);
    const entrada = () => ({ dados: rascunho(2, { dataRetiradaISO: inicio.toISOString(), dataPrevistaDevolucaoISO: FIM_DO_DIA.toISOString() }), inicioFuturo: inicio });

    it('abre com o início escolhido, fim = início + 1 h, aviso e itens; confirmar agenda na janela do modal', async () => {
        const escolhida = { inicio: em(25), fim: em(27) };
        simularModal(escolhida);
        const enviar = vi.fn(async () => undefined);
        const r = await registrarComFluxo(entrada(), enviar);

        const opcoes = mocks.confirmarAcao.mock.calls[0][0];
        expect(opcoes.titulo).toBe('Gostaria de agendar o uso desses equipamentos?');
        expect(opcoes.rotuloConfirmar).toBe('emprestimo.agendar');
        expect(conteudoModal).toContain('modal-callout-info');
        expect(conteudoModal).toContain('Os equipamentos ficarão reservados para este horário.');
        expect(conteudoModal).toContain('2x Notebook');
        const [pInicio, pFim] = mocks.criarDataHoraPicker.mock.calls.map((c) => c[1].defaultDate as Date);
        expect(pInicio.getTime()).toBe(inicio.getTime());
        expect(pFim.getTime()).toBe(inicio.getTime() + H);

        expect(enviar).toHaveBeenCalledTimes(1);
        expect(enviar).toHaveBeenCalledWith(expect.objectContaining({ dataRetiradaISO: escolhida.inicio.toISOString(), dataPrevistaDevolucaoISO: escolhida.fim.toISOString() }));
        expect(r).toEqual({ tipo: 'registrado', agendado: true, inicio: escolhida.inicio });
    });

    it('cancelar volta ao formulário sem enviar nada', async () => {
        simularModal(null);
        const enviar = vi.fn();
        expect(await registrarComFluxo(entrada(), enviar)).toEqual({ tipo: 'cancelado' });
        expect(enviar).not.toHaveBeenCalled();
    });

    it('sem unidades na janela: o mesmo modal, com o título de estoque', async () => {
        mocks.equipamentos = [equipamento(1, 'Notebook', 5, 1)];
        mocks.loans = [emprestimoAberto(1, 4, 30)];
        simularModal(null);
        await registrarComFluxo({ dados: rascunho(3, { dataRetiradaISO: em(1).toISOString() }), inicioFuturo: em(1) }, vi.fn());
        expect(mocks.confirmarAcao).toHaveBeenCalledTimes(1);
        expect(mocks.confirmarAcao.mock.calls[0][0].titulo).toContain('não está disponível');
    });
});

describe('modal único: indisponível agora', () => {
    // 4 de 5 notebooks estão fora até daqui a 3 h; o pedido de 3 não cabe agora, mas cabe na capacidade.
    beforeEach(() => {
        mocks.equipamentos = [equipamento(1, 'Notebook', 5, 1)];
        mocks.loans = [emprestimoAberto(1, 4, 3)];
    });

    it('pela checagem do cliente: título de estoque, início sugerido, fim +1 h, agenda na janela escolhida', async () => {
        const escolhida = { inicio: em(3), fim: em(4) };
        simularModal(escolhida);
        const enviar = vi.fn(async () => undefined);
        const r = await registrarComFluxo(imediata(), enviar);

        const opcoes = mocks.confirmarAcao.mock.calls[0][0];
        expect(opcoes.titulo).toBe('O número de equipamentos solicitado não está disponível. Gostaria de realizar um agendamento?');
        expect(opcoes.variante).toBe('warning');
        expect(conteudoModal).toContain('modal-callout-info');
        expect(mocks.criarDataHoraPicker.mock.calls[0][1].defaultDate.getTime()).toBe(em(3).getTime());
        expect(mocks.criarDataHoraPicker.mock.calls[1][1].defaultDate.getTime()).toBe(em(4).getTime());
        expect(enviar).toHaveBeenCalledWith(expect.objectContaining({
            dataRetiradaISO: escolhida.inicio.toISOString(), dataPrevistaDevolucaoISO: escolhida.fim.toISOString()
        }));
        expect(r).toEqual({ tipo: 'registrado', agendado: true, inicio: escolhida.inicio });
    });

    it('cancelar não envia nada', async () => {
        simularModal(null);
        const enviar = vi.fn();
        expect(await registrarComFluxo(imediata(), enviar)).toEqual({ tipo: 'cancelado' });
        expect(enviar).not.toHaveBeenCalled();
    });

    it('além da capacidade: erro (toast), sem modal e sem envio', async () => {
        const enviar = vi.fn();
        const r = await registrarComFluxo(imediata(6), enviar);
        expect(r.tipo).toBe('erro');
        expect(r.tipo === 'erro' && r.mensagem).toContain('Notebook');
        expect(mocks.confirmarAcao).not.toHaveBeenCalled();
        expect(enviar).not.toHaveBeenCalled();
    });

    it('pelo servidor: EstoqueInsuficiente agendavel abre o mesmo modal com proximoHorarioLivre e reenvia', async () => {
        mocks.equipamentos = [equipamento(1, 'Notebook', 5, 5)]; // o cliente achava que estava livre
        mocks.loans = [];
        const sugerido = em(5);
        const recusa = new ApiError('Estoque insuficiente', 400, {
            erro: 'backend.emprestimos.estoque_insuficiente', itens: [], agendavel: true, proximoHorarioLivre: sugerido.toISOString()
        });
        const enviar = vi.fn().mockRejectedValueOnce(recusa).mockResolvedValueOnce(undefined);
        const escolhida = { inicio: sugerido, fim: new Date(sugerido.getTime() + H) };
        simularModal(escolhida);

        const r = await registrarComFluxo(imediata(2), enviar);

        expect(mocks.confirmarAcao.mock.calls[0][0].titulo).toContain('não está disponível');
        expect(enviar).toHaveBeenCalledTimes(2);
        expect(mocks.criarDataHoraPicker.mock.calls[0][1].defaultDate.getTime()).toBe(sugerido.getTime());
        expect(enviar.mock.calls[1][0]).toMatchObject({ dataRetiradaISO: escolhida.inicio.toISOString() });
        expect(r).toMatchObject({ tipo: 'registrado', agendado: true });
    });

    it('servidor agendavel sem proximoHorarioLivre: campos vazios', async () => {
        mocks.equipamentos = [equipamento(1, 'Notebook', 5, 5)];
        mocks.loans = [];
        const recusa = new ApiError('x', 400, { itens: [], agendavel: true, proximoHorarioLivre: null });
        simularModal(null);
        await registrarComFluxo(imediata(2), vi.fn().mockRejectedValueOnce(recusa));
        expect(mocks.criarDataHoraPicker.mock.calls[0][1].defaultDate).toBeNull();
        expect(mocks.criarDataHoraPicker.mock.calls[1][1].defaultDate).toBeNull();
    });

    it('servidor recusa sem agendavel: vira erro, sem modal', async () => {
        mocks.equipamentos = [equipamento(1, 'Notebook', 5, 5)];
        mocks.loans = [];
        const recusa = new ApiError('Estoque insuficiente', 400, {
            itens: [{ equipamentoId: 1, nome: 'Notebook', categoria: 'x', solicitado: 9, disponivel: 5 }], agendavel: false
        });
        const r = await registrarComFluxo(imediata(2), vi.fn().mockRejectedValue(recusa));
        expect(r.tipo).toBe('erro');
        expect(mocks.confirmarAcao).not.toHaveBeenCalled();
    });
});

describe('validação do modal de agendamento', () => {
    it('edição: quantidade vazia, zero ou quebrada não vira 1 em silêncio', async () => {
        mocks.criarDataHoraPicker.mockReset();
        mocks.criarDataHoraPicker.mockResolvedValueOnce({ selectedDates: [em(2)], setDate: vi.fn(), destroy: vi.fn() })
            .mockResolvedValueOnce({ selectedDates: [em(3)], setDate: vi.fn(), destroy: vi.fn() });
        let conteudo!: { elemento: ReactElement; aoAbrir(c: HTMLElement): void; validar(c: HTMLElement): boolean; coletar(c: HTMLElement): { itens: { quantidade: number }[] } };
        mocks.confirmarAcao.mockImplementationOnce((opcoes) => { conteudo = opcoes.conteudo; return new Promise(() => undefined); });
        void solicitarAgendamento('edicao', em(2), rascunho(20).itens, undefined, 5);
        const c = render(conteudo.elemento).container;
        await act(async () => { conteudo.aoAbrir(c); });
        const campo = c.querySelector<HTMLInputElement>('.devolucao-qtd-input')!;
        for (const valor of ['', '0', '1.5']) {
            fireEvent.change(campo, { target: { value: valor } });
            expect(conteudo.validar(c)).toBe(false);
            expect(document.querySelector('.field-error__text')!.textContent).toContain('inteiro maior que zero');
        }
        fireEvent.change(campo, { target: { value: '7' } });
        expect(conteudo.validar(c)).toBe(true);
        expect(conteudo.coletar(c).itens[0]!.quantidade).toBe(7);
    });

    it('exige início entre agora+5min e agora+15d e fim depois do início; erros mantêm o modal aberto', async () => {
        mocks.criarDataHoraPicker.mockReset();
        let validar!: (c: HTMLElement) => boolean;
        let c!: HTMLElement;
        mocks.confirmarAcao.mockImplementationOnce((opcoes) => {
            validar = opcoes.conteudo.validar;
            c = render(opcoes.conteudo.elemento).container;
            opcoes.conteudo.aoAbrir(c);
            return new Promise(() => undefined);
        });
        const pickers: Array<{ selectedDates: Date[] }> = [];
        mocks.criarDataHoraPicker.mockImplementation(async () => {
            const p = { selectedDates: [] as Date[], setDate: vi.fn(), destroy: vi.fn() };
            pickers.push(p);
            return p;
        });
        void solicitarAgendamento('indisponivel', null, rascunho(1).itens);
        await vi.waitFor(() => expect(pickers).toHaveLength(2));
        await Promise.resolve();
        await Promise.resolve();
        const [pInicio, pFim] = pickers;

        expect(validar(c)).toBe(false); // vazio
        expect(document.getElementById('agendamento-inicio-field-error')?.textContent).toContain('Informe o início');

        pInicio.selectedDates = [em(0)];
        pFim.selectedDates = [em(2)];
        expect(validar(c)).toBe(false);
        expect(document.getElementById('agendamento-inicio-field-error')?.textContent).toContain('5 minutos');

        pInicio.selectedDates = [em(24 * 16)];
        pFim.selectedDates = [em(24 * 16 + 1)];
        expect(validar(c)).toBe(false);
        expect(document.getElementById('agendamento-inicio-field-error')?.textContent).toContain('15 dias');

        pInicio.selectedDates = [em(2)];
        pFim.selectedDates = [em(2)];
        expect(validar(c)).toBe(false);
        expect(document.getElementById('agendamento-fim-field-error')?.textContent).toContain('depois do início');

        pFim.selectedDates = [em(2 + 24 * 15 + 1)];
        expect(validar(c)).toBe(false);
        expect(document.getElementById('agendamento-fim-field-error')?.textContent).toContain('15 dias');

        pFim.selectedDates = [em(3)];
        expect(validar(c)).toBe(true);
    });
});
