// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { atualizarResumo, formatarDataLocal } from '../features/exportar/render.js';
import type { ExportarEls } from '../features/exportar/render.js';
import { definirIdioma } from '../core/state/i18nStore.js';

function montar(): ExportarEls {
    document.body.innerHTML = `<input id="tipo" value="emprestimos"><input id="fmt" value="csv">
        <input id="ini" value="2026-12-01"><input id="fim" value="2026-12-31"><span id="rt"></span><span id="rp"></span><span id="rf"></span>`;
    const el = (id: string) => document.getElementById(id) as HTMLElement;
    return {
        tipoDadosInput: el('tipo'), formatoInput: el('fmt'), dataInicialInput: el('ini'), dataFinalInput: el('fim'),
        resumoTipo: el('rt'), resumoPeriodo: el('rp'), resumoFormato: el('rf')
    } as unknown as ExportarEls;
}

describe('Exportar: período no idioma da interface', () => {
    afterEach(() => definirIdioma('pt'));

    it('formats the summary period in Portuguese and in English', () => {
        const els = montar();
        definirIdioma('pt');
        atualizarResumo(els);
        expect(els.resumoPeriodo.textContent).toBe('01/12/2026 a 31/12/2026');
        definirIdioma('en');
        atualizarResumo(els);
        expect(els.resumoPeriodo.textContent).toBe('12/01/2026 to 12/31/2026');
    });

    it('keeps the calendar day (no time-zone shift) and shows a dash when empty', () => {
        definirIdioma('pt');
        expect(formatarDataLocal('2026-01-01')).toBe('01/01/2026');
        expect(formatarDataLocal('')).toBe('—');
    });
});
