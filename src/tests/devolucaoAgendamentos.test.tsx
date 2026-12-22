// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LoanUI } from '../types/index.js';

const m = vi.hoisted(() => ({
    abertos: [] as unknown[],
    agendados: [] as unknown[],
    listeners: [] as Array<() => void>,
    confirmarAcao: vi.fn(),
    showToast: vi.fn(),
    confirmarRetirada: vi.fn(),
    excluirAgendamento: vi.fn(),
    excluirEmprestimo: vi.fn(),
    usuario: null as { nivelAcesso: string } | null
}));

vi.mock('../core/state/authStore.js', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../core/state/authStore.js')>()),
    getUsuario: () => m.usuario
}));

vi.mock('../core/ui/index.js', () => ({
    criarDataAutoPicker: async () => ({ selectedDates: [], config: { dateFormat: '' }, formatDate: () => '', destroy: vi.fn() }), definirAgora: vi.fn(),
    showToast: m.showToast, confirmarAcao: m.confirmarAcao
}));
vi.mock('../core/state/equipamentoStore.js', () => ({ getEquipamentos: () => [], subscribe: () => () => undefined }));
vi.mock('../core/state/ocorrenciasStore.js', () => ({ getOcorrencias: () => [], getOcorrenciasPorTipo: () => [] }));
vi.mock('../core/state/responsavelStore.js', () => ({ getResponsaveis: () => [] }));
vi.mock('../core/state/loadStatus.js', () => ({ getLoadStatus: () => ({ status: 'pronto' }), subscribeLoadStatus: () => () => undefined, tentarNovamente: vi.fn() }));
vi.mock('../core/state/liveSync.js', () => ({ atualizarAgora: vi.fn() }));
vi.mock('../core/auth/guestGate.js', () => ({ bloquearSeConvidado: () => false }));
vi.mock('../core/state/loanStore.js', () => ({
    getLoansAbertos: () => m.abertos,
    getAgendamentos: () => m.agendados,
    getLoansAtivos: () => [...m.abertos, ...m.agendados],
    subscribe: (cb: () => void) => { m.listeners.push(cb); return () => { m.listeners = m.listeners.filter((l) => l !== cb); }; },
    confirmarRetirada: (...a: unknown[]) => m.confirmarRetirada(...a),
    excluirAgendamento: (...a: unknown[]) => m.excluirAgendamento(...a),
    excluirEmprestimo: (...a: unknown[]) => m.excluirEmprestimo(...a),
    returnLoan: vi.fn(), updateLoan: vi.fn()
}));

import { definirIdioma } from '../core/state/i18nStore.js';
import { ApiError } from '../core/api/apiClient.js';
import { estadoAgendamento, ANTECEDENCIA_CONFIRMACAO_MS } from '../features/devolucao/agendamento.js';
import { DevolucaoPainel, INTERVALO_ATUALIZACAO_AGENDAMENTOS_MS } from '../features/devolucao/DevolucaoPainel.js';

const AGORA = new Date(2026, 10, 23, 10, 0, 0);
const em = (minutos: number): Date => new Date(AGORA.getTime() + minutos * 60_000);

function aberto(id: number, aluno: string): LoanUI {
    return { id, numero: id, aluno, responsavel: 'Ana', responsavelId: 1, status: 'aberto', data: em(-60).toISOString(),
        dataAgendada: null, dataPrevistaDevolucao: null, dataDevolucao: null, observacao: '', createdAt: em(-60),
        itens: [{ id: 1, nome: 'Notebook', quantidade: 2 }] } as LoanUI;
}
/** Agendamento com início daqui a `inicioMin` minutos e duração de `duracaoMin`. */
function agendado(id: number, aluno: string, inicioMin: number, duracaoMin = 60): LoanUI {
    return { ...aberto(id, aluno), status: 'agendado', data: em(inicioMin).toISOString(), dataAgendada: em(inicioMin).toISOString(),
        dataPrevistaDevolucao: em(inicioMin + duracaoMin).toISOString(), createdAt: em(-300) } as LoanUI;
}

