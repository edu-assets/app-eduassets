// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Equipamento, LoanUI } from '../types/index.js';

type Sessao = { autenticado: boolean; usuario: { id: number } | null };
const m = vi.hoisted(() => ({
    abertos: [] as unknown[], agendados: [] as unknown[], avisar: new Set<() => void>(),
    sessao: new Set<(s: unknown) => void>(), usuario: null as unknown, convidado: false,
    carga: 'pronto', avisarCarga: new Set<() => void>(), tentarNovamente: vi.fn(),
    showToast: vi.fn(), returnLoan: vi.fn(), returnLoans: vi.fn(), reopenLoan: vi.fn(), updateLoan: vi.fn(), estenderPrazo: vi.fn(), resolverExpirado: vi.fn(), corrigirDados: vi.fn(), editarAgendamento: vi.fn(),
    atualizarAgora: vi.fn(), navegarPara: vi.fn(), bloquear: vi.fn(() => false), empilhado: false,
    picker: { selectedDates: [] as Date[], config: { dateFormat: '' }, formatDate: () => '12/12/2026, 10:05', destroy: vi.fn(), open: vi.fn(), clear: vi.fn() },
    definirAgora: vi.fn(), escolherHora: (_d: Date): void => undefined
}));
const assinar = vi.hoisted(() => <T,>(lista: Set<T>) => (cb: T) => { lista.add(cb); return () => { lista.delete(cb); }; });

vi.mock('../core/state/authStore.js', () => ({
    getUsuario: () => m.usuario, isAutenticado: () => m.usuario !== null, isAcessoConvidadoAutorizado: () => m.convidado, subscribe: assinar(m.sessao)
}));
vi.mock('../core/state/loanStore.js', () => ({
    getLoansAbertos: () => m.abertos, getAgendamentos: () => m.agendados, subscribe: assinar(m.avisar),
    returnLoan: m.returnLoan, returnLoans: m.returnLoans, reopenLoan: m.reopenLoan, updateLoan: m.updateLoan, estenderPrazo: m.estenderPrazo, resolverExpirado: m.resolverExpirado,
    corrigirDados: m.corrigirDados, getLoansAtivos: () => [...m.abertos, ...m.agendados], editarAgendamento: m.editarAgendamento
}));
vi.mock('../core/state/ocorrenciasStore.js', () => ({ getOcorrencias: () => [], getOcorrenciasPorTipo: () => [] }));
vi.mock('../core/state/responsavelStore.js', () => ({ getResponsaveis: () => [{ id: 1, nome: 'Resp 1', ativo: true }, { id: 2, nome: 'Bia', ativo: true }, { id: 3, nome: 'Fora', ativo: false }] }));
vi.mock('../core/state/equipamentoStore.js', () => ({
    getEquipamentos: () => [
        { id: 1, modelo: 'Notebook', categoria: { nome: 'Informática' }, quantidadeDisponivel: 3 },
        { id: 2, modelo: 'Projetor', categoria: { nome: 'Vídeo' }, quantidadeDisponivel: 1 },
        { id: 3, modelo: 'Antigo', categoria: { nome: 'Vídeo' }, quantidadeDisponivel: 9, ativo: false }
    ] as Equipamento[],
    subscribe: () => () => undefined
}));
vi.mock('../core/state/loadStatus.js', () => ({ getLoadStatus: () => ({ status: m.carga }), subscribeLoadStatus: assinar(m.avisarCarga), tentarNovamente: m.tentarNovamente }));
vi.mock('../core/state/liveSync.js', () => ({ atualizarAgora: m.atualizarAgora }));
vi.mock('../core/layout/navigation.js', () => ({ navegarPara: m.navegarPara }));
vi.mock('../core/auth/guestGate.js', () => ({ bloquearSeConvidado: m.bloquear }));
vi.mock('../core/api/apiClient.js', async (original) => ({ ...await original<object>(), obterGradeHoraria: async () => null }));
vi.mock('../core/ui/datepicker.js', async (original) => ({
    ...await original<object>(), definirAgora: m.definirAgora, criarDataAutoPicker: async () => m.picker, criarDataHoraPicker: async (_input: HTMLElement, opcoes: { aoMudar: (d: Date) => void }) => { m.escolherHora = opcoes.aoMudar; return m.picker; }
}));
vi.mock('../core/ui/toast.js', () => ({ showToast: m.showToast }));

