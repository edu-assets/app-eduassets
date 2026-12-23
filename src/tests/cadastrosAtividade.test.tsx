// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PaginaAuditoria, RegistroAuditoria } from '../core/api/consultas.js';

const mocks = vi.hoisted(() => ({ listarAuditoria: vi.fn(), listarUsuarios: vi.fn(), criarProfessores: vi.fn() }));
vi.mock('../core/api/consultas.js', () => ({ listarAuditoria: mocks.listarAuditoria }));
vi.mock('../core/api/usuarios.js', () => ({ listarUsuarios: mocks.listarUsuarios, criarProfessores: mocks.criarProfessores }));
vi.mock('../core/auth/guestGate.js', () => ({ bloquearSeNaoAdmin: () => false }));

import { definirIdioma } from '../core/state/i18nStore.js';
import { Atividade } from '../features/cadastros/Atividade.js';
import { descreverAtividade, type NomesAtividade } from '../features/cadastros/descreverAtividade.js';
import { ListaProfessores } from '../features/cadastros/ListaProfessores.js';
import { lerListaProfessores } from '../features/cadastros/logic.js';
import { papelUsuario } from '../features/cadastros/service.js';

const nomes = {
    Emprestimo: { 1: 'Marina Souza · Aluno' }, Equipamento: { 2: 'Positivo T2072D', 6: 'Carregador' }, Usuario: {}, Ocorrencia: {}, Categoria: {}, Responsavel: { 3: 'Rafael Lima' },
} as unknown as NomesAtividade;
const registro = (dados: Partial<RegistroAuditoria>): RegistroAuditoria => ({
    id: 1, criadoEm: '2026-12-22T12:00:00.000Z', ator: { id: 1, nome: 'Admin' }, acao: 'UPDATE', entidade: 'Emprestimo', entidadeId: 1, campos: [], detalhes: null, ...dados,
});
const item = (equipamentoId: number, quantidade: number) => ({ equipamentoId, quantidade });
const flush = () => act(async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0)); });
const el = <T extends HTMLElement>(s: string): T => document.querySelector<T>(s)!;

beforeEach(() => definirIdioma('pt'));
afterEach(cleanup);

describe('descreverAtividade', () => {
    it('itens: só o que mudou, com o nome do equipamento', () => {
        const r = descreverAtividade(registro({ campos: ['itens'], detalhes: { antes: { itens: [item(2, 30), item(6, 1)] }, depois: { itens: [item(2, 28), item(6, 1)] } } }), nomes);
        expect(r).toEqual({ titulo: 'Empréstimo alterado', nome: 'Marina Souza · Aluno', linhas: ['Positivo T2072D: 30 para 28'] });
    });

    it('separa agendamento, devolução parcial, não retirado e desativação', () => {
        const titulo = (dados: Partial<RegistroAuditoria>) => descreverAtividade(registro(dados), nomes).titulo;
        expect(titulo({ acao: 'CREATE', detalhes: { depois: { status: 'AGENDADO' } } })).toBe('Agendamento criado');
        expect(titulo({ campos: ['dataAgendada'] })).toBe('Agendamento alterado');
        expect(titulo({ acao: 'RETURN', detalhes: { depois: { status: 'ABERTO' } } })).toBe('Devolução parcial');
        expect(titulo({ detalhes: { antes: { status: 'AGENDADO' }, depois: { status: 'NAO_RETIRADO' } } })).toBe('Agendamento não retirado');
        expect(titulo({ entidade: 'Responsavel', entidadeId: 3, detalhes: { antes: { ativo: true }, depois: { ativo: false } } })).toBe('Responsável desativado');
    });

    it('sem detalhes: diz quais campos mudaram e esconde os técnicos', () => {
        expect(descreverAtividade(registro({ entidade: 'Usuario', campos: ['nome', 'sessionVersion'] }), nomes))
            .toEqual({ titulo: 'Usuário alterado', nome: '', linhas: ['Alterado: Nome'] });
    });

    it('horários: só os turnos que mudaram; conferência: os números', () => {
        const antes = { manha: '07:00-07:50', tarde: '13:00-13:50', noite: null };
        expect(descreverAtividade(registro({ entidade: 'GradeHoraria', campos: ['turnos'], detalhes: { antes, depois: { ...antes, tarde: null } } }), nomes))
            .toEqual({ titulo: 'Horários das aulas alterados', nome: '', linhas: ['Tarde: 13:00-13:50 para sem aulas'] });
        expect(descreverAtividade(registro({ entidade: 'Conferencia', acao: 'CREATE', campos: ['itens'], detalhes: { depois: { modelos: 6, diferencas: 2 } } }), nomes))
            .toEqual({ titulo: 'Estoque conferido', nome: '', linhas: ['Modelos contados: 6. Diferenças: 2.'] });
    });

    it('toda ação da API tem um texto', () => {
        const acoes = ['WRITE_OFF', 'INVITE', 'PASSWORD_CHANGE', 'PASSWORD_RESET', 'PASSWORD_RESET_SELF', 'PASSWORD_RESET_REQUEST', 'LOGOUT', 'LOGOUT_ALL',
            'RFID_PROVISION', 'RFID_REVOKE', 'REOPEN', 'CONFIRM', 'RESOLVE', 'RETURN'];
        const verbos = (['Emprestimo', 'Ocorrencia', 'Equipamento', 'Categoria', 'Responsavel', 'Usuario'] as const)
            .flatMap((entidade) => (entidade === 'Emprestimo' || entidade === 'Ocorrencia' ? ['CREATE', 'UPDATE', 'DELETE'] : ['CREATE', 'UPDATE']).map((acao) => ({ entidade, acao })));
        for (const r of [...acoes.map((acao) => ({ acao })), ...verbos]) expect(descreverAtividade(registro(r), nomes).titulo).not.toContain('atividade.');
    });
});

