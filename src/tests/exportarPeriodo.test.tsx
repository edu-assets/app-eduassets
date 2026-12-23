// @vitest-environment jsdom
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { beforeAll, afterEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
    window.matchMedia ??= (() => ({ matches: false, addEventListener: () => {} })) as unknown as typeof window.matchMedia;
});

import { carregarIngles, definirIdioma } from '../core/state/i18nStore.js';
import { ExportarPainel } from '../features/exportar/ExportarPainel.js';
import { formatarDataLocal } from '../features/exportar/periodo.js';

beforeAll(carregarIngles);

const resumo = () => document.getElementById('resumo-periodo')!.textContent;
const visivel = (id: string) => document.getElementById(`${id}-visivel`) as HTMLInputElement | null;

/** Picks a date the way the calendar does: flatpickr sets the value and fires `change`. */
async function escolher(id: string, valor: string): Promise<void> {
    await waitFor(() => expect(visivel(id)).not.toBeNull());
    const input = document.getElementById(id) as HTMLInputElement & { _flatpickr: { setDate: (v: string, avisar: boolean) => void } };
    act(() => input._flatpickr.setDate(valor, true));
}

describe('Exportar: período no idioma da interface', () => {
    afterEach(() => { cleanup(); definirIdioma('pt'); });

    it('formats the summary period in Portuguese and in English', async () => {
        definirIdioma('pt');
        render(<ExportarPainel />);
        await escolher('data-inicial', '2026-12-01');
        await escolher('data-final', '2026-12-31');
        expect(resumo()).toBe('01/12/2026 a 31/12/2026');
        act(() => definirIdioma('en'));
        expect(resumo()).toBe('12/01/2026 to 12/31/2026');
        // The rebuilt fields keep the chosen dates, in the new format.
        await waitFor(() => expect(visivel('data-inicial')?.value).toBe('12/01/2026'));
        expect(visivel('data-final')?.value).toBe('12/31/2026');
    });

    it('keeps the calendar day (no time-zone shift) and shows a dash when empty', () => {
        definirIdioma('pt');
        expect(formatarDataLocal('2026-01-01')).toBe('01/01/2026');
        expect(formatarDataLocal('')).toBe('—');
    });
});