import { Confirmacao } from '../core/ui/confirm.js';
import { carregarIngles, definirIdioma } from '../core/state/i18nStore.js';
import { DevolucaoPainel } from '../features/devolucao/DevolucaoPainel.js';
import { DURACAO_DESFAZER_MS } from '../features/devolucao/ConfirmarDevolucao.js';
import { CartaoEmprestimo } from '../features/devolucao/Cartoes.js';

beforeAll(carregarIngles);

const HORA = 3_600_000;
const daqui = (horas: number) => new Date(Date.now() + horas * HORA);
function loan(id: number, extra: Partial<LoanUI> = {}): LoanUI {
    return { id, numero: id, aluno: `Aluno ${id}`, responsavel: `Resp ${id}`, responsavelId: 1, status: 'aberto', data: daqui(-1).toISOString(), dataAgendada: null,
        dataPrevistaDevolucao: null, dataDevolucao: null, observacao: '', createdAt: daqui(-10 + id), itens: [{ id: 1, nome: 'Notebook', quantidade: 2 }], ...extra } as LoanUI;
}
const expirado = (id: number) => loan(id, { status: 'agendado', dataAgendada: daqui(-3).toISOString(), dataPrevistaDevolucao: daqui(-2).toISOString() });

const $ = <T extends HTMLElement = HTMLElement>(seletor: string) => document.querySelector<T>(seletor)!;
const g = <T extends HTMLElement = HTMLInputElement>(id: string) => document.getElementById(id) as T;
const ids = () => [...document.querySelectorAll<HTMLElement>('.devolucao-item')].map((c) => Number(c.dataset.id));
const cartao = (id: number) => $(`.devolucao-item[data-id="${id}"]`);
const clicar = (seletor: string) => fireEvent.click($(seletor));
const digitar = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } });
const notificar = () => act(() => m.avisar.forEach((cb) => cb()));
const detalhe = () => $('.devolucao-detalhe-painel');
const aberto = (id: string) => g(id).classList.contains('active');
const confirmarDialogo = () => act(async () => { g('confirmar-exclusao-btn').click(); });