describe('Atividade', () => {
    const pagina = (ids: number[], proximoCursor: number | null): PaginaAuditoria => ({ itens: ids.map((id) => registro({ id })), proximoCursor, nomes });
    beforeEach(() => {
        mocks.listarAuditoria.mockReset().mockResolvedValue(pagina([9, 8], 8));
        mocks.listarUsuarios.mockReset().mockResolvedValue([{ id: 4, nome: 'Rafael Lima' }]);
    });

    it('filtra e carrega mais a partir do cursor', async () => {
        render(<Atividade />);
        await flush();
        expect(document.querySelectorAll('.atividade-linha')).toHaveLength(2);

        mocks.listarAuditoria.mockResolvedValue(pagina([7], null));
        fireEvent.click(el('#btn-atividade-mais'));
        await flush();
        expect(mocks.listarAuditoria).toHaveBeenLastCalledWith(expect.objectContaining({ entidade: undefined }), 8);
        expect(document.querySelectorAll('.atividade-linha')).toHaveLength(3);
        expect(el('#btn-atividade-mais')).toBeNull();

        fireEvent.change(el('#atividade-pessoa'), { target: { value: '4' } });
        await flush();
        expect(mocks.listarAuditoria).toHaveBeenLastCalledWith(expect.objectContaining({ ator: 4 }), null);
        expect(document.querySelectorAll('.atividade-linha')).toHaveLength(1);
    });

    it('falha ao carregar oferece tentar de novo', async () => {
        mocks.listarAuditoria.mockRejectedValueOnce(new Error('x'));
        render(<Atividade />);
        await flush();
        fireEvent.click(el('#atividade-lista button'));
        await flush();
        expect(document.querySelectorAll('.atividade-linha')).toHaveLength(2);
    });
});

describe('lista de professores', () => {
    it('lê planilha, ponto e vírgula e formato de e-mail', () => {
        expect(lerListaProfessores('Ana Lima\tana@escola.com\n\nbruno@escola.com; Bruno Reis\r\n"Caio Dias" <caio@escola.com>')).toEqual({
            ok: true,
            pessoas: [{ nome: 'Ana Lima', login: 'ana@escola.com' }, { nome: 'Bruno Reis', login: 'bruno@escola.com' }, { nome: 'Caio Dias', login: 'caio@escola.com' }],
        });
    });

    it('aponta a linha com problema, lista vazia e mais de 60', () => {
        expect(lerListaProfessores('Ana; ana@escola.com\nSem Email')).toMatchObject({ ok: false, linha: 2 });
        expect(lerListaProfessores('ana@escola.com')).toMatchObject({ ok: false, linha: 1 });
        expect(lerListaProfessores(' \n')).toMatchObject({ ok: false, erro: 'validation.cadastros.lista_vazia' });
        expect(lerListaProfessores(Array.from({ length: 61 }, (_, i) => `P${i}; p${i}@e.com`).join('\n'))).toMatchObject({ ok: false, erro: 'validation.cadastros.lista_longa' });
    });

    it('mostra o resultado e devolve ao campo só os recusados', async () => {
        mocks.criarProfessores.mockResolvedValue([
            { nome: 'Ana', login: 'ana@escola.com', usuarioId: 5, conviteEnviado: true, erro: null },
            { nome: 'Bruno', login: 'bruno@escola.com', usuarioId: null, conviteEnviado: false, erro: 'backend.geral.registro_duplicado' },
        ]);
        const recarregar = vi.fn(async () => undefined);
        render(<ListaProfessores recarregar={recarregar} />);
        fireEvent.change(el('#lista-professores'), { target: { value: 'Ana; ana@escola.com\nBruno; bruno@escola.com' } });
        fireEvent.click(el('#lista-professores-enviar'));
        await flush();
        expect(recarregar).toHaveBeenCalled();
        expect(document.body.textContent).toContain('1 de 2 contas criadas');
        fireEvent.click(el('#lista-professores-corrigir'));
        expect(el<HTMLTextAreaElement>('#lista-professores').value).toBe('Bruno; bruno@escola.com');
    });
});

it('papelUsuario: conta ligada a um responsável é de professor', () => {
    const base = { id: 1, nome: 'A', login: 'a', createdAt: '', possuiCartaoRfid: false };
    expect(papelUsuario({ ...base, nivelAcesso: 'EDITOR', responsavelId: 3 })).toBe('cadastros.professor');
    expect(papelUsuario({ ...base, nivelAcesso: 'EDITOR' })).toBe('cadastros.editor');
});