const lista = () => document.getElementById('lista-devolucoes-items')!;
const aba = (nome: string) => document.querySelector<HTMLElement>(`#devolucao-abas [data-tab="${nome}"]`)!;
const cards = () => Array.from(lista().querySelectorAll<HTMLElement>('.devolucao-item'));
const notificar = () => act(() => m.listeners.forEach((cb) => cb()));
const avancar = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const clicar = (el: HTMLElement) => fireEvent.click(el);
const esperar = () => act(async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); });
const htmlDe = (no: ReactNode) => renderToStaticMarkup(no);

describe('estadoAgendamento (relógio injetado)', () => {
    it('classifica Hoje / Agendado / Atrasado / Expirado', () => {
        expect(estadoAgendamento(agendado(1, 'A', 120), AGORA).situacao).toBe('hoje');
        expect(estadoAgendamento(agendado(1, 'A', 60 * 24 + 120), AGORA).situacao).toBe('agendado');
        expect(estadoAgendamento(agendado(1, 'A', -10), AGORA).situacao).toBe('atrasado');
        expect(estadoAgendamento(agendado(1, 'A', -90, 60), AGORA).situacao).toBe('expirado');
        // Exatamente no fim da janela já expirou; no instante do início ainda não está atrasado.
        expect(estadoAgendamento(agendado(1, 'A', -60, 60), AGORA).situacao).toBe('expirado');
        expect(estadoAgendamento(agendado(1, 'A', 0), AGORA).situacao).toBe('hoje');
    });

    it('janela de confirmação: de 30 min antes do início até o fim', () => {
        const pode = (inicioMin: number, dur = 60) => estadoAgendamento(agendado(1, 'A', inicioMin, dur), AGORA).podeConfirmar;
        expect(ANTECEDENCIA_CONFIRMACAO_MS).toBe(30 * 60_000);
        expect(pode(31)).toBe(false);
        expect(pode(30)).toBe(true);
        expect(pode(5)).toBe(true);
        expect(pode(-30)).toBe(true);
        expect(pode(-59)).toBe(true);
        expect(pode(-60)).toBe(false);
    });
});

