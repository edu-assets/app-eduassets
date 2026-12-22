// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { DashboardPainel } from '../features/dashboard/DashboardPainel.js';
import { intervaloDoPeriodo, periodoAtivo } from '../features/dashboard/filtros.js';
import { Filtros } from '../features/dashboard/Historico.js';
import { initDashboard } from '../features/dashboard/index.js';
import { definirIdioma, initI18n } from '../core/state/i18nStore.js';

vi.hoisted(() => localStorage.setItem('eduassets_lang', 'pt'));

const mocks = vi.hoisted(() => ({
    filtros: {} as Record<string, string | undefined>,
    definir: vi.fn(),
    limpar: vi.fn(),
    carga: 'pronto',
    equipamentos: [] as unknown[],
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
    isAcessoConvidadoAutorizado: () => false,
    getUsuario: () => null,
    subscribe: () => () => undefined
}));
vi.mock('../core/state/equipamentoStore.js', () => ({
    getEquipamentos: () => mocks.equipamentos,
    subscribe: () => () => undefined
}));
vi.mock('../core/state/ocorrenciasStore.js', () => ({ subscribe: () => () => undefined, getOcorrenciasPorTipo: () => [] }));
vi.mock('../core/state/loadStatus.js', () => ({
    getLoadStatus: () => ({ status: mocks.carga }),
    subscribeLoadStatus: () => () => undefined,
    tentarNovamente: vi.fn()
}));

const el = (seletor: string) => document.querySelector<HTMLElement>(seletor)!;
const buscar = (valor: string) => fireEvent.change(el('#dashboard-busca'), { target: { value: valor } });

beforeEach(() => {
    vi.clearAllMocks();
    mocks.filtros = {};
    mocks.carga = 'pronto';
    mocks.equipamentos = [];
    mocks.historico.items = [];
    mocks.definir.mockResolvedValue(undefined);
    mocks.limpar.mockResolvedValue(undefined);
});
afterEach(cleanup);

describe('intervalos de período', () => {
    const hoje = new Date(2026, 10, 13, 15, 0);
    it('calcula de/ate locais', () => {
        expect(intervaloDoPeriodo('hoje', hoje)).toEqual({ de: '2026-11-13', ate: '2026-11-13' });
        expect(intervaloDoPeriodo('7dias', hoje)).toEqual({ de: '2026-11-07', ate: '2026-11-13' });
        expect(intervaloDoPeriodo('mes', hoje)).toEqual({ de: '2026-11-01', ate: '2026-11-13' });
        expect(intervaloDoPeriodo('tudo', hoje)).toEqual({ de: undefined, ate: undefined });
    });
    it('identifica o chip ativo', () => {
        expect(periodoAtivo({}, hoje)).toBe('tudo');
        expect(periodoAtivo({ de: '2026-11-13', ate: '2026-11-13' }, hoje)).toBe('hoje');
        expect(periodoAtivo({ de: '2026-01-01', ate: '2026-01-02' }, hoje)).toBeNull();
    });
    it('reflete estado e botão de limpar em aria-pressed', () => {
        const filtros = () => render(<Filtros aoLimpar={vi.fn()} />).container;
        expect(filtros().querySelector('[data-filtro-limpar]')).toBeNull();
        cleanup();
        mocks.filtros = { status: 'ABERTO', q: 'x' };
        const com = filtros();
        expect(com.querySelector('[data-filtro-limpar]')).not.toBeNull();
        expect(com.querySelector('[data-filtro-valor="ABERTO"]')!.getAttribute('aria-pressed')).toBe('true');
        expect(com.querySelector('[data-filtro-valor="TODOS"]')!.getAttribute('aria-pressed')).toBe('false');
    });
});

describe('Dashboard: chips, limpar e estados vazios', () => {
    it('chips chamam definirFiltrosHistorico', () => {
        render(<DashboardPainel />);
        const clicar = (g: string, v: string) => fireEvent.click(el(`[data-filtro-grupo="${g}"][data-filtro-valor="${v}"]`));
        clicar('status', 'DEVOLVIDO');
        expect(mocks.definir).toHaveBeenLastCalledWith({ status: 'DEVOLVIDO' });
        clicar('status', 'TODOS');
        expect(mocks.definir).toHaveBeenLastCalledWith({ status: undefined });
        clicar('periodo', 'hoje');
        expect(mocks.definir).toHaveBeenLastCalledWith(intervaloDoPeriodo('hoje'));
        clicar('periodo', 'tudo');
        expect(mocks.definir).toHaveBeenLastCalledWith({ de: undefined, ate: undefined });
    });

    it('limpar filtros limpa store e campo de busca', () => {
        mocks.filtros = { status: 'ABERTO' };
        render(<DashboardPainel />);
        buscar('abc');
        fireEvent.click(el('[data-filtro-limpar]'));
        expect(mocks.limpar).toHaveBeenCalled();
        expect((el('#dashboard-busca') as HTMLInputElement).value).toBe('');
    });

    it('histórico vazio: sem filtros vs com busca (escapada) vs só filtros', () => {
        const { rerender } = render(<DashboardPainel />);
        const vazio = () => el('#historico-vazio');
        expect(vazio().textContent).toContain('Nenhum empréstimo registrado ainda.');
        mocks.filtros = { q: '<b>x</b>' };
        rerender(<DashboardPainel />);
        expect(vazio().querySelector('b')).toBeNull();
        expect(vazio().textContent).toContain('Nenhum resultado para “<b>x</b>”');
        mocks.filtros = { status: 'ABERTO' };
        rerender(<DashboardPainel />);
        expect(vazio().textContent).toContain('Nenhum resultado com os filtros atuais');
        fireEvent.click(vazio().querySelector('[data-limpar-busca]')!);
        expect(mocks.limpar).toHaveBeenCalled();
    });

    it('estoque: nada cadastrado vs sem resultados com Limpar busca', () => {
        const { rerender } = render(<DashboardPainel />);
        expect(el('#tab-estoque').textContent).toContain('Nenhum equipamento cadastrado');
        mocks.equipamentos = [{ id: 1, modelo: 'Tab', quantidadeTotal: 1, quantidadeDisponivel: 1, quantidadeQuebrada: 0 }];
        rerender(<DashboardPainel />);
        buscar('zzz');
        expect(el('#tab-estoque').textContent).toContain('Nenhum resultado para “zzz”');
        fireEvent.click(el('#tab-estoque [data-limpar-busca]'));
        expect((el('#dashboard-busca') as HTMLInputElement).value).toBe('');
        expect(mocks.definir).toHaveBeenLastCalledWith({ q: undefined });
    });
});

