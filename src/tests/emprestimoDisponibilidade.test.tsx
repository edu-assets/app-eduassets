// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthUser, Equipamento } from '../types/index.js';

vi.hoisted(() => localStorage.setItem('eduassets_lang', 'pt'));

const mocks = vi.hoisted(() => ({
    equipamentos: [] as unknown[],
    responsaveis: [] as unknown[],
    usuario: null as unknown,
    ouvintes: [] as Array<() => void>,
    addLoan: vi.fn(),
    showToast: vi.fn(),
    grade: null as unknown
}));
vi.mock('../core/state/equipamentoStore.js', () => ({
    getEquipamentos: () => mocks.equipamentos,
    subscribe: (cb: () => void) => { mocks.ouvintes.push(cb); return () => undefined; }
}));
vi.mock('../core/state/responsavelStore.js', () => ({ getResponsaveis: () => mocks.responsaveis, subscribe: () => () => undefined }));
vi.mock('../core/state/authStore.js', async (original) => ({
    ...await original<object>(),
    getUsuario: () => mocks.usuario,
    isAutenticado: () => mocks.usuario !== null
}));
vi.mock('../core/state/loanStore.js', async (original) => ({ ...await original<object>(), addLoan: mocks.addLoan }));
vi.mock('../core/ui/index.js', async (original) => ({ ...await original<object>(), showToast: mocks.showToast }));
vi.mock('../core/api/apiClient.js', async (original) => ({ ...await original<object>(), obterGradeHoraria: async () => mocks.grade }));

import { EVENTO_ABRIR_LOGIN } from '../core/auth/guestMode.js';
import { carregarIngles, definirIdioma } from '../core/state/i18nStore.js';
import { EmprestimoPainel } from '../features/emprestimo/EmprestimoPainel.js';
import { capacidadeRestante, disponivelRestante, opcoesEquipamentos } from '../features/emprestimo/logic.js';
import { CartaoEmprestimo } from '../features/devolucao/Cartoes.js';
import { instalarValidacaoTematica } from '../shared/forms/fieldErrors.js';

beforeAll(carregarIngles);

const eqs = [
    { id: 1, modelo: 'Notebook', categoria: { nome: 'Informática' }, quantidadeTotal: 5, quantidadeQuebrada: 0, quantidadeDisponivel: 3 },
    // Tudo emprestado agora, mas dentro da capacidade: pode ser agendado.
    { id: 2, modelo: 'Projetor', categoria: { nome: 'Áudio e vídeo' }, quantidadeTotal: 2, quantidadeQuebrada: 0, quantidadeDisponivel: 0 },
    // Sem capacidade (tudo quebrado): nem agendando.
    { id: 3, modelo: 'Cabo', categoria: { nome: 'Acessórios' }, quantidadeTotal: 1, quantidadeQuebrada: 1, quantidadeDisponivel: 0 }
] as unknown as Equipamento[];
const editor = { id: 9, nome: 'Edu Editor', login: 'e', nivelAcesso: 'EDITOR', responsavelId: null } as unknown as AuthUser;

const g = <T extends HTMLElement = HTMLInputElement>(id: string) => document.getElementById(id) as T;
const mudar = (id: string, value: string) => fireEvent.change(g(id), { target: { value } });
const adicionar = () => fireEvent.click(g('btn-adicionar-item'));
const contagem = () => g('itens-emprestimo-count').textContent;
const enviar = () => act(async () => { fireEvent.submit(g('form-emprestimo')); });

async function abrir(): Promise<void> {
    render(<EmprestimoPainel />);
    // flatpickr is loaded on demand.
    await vi.waitFor(() => expect(g('data-emprestimo').value).not.toBe(''));
    await act(async () => undefined);
}

function fechar(): void {
    const datas = document.querySelectorAll<HTMLInputElement & { _flatpickr?: unknown }>('.campo-data input');
    cleanup();
    // datepicker.ts tells destroyed pickers apart by this link, which flatpickr leaves in place: a language switch would fail.
    datas.forEach((campo) => { delete campo._flatpickr; });
}

beforeEach(() => {
    instalarValidacaoTematica();
    mocks.equipamentos = eqs;
    mocks.responsaveis = [{ id: 1, nome: 'Ana Souza' }, { id: 2, nome: 'Bia', ativo: false }];
    mocks.usuario = editor;
    mocks.ouvintes = [];
    mocks.grade = null;
    mocks.addLoan.mockReset().mockResolvedValue({});
    mocks.showToast.mockReset();
});
afterEach(() => {
    fechar();
    definirIdioma('pt');
});

