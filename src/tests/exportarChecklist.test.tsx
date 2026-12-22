// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Equipamento } from '../types/index.js';

const store = vi.hoisted(() => {
    window.matchMedia ??= (() => ({ matches: false, addEventListener: () => {} })) as unknown as typeof window.matchMedia;
    return { lista: [] as unknown[], avisar: new Set<() => void>() };
});
vi.mock('../core/state/equipamentoStore.js', () => ({
    getEquipamentos: () => store.lista,
    subscribe: (fn: () => void) => { store.avisar.add(fn); return () => store.avisar.delete(fn); }
}));

import { ExportarPainel } from '../features/exportar/ExportarPainel.js';

const equipamento = (id: number) => ({ id, modelo: `Modelo ${id}`, categoria: { nome: 'Cat' } }) as unknown as Equipamento;
const atualizar = (...ids: number[]) => act(() => {
    store.lista = ids.map(equipamento);
    store.avisar.forEach((fn) => fn());
});
const caixas = () => [...document.querySelectorAll<HTMLInputElement>('.exportar-equip-checkbox')];
const marcados = () => caixas().filter((cb) => cb.checked).map((cb) => cb.value);

describe('Exportar: lista de equipamentos', () => {
    beforeEach(() => { store.lista = []; });
    afterEach(cleanup);

    it('primeira renderizacao: todos marcados', () => {
        render(<ExportarPainel />);
        atualizar(1, 2);
        expect(marcados()).toEqual(['1', '2']);
    });

    it('re-renderizar (atualizacao ao vivo) preserva o que o usuario desmarcou e marca os novos', () => {
        render(<ExportarPainel />);
        atualizar(1, 2, 3);
        fireEvent.click(caixas()[1]!);

        atualizar(1, 2, 3, 4);

        expect(marcados()).toEqual(['1', '3', '4']);
    });
});