describe('Dashboard durante a carga', () => {
    it('contadores mostram "—" e histórico mostra esqueleto enquanto carrega; "0" depois de pronto', () => {
        mocks.carga = 'carregando';
        const { rerender } = render(<DashboardPainel />);
        expect(el('#resumo-total').textContent).toBe('—');
        expect(el('#historico-lista').getAttribute('aria-busy')).toBe('true');
        expect(document.querySelector('#historico-lista .skeleton-linha')).not.toBeNull();
        expect(el('#historico-vazio').style.display).toBe('none');

        mocks.carga = 'pronto';
        rerender(<DashboardPainel />);
        expect(el('#resumo-total').textContent).toBe('0');
        expect(el('#historico-lista').hasAttribute('aria-busy')).toBe(false);
        expect(el('#historico-vazio').style.display).toBe('flex');
    });
});

describe('Dashboard: busca no servidor', () => {
    it('espera o usuário parar de digitar antes de consultar', () => {
        vi.useFakeTimers();
        render(<DashboardPainel />);
        buscar('a');
        buscar('ab');
        expect(mocks.definir).not.toHaveBeenCalled();
        act(() => { vi.advanceTimersByTime(300); });
        expect(mocks.definir).toHaveBeenCalledExactlyOnceWith({ q: 'ab' });
        vi.useRealTimers();
    });
});

describe('Dashboard: painel de detalhes', () => {
    const loan = (id: number) => ({ id, numero: id, aluno: `Aluno ${id}`, responsavel: 'Maria', status: 'aberto', data: '', dataDevolucao: null, itens: [] });

    it('abre pela linha, percorre a lista com as setas e fecha com Escape devolvendo o foco', () => {
        Element.prototype.scrollIntoView = vi.fn();
        mocks.historico.items = [loan(1), loan(2)];
        render(<DashboardPainel />);
        fireEvent.click(el('#tab-btn-historico'));
        fireEvent.keyDown(el('.historico-row[data-id="1"]'), { key: 'Enter' });
        const gaveta = el('#dashboard-detalhe-drawer');
        expect(gaveta.classList.contains('open')).toBe(true);
        expect(el('#dashboard-detalhe-backdrop').classList.contains('active')).toBe(true);
        expect(document.activeElement).toBe(gaveta);
        expect(el('.historico-row[data-id="1"]').getAttribute('aria-current')).toBe('true');
        expect((el('#btn-dashboard-detalhe-anterior') as HTMLButtonElement).disabled).toBe(true);

        fireEvent.keyDown(gaveta, { key: 'ArrowDown' });
        expect(el('#dashboard-detalhe-body').textContent).toContain('Aluno 2');
        expect(el('.historico-row[data-id="2"]').classList.contains('is-inspecionado')).toBe(true);
        expect((el('#btn-dashboard-detalhe-proximo') as HTMLButtonElement).disabled).toBe(true);

        fireEvent.keyDown(gaveta, { key: 'Escape' });
        expect(gaveta.classList.contains('open')).toBe(false);
        expect(document.activeElement).toBe(el('.historico-row[data-id="2"]'));
        expect(document.querySelector('.is-inspecionado')).toBeNull();
        // The content stays while the drawer slides out.
        expect(el('#dashboard-detalhe-body').textContent).toContain('Aluno 2');
    });

    // The agendamento panel once kept saying "Detalhes do Empréstimo": the page translator adopted a title the code rewrites.
    it('o título do registro não é adotado pelo tradutor da página', async () => {
        Element.prototype.scrollIntoView = vi.fn();
        mocks.historico.items = [loan(1)];
        document.body.innerHTML = '<section class="panel active" id="panel-dashboard"></section>';
        initI18n();
        act(() => { initDashboard(); });
        const titulo = () => el('#dashboard-detalhe-titulo').textContent;
        expect(titulo()).toBe('Detalhes');
        fireEvent.click(el('.historico-row'));
        expect(titulo()).toBe('Empréstimo');
        await act(async () => { definirIdioma('en'); });
        expect(titulo()).toBe('Loan');
        await act(async () => { definirIdioma('pt'); });
        expect(titulo()).toBe('Empréstimo');
    });
});