describe('disponibilidade no empréstimo', () => {
    it('mostra disponíveis agora na opção; só desabilita o que não tem nem capacidade', async () => {
        await abrir();
        const opts = Array.from(g<HTMLSelectElement>('equipamento').options);
        expect(g('equipamento').value).toBe('');
        expect(opts[1].text).toBe('Notebook — Informática (3 disponíveis)');
        expect(opts[1].disabled).toBe(false);
        // Projetor: 0 na prateleira, mas 2 de capacidade -> continua selecionável (para agendar).
        expect(opts[2].text).toContain('(0 disponíveis)');
        expect(opts[2].disabled).toBe(false);
        expect(opts[3].disabled).toBe(true);
    });

    it('desconta itens já adicionados e preserva a seleção numa atualização ao vivo', async () => {
        await abrir();
        mudar('equipamento', '1');
        mocks.equipamentos = eqs.map((eq) => ({ ...eq, quantidadeDisponivel: 1 }));
        act(() => mocks.ouvintes.forEach((cb) => cb()));
        expect(g('equipamento').value).toBe('1');
        expect(g<HTMLSelectElement>('equipamento').options[1].text).toContain('(1 disponível)');
        expect(opcoesEquipamentos(eqs, [{ id: '1', nome: 'Notebook', quantidade: 2 }])[0].label).toContain('(1 disponível)');
        expect(disponivelRestante(eqs[0], [{ id: '1', nome: 'x', quantidade: 3 }])).toBe(0);
        expect(capacidadeRestante(eqs[0], [{ id: '1', nome: 'x', quantidade: 3 }])).toBe(2);
    });

    it('equipamento escolhido que sai da lista: a escolha é desfeita e não volta sozinha', async () => {
        await abrir();
        mudar('equipamento', '1');
        const avisar = () => act(() => mocks.ouvintes.forEach((cb) => cb()));
        mocks.equipamentos = [];
        avisar();
        mocks.equipamentos = eqs;
        avisar();
        expect(g('equipamento').value).toBe('');
        expect(g<HTMLButtonElement>('btn-adicionar-item').disabled).toBe(true);
    });

    it('max = capacidade: acima disso erro inline; entre o disponível agora e a capacidade, só aviso', async () => {
        await abrir();
        const [qtd, erro, aviso] = [g('quantidade'), g('quantidade-erro'), g('quantidade-aviso')];
        mudar('equipamento', '1');
        expect(qtd.max).toBe('5');
        expect(qtd.hasAttribute('aria-invalid')).toBe(false);

        // 4 > 3 disponíveis agora, mas cabe na capacidade (5): aviso, não erro.
        mudar('quantidade', '4');
        expect(qtd.hasAttribute('aria-invalid')).toBe(false);
        expect(erro.hidden).toBe(true);
        expect(aviso.hidden).toBe(false);
        expect(aviso.textContent).toBe('Só 3 disponíveis agora.');

        mudar('quantidade', '6');
        expect(qtd.getAttribute('aria-invalid')).toBe('true');
        expect(erro.hidden).toBe(false);
        expect(erro.textContent).toContain('5');
        expect(aviso.hidden).toBe(true);

        mudar('quantidade', '2');
        expect(qtd.hasAttribute('aria-invalid')).toBe(false);
        expect(erro.hidden).toBe(true);
        expect(aviso.hidden).toBe(true);
    });

    it('erro da validação do navegador no mesmo lugar (quantidade 0) some ao digitar e não atrapalha o da capacidade', async () => {
        await abrir();
        const [qtd, erro] = [g('quantidade'), g('quantidade-erro')];
        mudar('responsavel', '1');
        mudar('equipamento', '1');
        mudar('quantidade', '0');
        await enviar();
        expect(erro.hidden).toBe(false);
        expect(erro.textContent).not.toBe('');
        mudar('quantidade', '7');
        expect(erro.textContent).toContain('5');
        expect(erro.hidden).toBe(false);
        mudar('quantidade', '1');
        expect(erro.hidden).toBe(true);
        expect(erro.textContent).toBe('');
        expect(qtd.hasAttribute('aria-invalid')).toBe(false);
        mudar('quantidade', '8');
        expect(erro.textContent).toContain('5');
        expect(erro.hidden).toBe(false);
    });

    it('sem nenhuma na prateleira avisa que está indisponível', async () => {
        await abrir();
        mudar('equipamento', '2');
        expect(g('quantidade-aviso').textContent).toBe('Indisponível');
    });

    it('limpa o aviso quando nenhum modelo está escolhido (após Adicionar a linha volta ao início)', async () => {
        await abrir();
        mudar('equipamento', '2');
        expect(g('quantidade-aviso').hidden).toBe(false);
        adicionar();
        expect(g('equipamento').value).toBe('');
        expect(g('quantidade').value).toBe('1');
        expect(g('quantidade-aviso').hidden).toBe(true);
        expect(g('quantidade-aviso').textContent).toBe('');
        expect(document.activeElement).toBe(g('equipamento'));
    });

    it('contador da observação acompanha a digitação', async () => {
        await abrir();
        mudar('observacao', 'abc');
        expect(g('observacao-contador').textContent).toBe('3/250');
    });
});

