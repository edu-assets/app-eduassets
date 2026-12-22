// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LoanUI } from '../types/index.js';

const estado = vi.hoisted(() => ({
    autenticado: true,
    abertos: [] as unknown[],
    historico: { items: [] as unknown[] },
    listenersAbertos: [] as Array<() => void>,
    listenersHistorico: [] as Array<() => void>,
    listenersSessao: [] as Array<() => void>
}));

vi.mock('../core/state/authStore.js', async (original) => ({
    ...await original<object>(),
    isAutenticado: () => estado.autenticado,
    subscribe: (cb: () => void) => { estado.listenersSessao.push(cb); return () => undefined; }
}));
vi.mock('../core/state/loanStore.js', async (original) => ({
    ...await original<object>(),
    getLoansAbertos: () => estado.abertos,
    getHistorico: () => estado.historico,
    subscribe: (cb: () => void) => { estado.listenersAbertos.push(cb); return () => undefined; },
    subscribeHistorico: (cb: () => void) => { estado.listenersHistorico.push(cb); return () => undefined; }
}));

import { SugestoesSolicitante } from '../features/emprestimo/EmprestimoPainel.js';
import { coletarSolicitantes, LIMITE_SOLICITANTES } from '../features/emprestimo/solicitantes.js';

function loan(aluno: string, criado = 0): LoanUI {
    return { aluno, createdAt: new Date(criado) } as unknown as LoanUI;
}

function opcoes(list: HTMLDataListElement): string[] {
    return Array.from(list.options).map((option) => option.value);
}

describe('coletarSolicitantes', () => {
    it('remove duplicados ignorando espaços e maiúsculas, mantendo a grafia mais recente', () => {
        const nomes = coletarSolicitantes([
            loan('  Ana Silva ', 1),
            loan('ana silva', 3),
            loan('ANA SILVA', 2),
            loan('Bruno', 1)
        ]);
        expect(nomes).toEqual(['ana silva', 'Bruno'].sort((a, b) => a.localeCompare(b)));
    });

    it('ignora nomes vazios e ordena alfabeticamente', () => {
        expect(coletarSolicitantes([loan('Zeca'), loan('   '), loan('Ana'), loan('bia')]))
            .toEqual(['Ana', 'bia', 'Zeca']);
    });

    it('limita a 200 nomes, após ordenar', () => {
        const loans = Array.from({ length: 250 }, (_, i) => loan(`Aluno ${String(i).padStart(3, '0')}`));
        const nomes = coletarSolicitantes(loans);
        expect(nomes).toHaveLength(LIMITE_SOLICITANTES);
        expect(nomes[0]).toBe('Aluno 000');
        expect(nomes[199]).toBe('Aluno 199');
    });
});

describe('SugestoesSolicitante', () => {
    const abrir = () => render(<SugestoesSolicitante />).container.querySelector('datalist')!;
    afterEach(cleanup);

    beforeEach(() => {
        estado.autenticado = true;
        estado.abertos = [loan('Carla', 1), loan('Ana', 2)];
        estado.historico = { items: [loan('carla', 3), loan('Diego', 4)] };
        estado.listenersAbertos = [];
        estado.listenersHistorico = [];
        estado.listenersSessao = [];
    });

    it('preenche com nomes distintos de abertos e histórico para usuário autenticado', () => {
        const list = abrir();
        expect(opcoes(list)).toEqual(['Ana', 'carla', 'Diego'].sort((a, b) => a.localeCompare(b)));
    });

    it('convidado nunca recebe sugestões', () => {
        estado.autenticado = false;
        const list = abrir();
        expect(list.options).toHaveLength(0);
    });

    it('repopula quando os stores notificam', () => {
        const list = abrir();
        estado.abertos = [loan('Eva', 5)];
        act(() => estado.listenersAbertos.forEach((cb) => cb()));
        expect(opcoes(list)).toContain('Eva');
        expect(opcoes(list)).not.toContain('Ana');
    });

    it('esvazia o datalist ao trocar de sessão', () => {
        const list = abrir();
        expect(list.options.length).toBeGreaterThan(0);
        // authDataSync empties the stores in the same notification that ends the session.
        estado.abertos = [];
        estado.historico = { items: [] };
        act(() => estado.listenersSessao.forEach((cb) => cb()));
        expect(list.options).toHaveLength(0);
    });

    it('ao sair, esvazia mesmo com dados ainda nos stores', () => {
        const list = abrir();
        estado.autenticado = false;
        act(() => estado.listenersSessao.forEach((cb) => cb()));
        expect(list.options).toHaveLength(0);
    });
});