beforeEach(async () => {
    vi.clearAllMocks();
    m.bloquear.mockReturnValue(false);
    definirIdioma('pt');
    Object.assign(m, { usuario: { id: 1, nivelAcesso: 'ADMINISTRADOR' }, convidado: false, carga: 'pronto', empilhado: false, abertos: [loan(1), loan(2)], agendados: [] });
    m.picker.selectedDates = [];
    window.matchMedia = ((q: string) => ({ matches: q.includes('max-width') && m.empilhado, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia;
    render(<><section id="panel-devolucao"><DevolucaoPainel /></section><Confirmacao /></>);
    await act(async () => {});
});
afterEach(cleanup);

describe('Devoluções: lista, busca e ordem', () => {
    it('sorts by a pressed-button group; the labels follow the tab', () => {
        const grupo = g('devolucao-ordem');
        const botao = (ordem: string) => $(`[data-ordem="${ordem}"]`);
        expect(grupo.getAttribute('role')).toBe('group');
        expect(ids()).toEqual([1, 2]);
        expect(botao('antigos').getAttribute('aria-pressed')).toBe('true');
        fireEvent.click(botao('recentes'));
        expect(ids()).toEqual([2, 1]);
        expect(document.activeElement).toBe(botao('recentes'));
        expect(botao('recentes').getAttribute('aria-pressed')).toBe('true');
        expect(botao('antigos').getAttribute('aria-pressed')).toBe('false');
        expect(botao('antigos').textContent).toContain('Mais antigos');
        clicar('#devolucao-tab-agendamentos');
        expect(botao('antigos').textContent).toContain('Mais próximos primeiro');
        expect($('.panel-subtitle').textContent).toBe('Retiradas marcadas para os próximos dias.');
    });

    it('tells "nothing open" from "nothing found", escapes the search and gives the focus back when it is cleared', () => {
        digitar(g('devolucao-busca'), '<i>');
        const vazio = $('[data-estado-vazio="sem-resultados"]');
        expect(vazio.textContent).toContain('<i>');
        expect(vazio.querySelector('i')).toBeNull();
        clicar('[data-limpar-busca]');
        expect(ids()).toEqual([1, 2]);
        expect(g('devolucao-busca').value).toBe('');
        expect(document.activeElement).toBe(g('devolucao-busca'));
        m.abertos = [];
        notificar();
        expect($('.devolucao-vazia')).not.toBeNull();
        expect($('[data-limpar-busca]')).toBeNull();
    });

    it('a new session clears the search and goes back to the first tab', () => {
        digitar(g('devolucao-busca'), 'x');
        clicar('#devolucao-tab-agendamentos');
        m.usuario = null;
        act(() => m.sessao.forEach((cb) => cb({ autenticado: false, usuario: null } satisfies Sessao)));
        expect(g('devolucao-busca').value).toBe('');
        expect(g('devolucao-tab-andamento').getAttribute('aria-selected')).toBe('true');
    });

    it('first load: skeleton and aria-busy; failure: message with retry', () => {
        m.carga = 'carregando';
        act(() => m.avisarCarga.forEach((cb) => cb()));
        expect(document.querySelectorAll('.skeleton-linha')).toHaveLength(5);
        expect(g('lista-devolucoes-items').getAttribute('aria-busy')).toBe('true');
        m.carga = 'erro';
        act(() => m.avisarCarga.forEach((cb) => cb()));
        expect(g('lista-devolucoes-items').hasAttribute('aria-busy')).toBe(false);
        clicar('[data-load-retry]');
        expect(m.tentarNovamente).toHaveBeenCalledWith('emprestimos');
    });

    it('follows the language on screen', () => {
        act(() => definirIdioma('en'));
        expect(g('devolucao-tab-andamento').textContent).not.toContain('Em andamento');
        expect($('.devolver-btn').textContent).not.toBe('Devolver');
    });

    it("another teacher's loan shows only its state, and the guest never gets a name", () => {
        const restrito = renderToStaticMarkup(<CartaoEmprestimo loan={loan(5, { restrito: true })} />);
        expect(restrito).toContain('Em uso');
        expect(restrito).not.toContain('Resp 5');
        expect(restrito).not.toContain('Aluno 5');
        expect(restrito).not.toContain('<button');
        m.convidado = true;
        expect(renderToStaticMarkup(<CartaoEmprestimo loan={loan(5)} />).replace(/aria-label="[^"]*"/g, '')).not.toContain('Resp 5');
    });
});

describe('Devoluções: detalhe', () => {
    it('the focusable card opens it by click, Enter or Space, without nesting a button role; its own controls do not', () => {
        const card = cartao(1);
        expect([card.getAttribute('tabindex'), card.getAttribute('role'), card.querySelector('.detalhes-btn')]).toEqual(['0', null, null]);
        fireEvent.click(card.querySelector('.lote-checkbox')!);
        fireEvent.keyDown(card.querySelector('.devolver-btn')!, { key: 'Enter' });
        expect(detalhe().classList.contains('is-vazio')).toBe(true);
        fireEvent.click(card.querySelector('.devolucao-col-resp')!);
        expect(g('detalhe-emprestimo-resp').textContent).toBe('Resp 1');
        expect(card.classList.contains('selected')).toBe(true);
        expect(fireEvent.keyDown(cartao(2), { key: 'Enter' })).toBe(false);
        expect(g('detalhe-emprestimo-resp').textContent).toBe('Resp 2');
        clicar('#btn-detalhe-fechar');
        expect(detalhe().classList.contains('is-vazio')).toBe(true);
        expect(fireEvent.keyDown(cartao(1), { key: ' ' })).toBe(false);
        expect(g('detalhe-emprestimo-resp').textContent).toBe('Resp 1');
    });

    it('closes when the loan leaves the list, and stays closed when it comes back', () => {
        fireEvent.click(cartao(1));
        digitar(g('devolucao-busca'), 'Resp 2');
        expect(detalhe().classList.contains('is-vazio')).toBe(true);
        digitar(g('devolucao-busca'), '');
        expect(detalhe().classList.contains('is-vazio')).toBe(true);
    });

    it('stacked layout: opens over the list; Escape and the backdrop close it; a wider window only drops the overlay', () => {
        const aberto1 = () => [detalhe().classList.contains('mobile-aberto'), g('devolucao-detalhe-backdrop').classList.contains('active')];
        fireEvent.click(cartao(1));
        expect(aberto1()).toEqual([false, false]);
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(detalhe().classList.contains('is-vazio')).toBe(false);

        m.empilhado = true;
        fireEvent.click(cartao(1));
        expect(aberto1()).toEqual([true, true]);
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(detalhe().classList.contains('is-vazio')).toBe(true);
        fireEvent.click(cartao(1));
        clicar('#devolucao-detalhe-backdrop');
        expect(detalhe().classList.contains('is-vazio')).toBe(true);
        fireEvent.click(cartao(1));
        m.empilhado = false;
        fireEvent(window, new Event('resize'));
        expect(aberto1()).toEqual([false, false]);
        expect(detalhe().classList.contains('is-vazio')).toBe(false);
    });

    it('says how much of a partly returned loan is back, live', () => {
        fireEvent.click(cartao(1));
        expect(g('detalhe-parcial-aviso').classList.contains('is-hidden')).toBe(true);
        m.abertos = [loan(1, { itens: [{ id: 1, nome: 'Notebook', quantidade: 2, devolvida: 1 }] }), loan(2)];
        notificar();
        expect(g('detalhe-parcial-aviso').classList.contains('is-hidden')).toBe(false);
        expect($('[data-parcial-texto]').textContent).toBe('1 de 2 unidades já voltaram. Faltam 1 para fechar o empréstimo.');
        expect($('.detalhe-item-devolvidos').textContent).toBe('1 de 2 devolvidos');
    });

    it('edits the items: quantity within the stock, add, remove, save; a store update keeps the draft', async () => {
        fireEvent.click(cartao(1));
        clicar('#btn-detalhe-editar');
        expect(detalhe().classList.contains('is-editando')).toBe(true);
        const qtd = () => $<HTMLInputElement>('.detalhe-item-qtd');
        digitar(qtd(), '5');
        expect(qtd().value).toBe('5');
        // 3 on the shelf + 2 already with this loan.
        digitar(qtd(), '6');
        expect(m.showToast).toHaveBeenCalledWith(expect.stringContaining('5'), 'warning');
        expect(qtd().value).toBe('5');
        digitar(qtd(), '');
        expect(qtd().value).toBe('1');
        notificar();
        expect(qtd().value).toBe('1');

        clicar('#btn-detalhe-adicionar-item');
        expect(g('detalhe-equipamento-field-error').textContent).toContain('Selecione um equipamento');
        expect([...g<HTMLSelectElement>('detalhe-equipamento').options].map((o) => o.value)).toEqual(['', '1', '2']);
        digitar(g('detalhe-equipamento'), '2');
        clicar('#btn-detalhe-adicionar-item');
        expect(g('detalhe-equipamento-field-error')).toBeNull();
        expect(g('detalhe-itens-contagem').textContent).toBe('(2)');
        expect(g<HTMLSelectElement>('detalhe-equipamento').value).toBe('');
        clicar('.detalhe-item-remover[data-id="1"]');
        expect(g('detalhe-itens-contagem').textContent).toBe('(1)');

        m.updateLoan.mockRejectedValueOnce(new Error('feedback.erro_atualizar_emprestimo'));
        await act(async () => { g('btn-detalhe-salvar').click(); });
        expect(m.showToast).toHaveBeenLastCalledWith(expect.any(String), 'error');
        expect(detalhe().classList.contains('is-editando')).toBe(true);
        await act(async () => { g('btn-detalhe-salvar').click(); });
        expect(m.updateLoan).toHaveBeenLastCalledWith(1, { itens: [{ id: '2', nome: 'Projetor — Vídeo', quantidade: 1 }] });
        expect(detalhe().classList.contains('is-editando')).toBe(false);
    });

    it('canceling the edit brings the items back; saving with no item says why', async () => {
        fireEvent.click(cartao(1));
        clicar('#btn-detalhe-editar');
        clicar('.detalhe-item-remover');
        await act(async () => { g('btn-detalhe-salvar').click(); });
        expect(m.showToast).toHaveBeenLastCalledWith('O empréstimo precisa ter ao menos um equipamento.', 'error');
        expect(m.updateLoan).not.toHaveBeenCalled();
        clicar('#btn-detalhe-cancelar');
        expect(g('detalhe-emprestimo-lista').textContent).toContain('2x Notebook');
    });

    it('"Devolver com problema" opens the return with a unit to describe, and no undo afterwards', async () => {
        fireEvent.click(cartao(1));
        clicar('#btn-detalhe-registrar-problema');
        expect(aberto('modal-confirmar-devolucao')).toBe(true);
        expect(g<HTMLSelectElement>('problema-1-equipamento').value).toBe('1');
        await act(async () => { g('btn-confirmar-devolucao').click(); });
        expect(g('problema-1-problema').getAttribute('aria-invalid')).toBe('true');
        expect(m.returnLoan).not.toHaveBeenCalled();

        digitar(g('problema-1-problema'), 'tela');
        digitar(g('problema-1-numero'), ' NB-9 ');
        clicar('#btn-devolucao-problema');
        digitar(g('problema-2-problema'), 'cabo');
        digitar(g('devolucao-qtd-1'), '1');
        await act(async () => { g('btn-confirmar-devolucao').click(); });
        // Two units with a problem, one coming back.
        expect(g('problema-2-equipamento').getAttribute('aria-invalid')).toBe('true');
        clicar('.devolucao-problema:nth-of-type(2) .item-emprestimo-remover');

        m.returnLoan.mockResolvedValue({ status: 'ABERTO', itens: [{ quantidade: 2, quantidadeDevolvida: 1 }], devolvidosAgora: [], ocorrencias: [{ id: 9, agendamentosAfetados: [
            { id: 4, solicitanteNome: null, dataAgendada: '2026-12-16T12:00:00Z', dataPrevistaDevolucao: null }] }] });
        await act(async () => { g('btn-confirmar-devolucao').click(); });
        expect(m.returnLoan).toHaveBeenCalledWith(1, undefined, [{ equipamentoId: 1, quantidade: 1 }],
            [{ equipamentoId: 1, tipo: 'QUEBRADO', numero: 'NB-9', problema: 'tela', descricao: '—' }]);
        expect(m.showToast.mock.calls.at(-1)![2]).toBeUndefined();
        expect(g('modal-confirmar-exclusao').textContent).toContain('Reserva de outra pessoa');
    });

    it('the pencil corrects who answers for the loan, and sends only what changed', async () => {
        fireEvent.click(cartao(1));
        clicar('#btn-detalhe-editar-dados');
        const resp = g<HTMLSelectElement>('editar-dados-responsavel');
        expect([...resp.options].map((o) => o.text)).toEqual(['Bia', 'Resp 1']);
        digitar(g('editar-dados-solicitante'), ' ');
        await confirmarDialogo();
        expect(g('editar-dados-solicitante').getAttribute('aria-invalid')).toBe('true');
        digitar(g('editar-dados-solicitante'), 'Aluno 1');
        digitar(resp, '2');
        await confirmarDialogo();
        expect(m.corrigirDados).toHaveBeenCalledWith(1, { responsavelId: 2 });
    });

    it('a teacher edits only the note; after 24 h an editor sees no pencil', async () => {
        m.usuario = { id: 3, nivelAcesso: 'EDITOR', responsavelId: 1 };
        m.abertos = [loan(1), loan(2, { createdAt: daqui(-30), data: daqui(-30).toISOString() })];
        notificar();
        fireEvent.click(cartao(1));
        clicar('#btn-detalhe-editar-dados');
        expect(g('editar-dados-solicitante')).toBeNull();
        digitar(g('editar-dados-observacao'), 'tela riscada');
        await confirmarDialogo();
        expect(m.corrigirDados).toHaveBeenCalledWith(1, { observacao: 'tela riscada' });
        fireEvent.click(cartao(2));
        expect(g('btn-detalhe-editar-dados')).toBeNull();
    });

    it('"Estender prazo" asks for a time and sends it', async () => {
        fireEvent.click(cartao(1));
        await act(async () => { g('btn-detalhe-estender').click(); });
        // No school timetable: only "Outro horário" applies, and it is required.
        await confirmarDialogo();
        expect($('.prazo-aulas-outro .field-error')).not.toBeNull();
        expect(m.estenderPrazo).not.toHaveBeenCalled();
        clicar('#confirmar-exclusao-cancelar');
        expect(aberto('modal-confirmar-exclusao')).toBe(false);

        await act(async () => { g('btn-detalhe-estender').click(); });
        const novo = daqui(5);
        act(() => m.escolherHora(novo));
        m.estenderPrazo.mockResolvedValue({});
        await confirmarDialogo();
        expect(m.estenderPrazo).toHaveBeenCalledWith(1, novo.toISOString());
        expect(m.showToast).toHaveBeenLastCalledWith(expect.any(String), 'success');
        expect(detalhe().classList.contains('is-vazio')).toBe(false);
    });
});

describe('Devoluções: confirmar devolução', () => {
    const duplo = () => loan(1, { itens: [{ id: 1, nome: 'Notebook', quantidade: 28, devolvida: 10 }, { id: 2, nome: 'Projetor', quantidade: 4 }] });
    const abrir = () => fireEvent.click(cartao(1).querySelector('.devolver-btn')!);
    const enviar = () => act(async () => { g('btn-confirmar-devolucao').click(); });
    beforeEach(() => { m.abertos = [duplo(), loan(2)]; notificar(); });

    it('full return: starts with everything pending, now; the toast shows the recorded time and undoes it', async () => {
        abrir();
        expect(aberto('modal-confirmar-devolucao')).toBe(true);
        expect(m.definirAgora).toHaveBeenCalled();
        expect([g('devolucao-qtd-1').value, g('devolucao-qtd-1').max, g('devolucao-qtd-2').value]).toEqual(['18', '18', '4']);
        expect($('[data-summary="responsavel"]').textContent).toBe('Resp 1');
        expect($('[data-summary="itens-lista"]').textContent).toContain('18 de 28x Notebook');
        expect(g('modal-devolucao-aviso-total').classList.contains('is-hidden')).toBe(false);
        expect(g('modal-devolucao-aviso-parcial').classList.contains('is-hidden')).toBe(true);

        m.returnLoan.mockResolvedValue({ status: 'DEVOLVIDO', dataDevolucao: '2026-12-12T10:05:00Z', devolvidosAgora: [{ equipamentoId: 1, quantidade: 18 }] });
        await enviar();
        expect(m.returnLoan).toHaveBeenCalledWith(1, undefined, undefined, []);
        expect(aberto('modal-confirmar-devolucao')).toBe(false);
        const [texto, tipo, opcoes] = m.showToast.mock.calls.at(-1)!;
        expect(texto).toContain('12/12/2026, 10:05');
        expect([tipo, opcoes.duration]).toEqual(['success', DURACAO_DESFAZER_MS]);
        await act(async () => { opcoes.acao.aoClicar(); });
        expect(m.reopenLoan).toHaveBeenCalledWith(1, [{ equipamentoId: 1, quantidade: 18 }]);
        expect(m.showToast.mock.calls.at(-1)![1]).toBe('success');
        m.reopenLoan.mockRejectedValueOnce(new Error('x'));
        await act(async () => { opcoes.acao.aoClicar(); });
        expect(m.showToast.mock.calls.at(-1)![1]).toBe('error');
        expect(m.atualizarAgora).toHaveBeenCalled();
    });

    it('partial return: sends only what came back and tells how many units are still out', async () => {
        abrir();
        digitar(g('devolucao-qtd-1'), '15');
        digitar(g('devolucao-qtd-2'), '0');
        expect(g('modal-devolucao-aviso-total').classList.contains('is-hidden')).toBe(true);
        expect(g('modal-devolucao-aviso-parcial').textContent).toContain('7');
        m.returnLoan.mockResolvedValue({ status: 'ABERTO', itens: [{ quantidade: 28, quantidadeDevolvida: 25 }, { quantidade: 4 }], devolvidosAgora: [] });
        await enviar();
        expect(m.returnLoan).toHaveBeenCalledWith(1, undefined, [{ equipamentoId: 1, quantidade: 15 }], []);
        expect(m.showToast.mock.calls.at(-1)![0]).toContain('7');
    });

    it('clamps on blur, refuses an empty return, and the next opening starts clean', async () => {
        abrir();
        const campo = () => g('devolucao-qtd-2');
        digitar(campo(), '99');
        fireEvent.blur(campo());
        expect(campo().value).toBe('4');
        digitar(campo(), '-3');
        fireEvent.blur(campo());
        expect(campo().value).toBe('0');
        digitar(g('devolucao-qtd-1'), '0');
        await enviar();
        expect(g('devolucao-qtd-1').getAttribute('aria-invalid')).toBe('true');
        expect(document.activeElement).toBe(g('devolucao-qtd-1'));
        expect(m.returnLoan).not.toHaveBeenCalled();
        clicar('#modal-confirmar-devolucao-cancelar');
        abrir();
        expect(g('devolucao-qtd-1').value).toBe('18');
        expect(g('devolucao-qtd-1').hasAttribute('aria-invalid')).toBe(false);
        expect($('#modal-devolucao-itens .field-error')).toBeNull();
    });

    it('an edited date is sent; an emptied one is required', async () => {
        abrir();
        g('modal-devolucao-data').classList.remove('input-auto');
        await enviar();
        expect(g('modal-devolucao-data-field-error').textContent).toContain('Informe a data e a hora da devolução.');
        expect(m.returnLoan).not.toHaveBeenCalled();
        m.picker.selectedDates = [new Date('2026-12-12T10:00:00Z')];
        m.returnLoan.mockResolvedValue({ status: 'DEVOLVIDO' });
        await enviar();
        expect(m.returnLoan).toHaveBeenCalledWith(1, '2026-12-12T10:00:00.000Z', undefined, []);
        abrir();
        expect(g('modal-devolucao-data').classList.contains('input-auto')).toBe(true);
        expect(g('modal-devolucao-data-field-error')).toBeNull();
    });

    it('a failure keeps the dialog open and refreshes the list; the button waits meanwhile', async () => {
        abrir();
        let recusar: (e: Error) => void = () => undefined;
        m.returnLoan.mockReturnValue(new Promise((_, r) => { recusar = r; }));
        await enviar();
        expect(g<HTMLButtonElement>('btn-confirmar-devolucao').disabled).toBe(true);
        await act(async () => recusar(new Error('feedback.erro_registrar_devolucao')));
        expect(g<HTMLButtonElement>('btn-confirmar-devolucao').disabled).toBe(false);
        expect(m.showToast.mock.calls.at(-1)![1]).toBe('error');
        expect(m.atualizarAgora).toHaveBeenCalled();
        expect(aberto('modal-confirmar-devolucao')).toBe(true);
    });

    it('the guest does not open it', () => {
        m.bloquear.mockReturnValue(true);
        abrir();
        expect(aberto('modal-confirmar-devolucao')).toBe(false);
    });
});

describe('Devoluções: vários de uma vez', () => {
    const marcar = (id: number) => clicar(`.lote-checkbox[data-lote-id="${id}"]`);
    it('returns the picked loans after a confirmation that names them, and clears the selection', async () => {
        marcar(1);
        marcar(2);
        expect(cartao(1).classList.contains('is-selecionado')).toBe(true);
        expect($('.lote-contagem').textContent).toContain('2');
        m.returnLoans.mockResolvedValue({ devolvidos: [1], falhas: [2] });
        clicar('.lote-acao');
        await waitFor(() => expect(aberto('modal-confirmar-exclusao')).toBe(true));
        expect([...document.querySelectorAll('.lote-resumo li')].map((li) => li.textContent)).toEqual(['Resp 1 · Aluno 1', 'Resp 2 · Aluno 2']);
        await confirmarDialogo();
        expect(m.returnLoans).toHaveBeenCalledWith([1, 2]);
        expect(m.showToast.mock.calls.map((c) => c[1])).toEqual(['success', 'error']);
        expect($('.lote-barra').hidden).toBe(true);
    });

    it('a row that leaves the list is dropped from the selection for good', () => {
        marcar(1);
        marcar(2);
        digitar(g('devolucao-busca'), 'Resp 2');
        expect($('.lote-contagem').textContent).toContain('1');
        digitar(g('devolucao-busca'), '');
        expect($<HTMLInputElement>('.lote-checkbox[data-lote-id="1"]').checked).toBe(false);
        expect($<HTMLInputElement>('.lote-checkbox[data-lote-id="2"]').checked).toBe(true);
        clicar('#devolucao-tab-agendamentos');
        clicar('#devolucao-tab-andamento');
        expect($('.lote-barra').hidden).toBe(true);
    });
});

describe('Agendamentos: menu e resolver', () => {
    beforeEach(() => {
        m.agendados = [expirado(10), expirado(11)];
        notificar();
        clicar('#devolucao-tab-agendamentos');
    });

    it('row menu: focus goes in, Escape gives it back, a click outside or another menu closes it', () => {
        const botao = (id: number) => cartao(id).querySelector<HTMLElement>('.devolucao-menu-btn')!;
        const menu = (id: number) => cartao(id).querySelector('.registros-row-menu')!.classList.contains('active');
        fireEvent.click(botao(10));
        expect(menu(10)).toBe(true);
        expect(botao(10).getAttribute('aria-expanded')).toBe('true');
        expect(document.activeElement).toBe(cartao(10).querySelector('[role="menuitem"]'));
        expect(detalhe().classList.contains('is-vazio')).toBe(true);
        fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
        expect(menu(10)).toBe(false);
        expect(document.activeElement).toBe(botao(10));
        fireEvent.click(botao(10));
        fireEvent.click(botao(11));
        expect([menu(10), menu(11)]).toEqual([false, true]);
        fireEvent.click(document.body);
        expect(menu(11)).toBe(false);
        fireEvent.click(botao(10));
        fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
        expect(menu(10)).toBe(false);
    });

    it('resolving needs the outcome and a note; "retirado" also the real time', async () => {
        m.resolverExpirado.mockResolvedValue({});
        const primario = () => cartao(10).querySelector<HTMLElement>('.confirmar-retirada-btn')!;
        await act(async () => primario().click());
        await confirmarDialogo();
        const erroOpcao = () => $('.resolver-expirado-erro-opcao').hidden;
        expect(erroOpcao()).toBe(false);
        expect(g('resolver-nota-field-error')).not.toBeNull();
        clicar('[data-resolucao="RETIRADO"]');
        expect(erroOpcao()).toBe(true);
        expect($('.resolver-expirado-hora').hidden).toBe(false);
        digitar(g('resolver-nota'), '  Levou sem avisar ');
        await confirmarDialogo();
        expect(g('resolver-retirada-field-error')).not.toBeNull();
        expect(m.resolverExpirado).not.toHaveBeenCalled();
        m.picker.selectedDates = [new Date('2026-12-12T10:00:00Z')];
        await confirmarDialogo();
        expect(m.resolverExpirado).toHaveBeenCalledWith(10, { resolucao: 'RETIRADO', nota: 'Levou sem avisar', dataRetirada: '2026-12-12T10:00:00.000Z' });

        await act(async () => primario().click());
        clicar('[data-resolucao="NAO_RETIRADO"]');
        digitar(g('resolver-nota'), 'Faltou à aula');
        await confirmarDialogo();
        expect(m.resolverExpirado).toHaveBeenLastCalledWith(10, { resolucao: 'NAO_RETIRADO', nota: 'Faltou à aula' });
    });
});