describe('itens e envio', () => {
    it('Adicionar só funciona com equipamento; escolher leva à quantidade; Enter adiciona; o botão da linha remove', async () => {
        await abrir();
        expect(g<HTMLButtonElement>('btn-adicionar-item').disabled).toBe(true);
        fireEvent.keyDown(g('quantidade'), { key: 'Enter' });
        expect(contagem()).toBe('(0)');
        mudar('equipamento', '1');
        expect(document.activeElement).toBe(g('quantidade'));
        expect(fireEvent.keyDown(g('quantidade'), { key: 'Enter', ctrlKey: true })).toBe(true);
        expect(contagem()).toBe('(0)');
        expect(fireEvent.keyDown(g('quantidade'), { key: 'Enter' })).toBe(false);
        expect(contagem()).toBe('(1)');
        expect(g('emprestimo-resumo-itens').textContent).toBe('1x Notebook');
        fireEvent.click(document.querySelector('.item-emprestimo-remover')!);
        expect(contagem()).toBe('(0)');
        expect(document.querySelector('.itens-emprestimo-empty')).not.toBeNull();
    });

    it('acima da capacidade: avisa e não adiciona', async () => {
        await abrir();
        mudar('equipamento', '1');
        mudar('quantidade', '6');
        adicionar();
        expect(mocks.showToast).toHaveBeenCalledWith(expect.stringContaining('Notebook'), 'warning');
        expect(contagem()).toBe('(0)');
    });

    it('sem itens: erro no equipamento, que some ao escolher um; nada é enviado', async () => {
        await abrir();
        mudar('responsavel', '1');
        await enviar();
        expect(g('equipamento-field-error')).not.toBeNull();
        expect(document.activeElement).toBe(g('equipamento'));
        expect(mocks.addLoan).not.toHaveBeenCalled();
        mudar('equipamento', '1');
        expect(g('equipamento-field-error')).toBeNull();
    });

    it('sem responsável: erro no campo e nada é enviado; só responsáveis ativos na lista', async () => {
        await abrir();
        expect(Array.from(g<HTMLSelectElement>('responsavel').options).map((o) => o.text)).not.toContain('Bia');
        mudar('equipamento', '1');
        adicionar();
        await enviar();
        expect(g('responsavel-field-error')).not.toBeNull();
        expect(mocks.addLoan).not.toHaveBeenCalled();
    });

    it('focar o solicitante seleciona "Aluno", para digitar por cima', async () => {
        await abrir();
        const campo = g('solicitante');
        act(() => campo.focus());
        expect([campo.selectionStart, campo.selectionEnd]).toEqual([0, 'Aluno'.length]);
    });

    it('a data do resumo é a mesma do campo, nos dois idiomas e na volta', async () => {
        vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 1, 3, 14, 5) });
        try {
            await abrir();
            const [campo, resumo] = [g('data-emprestimo'), g('emprestimo-resumo-data')];
            expect(campo.value).toBe('03/02/2026, 14:05');
            expect(resumo.textContent).toBe(campo.value);
            act(() => definirIdioma('en'));
            await vi.waitFor(() => expect(campo.value).toBe('02/03/2026, 2:05 PM'));
            expect(resumo.textContent).toBe(campo.value);
            act(() => definirIdioma('pt'));
            await vi.waitFor(() => expect(campo.value).toBe('03/02/2026, 14:05'));
            expect(resumo.textContent).toBe(campo.value);
        } finally {
            vi.useRealTimers();
        }
    });
});

describe('convidado', () => {
    it('vê o aviso com Entrar, no idioma atual; com sessão o aviso não existe', async () => {
        await abrir();
        expect(g('guest-loan-notice')).toBeNull();
        fechar();

        mocks.usuario = null;
        await abrir();
        const aviso = g('guest-loan-notice');
        expect(aviso.getAttribute('role')).toBe('status');
        expect(aviso.previousElementSibling?.className).toBe('panel-subtitle');
        const entrar = vi.fn();
        document.addEventListener(EVENTO_ABRIR_LOGIN, entrar);
        fireEvent.click(aviso.querySelector('.guest-banner__login')!);
        document.removeEventListener(EVENTO_ABRIR_LOGIN, entrar);
        expect(entrar).toHaveBeenCalledTimes(1);
        act(() => definirIdioma('en'));
        expect(aviso.querySelector('.guest-banner__text')?.textContent).toBe('Sign in to save changes.');
        expect(aviso.querySelector('.guest-banner__login')?.textContent).toBe('Sign in');
    });

    it('não registra', async () => {
        mocks.usuario = null;
        await abrir();
        await enviar();
        expect(mocks.addLoan).not.toHaveBeenCalled();
    });
});

