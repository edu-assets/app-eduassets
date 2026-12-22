// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { calcularAtividade } from '../features/perfil/atividade.js';
import { Recentes } from '../features/perfil/ContaPainel.js';
import { t } from '../core/state/i18nStore.js';
import type { AuthUser, LoanUI, OcorrenciaUI } from '../types/index.js';

const eu = { id: 1, nome: 'Admin Demo', login: 'admin.demo', nivelAcesso: 'ADMINISTRADOR' } as AuthUser;
const loan = (id: number, autor: number, status: LoanUI['status'], data: string): LoanUI => ({
    id, numero: id, aluno: 'Turma', responsavel: 'Marina', responsavelId: 1, status, data,
    dataAgendada: null, dataPrevistaDevolucao: null, dataDevolucao: null, observacao: '',
    itens: [{ id: 1, nome: 'Positivo', quantidade: 2 }, { id: 2, nome: 'Mouse', quantidade: 1 }],
    criadoPor: { id: autor, nome: 'x' }
}) as LoanUI;
const oc = (status: OcorrenciaUI['status'], criador: number, resolvedor?: number): OcorrenciaUI => ({
    status, criadoPor: { id: criador, nome: 'x' }, resolvidoPor: resolvedor ? { id: resolvedor, nome: 'x' } : null
}) as OcorrenciaUI;

const recentes = (loans: LoanUI[]) => render(<ul><Recentes loans={loans} /></ul>).container;

describe('Minha conta: Sua atividade', () => {
    it('counts only what this person registered or resolved, oldest open loan first', () => {
        const a = calcularAtividade(eu,
            [loan(3, 1, 'aberto', '2026-12-11T10:00:00Z'), loan(2, 2, 'aberto', '2026-12-11T08:00:00Z'), loan(1, 1, 'agendado', '2026-12-11T07:00:00Z'), loan(4, 1, 'devolvido', '2026-12-10T07:00:00Z')],
            [oc('aberto', 1), oc('aberto', 2), oc('resolvidos', 2, 1), oc('resolvidos', 1, 2)])!;
        expect(a.emprestimosAbertos.map((l) => l.id)).toEqual([1, 3]);
        expect(a.ocorrenciasAbertas).toBe(1);
        expect(a.ocorrenciasResolvidas).toBe(1);
    });

    it('is empty without a signed-in user', () => {
        expect(calcularAtividade(null, [], [])).toBeNull();
    });

    it('lists who has the loan and what, and says so when there is nothing open', () => {
        expect(recentes([loan(1, 1, 'aberto', '2026-12-11T10:00:00Z')]).querySelector('.conta-recente-itens')?.textContent).toBe('2x Positivo · +1 item');
        expect(recentes([]).querySelector('.conta-recentes-vazio')).not.toBeNull();
    });

    it('says how many open loans are left out of the short list (F9)', () => {
        const quatro = [1, 2, 3, 4].map((id) => loan(id, 1, 'aberto', `2026-12-1${id}T10:00:00Z`));
        expect(recentes(quatro).textContent).toContain(t('conta.mais_emprestimo'));
        expect(recentes(quatro.slice(0, 3)).querySelector('.conta-recentes-vazio')).toBeNull();
    });
});
