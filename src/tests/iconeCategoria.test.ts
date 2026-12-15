// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { getIconeCategoria } from '../core/utils/equipamentoIcons.js';

describe('getIconeCategoria (renamed categories keep their icon)', () => {
    it('ignores case, accents, extra spaces and plurals', () => {
        expect(getIconeCategoria('Notebook')).toBe('laptop');
        expect(getIconeCategoria('  NOTEBOOKS ')).toBe('laptop');
        expect(getIconeCategoria('Caixas de  Som')).toBe('speaker');
        expect(getIconeCategoria('Monitores')).toBe('monitor');
        expect(getIconeCategoria('Carregadores USB')).toBe('usb');
        expect(getIconeCategoria('Fones de ouvido')).toBe('headphones');
    });
    it('falls back to the generic icon for unknown names', () => {
        expect(getIconeCategoria('Robótica')).toBe('devices_other');
        expect(getIconeCategoria('')).toBe('devices_other');
    });
});