describe('conta de professor: "Devolver até"', () => {
    const professor = { ...editor, id: 10, nome: 'Prof. Rui', responsavelId: 4 };
    const aulas = [['07:00', '07:50'], ['07:50', '08:40'], ['08:40', '09:30']].map(([inicio, fim]) => ({ inicio, fim }));
    const opcao = (valor: string) => document.querySelector<HTMLButtonElement>(`[data-aulas="${valor}"]`)!;
    const ativa = () => document.querySelector<HTMLElement>('[data-aulas].active')?.dataset.aulas;

    beforeEach(() => {
        mocks.usuario = professor;
        // The clock below is set in the test machine's zone, so the school is there too.
        mocks.grade = { fuso: Intl.DateTimeFormat().resolvedOptions().timeZone, turnos: [{ id: 'manha', aulas }] };
    });
    afterEach(() => { vi.useRealTimers(); });
    const as = (h: number, m: number) => vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 15, h, m) });

    it('2 aulas por padrão; envia o próprio nome e o fim da aula escolhida, sem exigir os campos ocultos', async () => {
        as(7, 10);
        await abrir();
        expect(ativa()).toBe('2');
        expect(g('responsavel').required).toBe(false);
        expect(g('solicitante').required).toBe(false);
        expect(g('emprestimo-resumo-responsavel').textContent).toBe('Prof. Rui');
        fireEvent.click(opcao('3'));
        expect(opcao('3').getAttribute('aria-pressed')).toBe('true');
        expect(g('emprestimo-resumo-prazo').textContent).toContain('09:30');
        mudar('equipamento', '1');
        adicionar();
        await enviar();
        await vi.waitFor(() => expect(mocks.addLoan).toHaveBeenCalledTimes(1));
        expect(mocks.addLoan.mock.calls[0][0]).toMatchObject({
            aluno: 'Prof. Rui', responsavelId: '4', dataPrevistaDevolucaoISO: new Date(2026, 11, 15, 9, 30).toISOString()
        });
        // Registered: back to the default choice.
        await vi.waitFor(() => expect(ativa()).toBe('2'));
    });

    it('menos aulas no turno: cai para a maior que cabe', async () => {
        as(8, 45);
        await abrir();
        expect(opcao('2').disabled).toBe(true);
        expect(opcao('2').textContent).toContain('—');
        expect(ativa()).toBe('1');
        expect(g('prazo-outro').closest<HTMLElement>('.prazo-aulas-outro')!.hidden).toBe(true);
    });

    it('sem aulas restantes: outro horário, com a dica, e obrigatório para enviar', async () => {
        as(9, 25);
        await abrir();
        expect(ativa()).toBe('outro');
        expect(g('prazo-outro').closest<HTMLElement>('.prazo-aulas-outro')!.hidden).toBe(false);
        expect(document.querySelector<HTMLElement>('.prazo-aulas-dica')!.hidden).toBe(false);
        mudar('equipamento', '1');
        adicionar();
        await enviar();
        expect(mocks.showToast).toHaveBeenCalledWith(expect.any(String), 'warning');
        expect(mocks.addLoan).not.toHaveBeenCalled();
    });

    it('"Outro horário" abre o calendário no próprio clique', async () => {
        as(7, 10);
        await abrir();
        await vi.waitFor(() => expect((g('prazo-outro') as unknown as { _flatpickr?: object })._flatpickr).toBeDefined());
        fireEvent.click(opcao('outro'));
        expect(ativa()).toBe('outro');
        expect((g('prazo-outro') as unknown as { _flatpickr: { isOpen: boolean } })._flatpickr.isOpen).toBe(true);
    });
});

describe('card de devolução', () => {
    it('abre pelo cartão focável, sem botão Detalhes e sem aninhar role=button', () => {
        render(<CartaoEmprestimo loan={{
            id: 7, responsavel: 'Ana', aluno: 'Beto', itens: [], createdAt: new Date(), observacao: ''
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } as any} />);
        const card = document.querySelector('.devolucao-item') as HTMLElement;
        expect(card.querySelector('.detalhes-btn')).toBeNull();
        expect(card.getAttribute('tabindex')).toBe('0');
        expect(card.getAttribute('role')).toBeNull();
    });
});