describe('Devoluções: abas Em andamento / Agendamentos', () => {
    beforeEach(async () => {
        vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
        vi.setSystemTime(AGORA);
        definirIdioma('pt');
        window.matchMedia = (() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia;
        m.listeners = [];
        m.abertos = [aberto(1, 'Carlos'), aberto(2, 'Dora')];
        m.agendados = [agendado(10, 'Eva', 20), agendado(11, 'Fabio', 60 * 30)];
        m.confirmarAcao.mockReset();
        m.showToast.mockReset();
        m.confirmarRetirada.mockReset();
        m.excluirAgendamento.mockReset();
        m.excluirEmprestimo.mockReset();
        m.usuario = { nivelAcesso: 'EDITOR' };
        render(<DevolucaoPainel />);
        await esperar();
    });
    afterEach(() => { cleanup(); vi.useRealTimers(); });

    it('divide as listas e mostra a contagem de cada aba', () => {
        expect(aba('andamento').textContent?.endsWith('Em andamento (2)')).toBe(true);
        expect(aba('agendamentos').textContent?.endsWith('Agendamentos (2)')).toBe(true);
        expect(cards().map((c) => c.dataset.id)).toEqual(['1', '2']);
        expect(lista().querySelector('[data-agendamento]')).toBeNull();

        clicar(aba('agendamentos'));
        expect(cards().map((c) => c.dataset.id)).toEqual(['10', '11']);
        expect(cards().every((c) => c.hasAttribute('data-agendamento'))).toBe(true);
    });

    it('abas acessíveis: tablist, aria-selected, roving tabindex e setas do teclado', () => {
        const tablist = document.getElementById('devolucao-abas')!;
        expect(tablist.getAttribute('role')).toBe('tablist');
        expect(aba('andamento').getAttribute('aria-selected')).toBe('true');
        expect(aba('agendamentos').getAttribute('tabindex')).toBe('-1');

        fireEvent.keyDown(aba('andamento'), { key: 'ArrowRight' });
        expect(document.activeElement).toBe(aba('agendamentos'));
        expect(aba('agendamentos').getAttribute('aria-selected')).toBe('true');
        expect(aba('agendamentos').getAttribute('tabindex')).toBe('0');
        expect(aba('andamento').getAttribute('aria-selected')).toBe('false');
        expect(lista().getAttribute('role')).toBe('tabpanel');
        expect(lista().getAttribute('aria-labelledby')).toBe('devolucao-tab-agendamentos');
    });

    it('"Quando" numa linha (Hoje ou dd/mm + janela); só Atrasado e Expirado ganham alerta', () => {
        m.agendados = [agendado(10, 'Eva', 20), agendado(11, 'Fabio', 60 * 30), agendado(12, 'Gil', -10), agendado(13, 'Hugo', -90)];
        clicar(aba('agendamentos'));
        const dia = (id: number) => lista().querySelector(`[data-id="${id}"] .agendamento-dia`)!.textContent;
        const alerta = (id: number) => lista().querySelector(`[data-id="${id}"] .agendamento-alerta`)?.textContent ?? null;
        expect(dia(10)).toBe('Hoje');
        expect(lista().querySelector('[data-id="10"] .agendamento-janela')!.textContent).toMatch(/^\d{2}:\d{2} – \d{2}:\d{2}$/);
        expect(dia(11)).toMatch(/^\d{2}\/\d{2}$/);
        expect(alerta(10)).toBeNull();
        expect(alerta(11)).toBeNull();
        expect(alerta(12)).toBe('Atrasado');
        expect(alerta(13)).toBe('Expirado');
        expect(lista().querySelector('.status-badge')).toBeNull();
    });

    it('"Confirmar retirada" só habilita dentro da janela; o relógio reavalia sem trocar de aba', () => {
        clicar(aba('agendamentos'));
        m.agendados = [agendado(10, 'Eva', 20), agendado(14, 'Ivo', 45), agendado(15, 'Jade', -90)];
        notificar();
        const botao = (id: number) => lista().querySelector<HTMLButtonElement>(`[data-id="${id}"] .confirmar-retirada-btn`)!;
        expect(botao(10).disabled).toBe(false);
        expect(botao(14).disabled).toBe(true);
        // Expired: the same button becomes "Resolver" (decision 14/12). Only administrators resolve: an editor sees it disabled.
        expect(botao(15).textContent).toContain('Resolver');
        expect(botao(15).disabled).toBe(true);
        expect(botao(15).title).toBe('Só administradores resolvem agendamentos expirados.');
        m.usuario = { nivelAcesso: 'ADMINISTRADOR' };
        notificar();
        expect(botao(15).disabled).toBe(false);
        expect(botao(15).title).toBe('Resolver');
        // Crítica F10: sem ação ainda, a linha diz quando a retirada abre.
        const libera = (id: number) => lista().querySelector<HTMLElement>(`[data-id="${id}"] .agendamento-libera`)!.textContent ?? '';
        expect(libera(10)).toBe('');
        expect(libera(14)).not.toBe('');

        // 16 min depois o início de Ivo está a 29 min: a janela abriu; o card não foi recriado.
        const card = lista().querySelector('[data-id="14"]');
        avancar(16 * 60_000);
        expect(lista().querySelector('[data-id="14"]')).toBe(card);
        expect(botao(14).disabled).toBe(false);
        expect(libera(14)).toBe('');
    });

    it('o timer passa o alerta de nenhum para Atrasado e de Atrasado para Expirado', () => {
        m.usuario = { nivelAcesso: 'ADMINISTRADOR' };
        m.agendados = [agendado(10, 'Eva', 5, 30)];
        clicar(aba('agendamentos'));
        const alerta = () => lista().querySelector('[data-id="10"] .agendamento-alerta')?.textContent ?? null;
        expect(alerta()).toBeNull();
        avancar(INTERVALO_ATUALIZACAO_AGENDAMENTOS_MS * 12); // +6 min
        expect(alerta()).toBe('Atrasado');
        avancar(30 * 60_000);
        expect(alerta()).toBe('Expirado');
        const botao = lista().querySelector<HTMLButtonElement>('[data-id="10"] .confirmar-retirada-btn')!;
        expect(botao.disabled).toBe(false);
        expect(botao.textContent).toContain('Resolver');
        expect(botao.classList.contains('btn-warning')).toBe(true);
    });

    it('o timer só roda com a aba Agendamentos aberta e some ao esvaziar a lista', () => {
        const limpar = vi.spyOn(window, 'clearInterval');
        expect(vi.getTimerCount()).toBe(0);
        clicar(aba('andamento'));
        expect(vi.getTimerCount()).toBe(0);
        clicar(aba('agendamentos'));
        expect(vi.getTimerCount()).toBe(1);
        m.agendados = [];
        notificar();
        expect(vi.getTimerCount()).toBe(0);
        expect(limpar).toHaveBeenCalled();
    });

    it('confirmar retirada: modal informativo, chamada ao store e toast de sucesso', async () => {
        clicar(aba('agendamentos'));
        m.confirmarAcao.mockResolvedValue(true);
        m.confirmarRetirada.mockResolvedValue({});
        clicar(lista().querySelector<HTMLElement>('[data-id="10"] .confirmar-retirada-btn')!);
        await esperar();
        const opcoes = m.confirmarAcao.mock.calls[0][0];
        expect(opcoes.variante).toBe('info');
        expect(opcoes.rotuloConfirmar).toBe('devolucao.confirmar_retirada');
        expect(htmlDe(opcoes.detalhes)).toContain('2x Notebook');
        expect(htmlDe(opcoes.detalhes)).toContain('Eva');
        expect(m.confirmarRetirada).toHaveBeenCalledWith(10);
        expect(m.showToast).toHaveBeenCalledWith('Retirada confirmada com sucesso', 'success');
    });

    it('cancelar o modal não confirma a retirada', async () => {
        clicar(aba('agendamentos'));
        m.confirmarAcao.mockResolvedValue(false);
        clicar(lista().querySelector<HTMLElement>('[data-id="10"] .confirmar-retirada-btn')!);
        await esperar();
        expect(m.confirmarRetirada).not.toHaveBeenCalled();
        expect(m.showToast).not.toHaveBeenCalled();
    });

    it('409 unidades_nao_devolvidas: lista os empréstimos pendentes em vez de um toast genérico', async () => {
        clicar(aba('agendamentos'));
        m.confirmarAcao.mockResolvedValueOnce(true).mockResolvedValueOnce(true);
        m.confirmarRetirada.mockRejectedValue(new ApiError('Há unidades', 409, {
            erro: 'backend.emprestimos.unidades_nao_devolvidas',
            emprestimosPendentes: [{ id: 3, solicitanteNome: 'Luiza', dataPrevistaDevolucao: em(-5).toISOString() }]
        }));
        clicar(lista().querySelector<HTMLElement>('[data-id="10"] .confirmar-retirada-btn')!);
        await esperar();
        expect(m.confirmarAcao).toHaveBeenCalledTimes(2);
        const aviso = m.confirmarAcao.mock.calls[1][0];
        expect(aviso.variante).toBe('error');
        expect(aviso.mensagem).toBe('Estas unidades ainda não foram devolvidas:');
        expect(htmlDe(aviso.detalhes)).toContain('Luiza');
        expect(m.showToast).not.toHaveBeenCalledWith(expect.anything(), 'success');
    });

    it('outro erro ao confirmar vira toast de erro', async () => {
        clicar(aba('agendamentos'));
        m.confirmarAcao.mockResolvedValue(true);
        m.confirmarRetirada.mockRejectedValue(new Error('feedback.erro_confirmar_retirada'));
        clicar(lista().querySelector<HTMLElement>('[data-id="10"] .confirmar-retirada-btn')!);
        await esperar();
        expect(m.showToast).toHaveBeenCalledWith('Não foi possível confirmar a retirada. Nada foi salvo; tente de novo.', 'error');
    });

    it('excluir agendamento: variante de erro, exclusão e toast', async () => {
        clicar(aba('agendamentos'));
        m.confirmarAcao.mockResolvedValue(true);
        m.excluirAgendamento.mockResolvedValue(undefined);
        // Expirado/sem comparecimento também pode ser excluído.
        clicar(lista().querySelector<HTMLElement>('[data-id="11"] .excluir-agendamento-btn')!);
        await esperar();
        expect(m.confirmarAcao.mock.calls[0][0].variante).toBe('error');
        expect(m.confirmarAcao.mock.calls[0][0].rotuloConfirmar).toBe('devolucao.excluir_agendamento');
        expect(m.excluirAgendamento).toHaveBeenCalledWith(11);
        expect(m.showToast).toHaveBeenCalledWith('Agendamento excluído com sucesso', 'success');
    });

    it('excluir cancelado ou com falha', async () => {
        clicar(aba('agendamentos'));
        m.confirmarAcao.mockResolvedValueOnce(false);
        clicar(lista().querySelector<HTMLElement>('[data-id="10"] .excluir-agendamento-btn')!);
        await esperar();
        expect(m.excluirAgendamento).not.toHaveBeenCalled();

        m.confirmarAcao.mockResolvedValueOnce(true);
        m.excluirAgendamento.mockRejectedValue(new Error('feedback.erro_excluir_agendamento'));
        clicar(lista().querySelector<HTMLElement>('[data-id="10"] .excluir-agendamento-btn')!);
        await esperar();
        expect(m.showToast).toHaveBeenCalledWith('Não foi possível excluir o agendamento. Nada foi salvo; tente de novo.', 'error');
    });

    it('detalhes do agendamento no painel: título, janela e ações de agendamento', () => {
        clicar(aba('agendamentos'));
        clicar(lista().querySelector<HTMLElement>('[data-id="10"] .devolucao-col-resp')!);
        const painel = document.querySelector('.devolucao-detalhe-painel')!;
        expect(painel.classList.contains('is-agendamento')).toBe(true);
        expect(document.getElementById('devolucao-detalhe-titulo')!.textContent).toBe('Detalhes do agendamento');
        expect(document.getElementById('detalhe-emprestimo-data')!.textContent).toMatch(/^Agendado para /);
        expect(document.querySelector('#detalhe-emprestimo-lista .detalhe-item-status')).toBeNull();
        expect((document.getElementById('btn-detalhe-confirmar-retirada') as HTMLButtonElement).disabled).toBe(false);
        // Trocar de aba fecha o detalhe (o item deixa de estar na lista).
        clicar(aba('andamento'));
        expect(painel.classList.contains('is-agendamento')).toBe(false);
    });

    describe('Excluir empréstimo no painel de detalhes', () => {
        const botao = () => document.getElementById('btn-detalhe-excluir-emprestimo') as HTMLButtonElement;
        const abrir = (id: number) => clicar(lista().querySelector<HTMLElement>(`[data-id="${id}"] .devolucao-col-resp`)!);
        const visivel = () => botao() !== null;
        const detalheAberto = () => document.getElementById('devolucao-detalhe-conteudo') !== null;

        it('botão neutro com contorno vermelho (exclusão), ícone delete, logo abaixo de Confirmar Devolução, só com o detalhe aberto', () => {
            expect(visivel()).toBe(false);
            abrir(1);
            expect(botao().classList.contains('detalhe-excluir-link')).toBe(true);
            expect(botao().classList.contains('btn-neutral--danger')).toBe(true);
            expect(botao().hasAttribute('data-requires-auth')).toBe(true);
            expect(botao().textContent).toContain('Excluir empréstimo');
            expect(botao().querySelector('.material-symbols-outlined')!.textContent).toBe('delete');
            expect(botao().previousElementSibling).toBe(document.getElementById('btn-confirmar-devolucao-painel'));
            expect(lista().querySelector('.excluir-emprestimo-btn')).toBeNull();
        });

        it('EDITOR dentro das 24h vê o botão em um empréstimo em andamento', () => {
            abrir(1);
            expect(visivel()).toBe(true);
        });

        it('EDITOR depois das 24h não vê; ADMINISTRADOR vê sempre', () => {
            m.abertos = [{ ...aberto(1, 'Carlos'), createdAt: em(-25 * 60), data: em(-25 * 60).toISOString() } as LoanUI, aberto(2, 'Dora')];
            notificar();
            abrir(1);
            expect(visivel()).toBe(false);
            m.usuario = { nivelAcesso: 'ADMINISTRADOR' };
            abrir(1);
            expect(visivel()).toBe(true);
        });

        it('convidado nunca vê', () => {
            m.usuario = null;
            abrir(1);
            expect(visivel()).toBe(false);
        });

        it('some no modo de edição e volta ao cancelar a edição', () => {
            abrir(1);
            clicar(document.getElementById('btn-detalhe-editar')!);
            expect(visivel()).toBe(false);
            clicar(document.getElementById('btn-detalhe-cancelar')!);
            expect(visivel()).toBe(true);
        });

        it('não aparece no detalhe de um agendamento', () => {
            clicar(aba('agendamentos'));
            clicar(lista().querySelector<HTMLElement>('[data-id="10"] .devolucao-col-resp')!);
            expect(visivel()).toBe(false);
            expect(document.querySelector('.devolucao-detalhe-painel')!.classList.contains('is-agendamento')).toBe(true);
        });

        it('confirmar: exclui, fecha o painel e mostra o toast de sucesso', async () => {
            abrir(1);
            m.confirmarAcao.mockResolvedValue(true);
            m.excluirEmprestimo.mockResolvedValue(undefined);
            clicar(botao());
            await esperar();
            const opcoes = m.confirmarAcao.mock.calls[0][0];
            expect(opcoes).toMatchObject({ variante: 'error', icone: 'delete', rotuloConfirmar: 'devolucao.excluir_emprestimo', titulo: 'Excluir este empréstimo?' });
            expect(m.excluirEmprestimo).toHaveBeenCalledWith(1);
            expect(m.showToast).toHaveBeenCalledWith('Empréstimo excluído e unidades devolvidas ao estoque.', 'success');
            expect(detalheAberto()).toBe(false);
            expect(visivel()).toBe(false);
        });

        it('cancelar a confirmação não exclui nem fecha o painel', async () => {
            abrir(1);
            m.confirmarAcao.mockResolvedValue(false);
            clicar(botao());
            await esperar();
            expect(m.excluirEmprestimo).not.toHaveBeenCalled();
            expect(detalheAberto()).toBe(true);
        });

        it('erro do servidor (403 fora do prazo) vira toast traduzido e mantém o painel', async () => {
            abrir(1);
            m.confirmarAcao.mockResolvedValue(true);
            m.excluirEmprestimo.mockRejectedValue(new ApiError('backend.emprestimos.exclusao_fora_do_prazo', 403, { erro: 'backend.emprestimos.exclusao_fora_do_prazo' }));
            clicar(botao());
            await esperar();
            expect(m.showToast).toHaveBeenCalledWith('Este empréstimo foi registrado há mais de 24 horas. Só um administrador pode excluí-lo.', 'error');
            expect(detalheAberto()).toBe(true);
        });
    });

    it('aba vazia usa o estado vazio do componente', () => {
        m.agendados = [];
        notificar();
        clicar(aba('agendamentos'));
        expect(cards()).toHaveLength(0);
        expect(lista().textContent).toContain('Nenhum agendamento');
        expect(aba('agendamentos').textContent?.endsWith('Agendamentos (0)')).toBe(true);
        m.abertos = [];
        clicar(aba('andamento'));
        expect(lista().textContent).not.toContain('Nenhum agendamento');
        expect(lista().querySelector('.devolucao-vazia')).not.toBeNull();
    });

    it('a busca vale para a aba ativa', () => {
        const campo = document.getElementById('devolucao-busca') as HTMLInputElement;
        fireEvent.change(campo, { target: { value: 'carlos' } });
        expect(cards().map((c) => c.dataset.id)).toEqual(['1']);
        clicar(aba('agendamentos'));
        expect(cards()).toHaveLength(0);
        fireEvent.change(campo, { target: { value: 'fabio' } });
        expect(cards().map((c) => c.dataset.id)).toEqual(['11']);
    });
});
