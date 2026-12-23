// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { aulasRestantes, fimAposAulas, fimDoDiaEscolar, type GradeHoraria } from '../core/utils/gradeHoraria.js';
import { limitePrazo } from '../features/emprestimo/prazoAulas.js';
import { erroProfessorVinculado, montarPayloadAtualizacaoUsuario, opcoesProfessorVinculado } from '../features/cadastros/logic.js';
import { mapEmprestimo } from '../core/state/loanMapper.js';
import type { Emprestimo } from '../types/index.js';

const GRADE: GradeHoraria = {
    fuso: 'America/Sao_Paulo',
    turnos: [
        { id: 'manha', aulas: [['07:00', '07:50'], ['07:50', '08:40'], ['08:40', '09:30'], ['09:30', '10:20'], ['10:40', '11:30'], ['11:30', '12:20']].map(([inicio, fim]) => ({ inicio, fim })) },
        { id: 'tarde', aulas: [['13:00', '13:50'], ['13:50', '14:40']].map(([inicio, fim]) => ({ inicio, fim })) },
        { id: 'noite', aulas: [['19:00', '19:50'], ['21:50', '22:40']].map(([inicio, fim]) => ({ inicio, fim })) }
    ]
};

const em = (hhmm: string, dia = 15): Date => {
    return new Date(`2026-12-${dia}T${hhmm}:00-03:00`);
};
const hora = (d: Date | null) => d?.toLocaleTimeString('pt-BR', { timeZone: GRADE.fuso, hour: '2-digit', minute: '2-digit' }) ?? null;

describe('grade horária', () => {
    it('counts lessons from the one under way, skipping the break', () => {
        expect(hora(fimAposAulas(em('07:10'), 1, GRADE))).toBe('07:50');
        expect(hora(fimAposAulas(em('07:10'), 2, GRADE))).toBe('08:40');
        expect(hora(fimAposAulas(em('09:40'), 2, GRADE))).toBe('11:30');
    });

    it('a lesson ending within 10 minutes does not count', () => {
        expect(hora(fimAposAulas(em('07:45'), 1, GRADE))).toBe('08:40');
    });

    it('never crosses the shift: fewer lessons left gives null', () => {
        expect(hora(fimAposAulas(em('11:00'), 2, GRADE))).toBe('12:20');
        expect(fimAposAulas(em('11:00'), 3, GRADE)).toBeNull();
    });

    it('between shifts counts from the next one; after the last lesson nothing is left', () => {
        expect(hora(fimAposAulas(em('12:40'), 1, GRADE))).toBe('13:50');
        expect(aulasRestantes(em('22:35'), GRADE)).toEqual([]);
    });

    it('school day ends at the last lesson', () => {
        expect(hora(fimDoDiaEscolar(em('08:00'), GRADE))).toBe('22:40');
        expect(fimDoDiaEscolar(em('22:30'), GRADE)).toEqual(em('22:40'));
    });

    it('uses the school time, whatever the time zone of the device', () => {
        const utc = { ...GRADE, fuso: 'UTC' };
        expect(fimAposAulas(new Date('2026-12-15T07:10:00Z'), 1, utc)).toEqual(new Date('2026-12-15T07:50:00Z'));
        const toquio = { ...GRADE, fuso: 'Asia/Tokyo' };
        expect(fimAposAulas(new Date('2026-12-14T22:10:00Z'), 1, toquio)).toEqual(new Date('2026-12-14T22:50:00Z'));
    });
});

describe('prazo do professor', () => {
    it('a loan now ends by the school day; a reservation may run 15 days', () => {
        const agora = em('08:00');
        expect(hora(limitePrazo(agora, GRADE, agora))).toBe('22:40');
        const reserva = em('08:00', 17);
        expect(limitePrazo(reserva, GRADE, agora).getTime() - reserva.getTime()).toBe(15 * 24 * 3_600_000);
    });
});

describe('professor vinculado (Cadastros)', () => {
    const responsaveis = [
        { id: 1, nome: 'Ana', ativo: true },
        { id: 2, nome: 'Bruno', ativo: true },
        { id: 3, nome: 'Carla', ativo: false }
    ];
    const usuarios = [{ id: 10, responsavelId: 1 }, { id: 11, responsavelId: null }];

    it('offers active people not linked to another account, keeping the edited account own link', () => {
        expect(opcoesProfessorVinculado(usuarios, responsaveis).map((o) => o.label)).toEqual(['Bruno']);
        expect(opcoesProfessorVinculado(usuarios, responsaveis, 10).map((o) => o.label)).toEqual(['Ana', 'Bruno']);
    });

    it('only an Editor can be a teacher account', () => {
        expect(erroProfessorVinculado('ADMINISTRADOR', '2')).toBe('validation.cadastros.professor_so_editor');
        expect(erroProfessorVinculado('EDITOR', '2')).toBeNull();
        expect(erroProfessorVinculado('ADMINISTRADOR', '')).toBeNull();
    });

    it('sends the link only when it changes, and null to unlink', () => {
        const original = { nome: 'Ana', login: 'ana@escola.br', nivelAcesso: 'EDITOR' as const, responsavelId: 1 };
        const base = { nome: 'Ana', login: 'ana@escola.br', nivelAcesso: 'EDITOR' };
        expect(montarPayloadAtualizacaoUsuario(original, { ...base, responsavelId: '1' })).toEqual({});
        expect(montarPayloadAtualizacaoUsuario(original, { ...base, responsavelId: '' })).toEqual({ responsavelId: null });
        expect(montarPayloadAtualizacaoUsuario(original, { ...base, responsavelId: '2' })).toEqual({ responsavelId: 2 });
    });
});

describe('empréstimo de outra pessoa', () => {
    it('is restricted when the API withholds the responsible person', () => {
        const base = { id: 1, status: 'ABERTO', solicitanteNome: 'Convidado', dataRetirada: '2026-12-15T10:00:00Z', createdAt: '2026-12-15T10:00:00Z', itens: [] };
        expect(mapEmprestimo({ ...base, responsavelId: null, responsavel: null } as unknown as Emprestimo).restrito).toBe(true);
        expect(mapEmprestimo({ ...base, responsavelId: 4, responsavel: { id: 4, nome: 'Ana' } } as unknown as Emprestimo).restrito).toBe(false);
    });
});
