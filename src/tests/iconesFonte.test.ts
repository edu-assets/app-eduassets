import { describe, expect, it } from 'vitest';
import { abrirFonte, FONTE_APP, FONTE_COMPLETA, FONTE_GUIA, lerFonte, palavrasDoCodigo } from '../../scripts/subset-icons.mjs';

describe('icon font', () => {
    it('has every icon named in the code: run "npm run icons" when this fails', async () => {
        const [completa, app] = await Promise.all([abrirFonte(FONTE_COMPLETA), abrirFonte(FONTE_APP)]);
        const icones = palavrasDoCodigo().filter((nome) => completa.codigo(nome) !== null);
        expect(icones).toEqual(expect.arrayContaining(['home', 'laptop', 'expand_more', 'content_copy', 'chevron_right', 'counter_3']));
        expect(icones.filter((nome) => app.codigo(nome) === null)).toEqual([]);
    });

    it('is small (base64), and the quick guide uses the same file', () => {
        const app = lerFonte(FONTE_APP);
        expect(app.length).toBeLessThan(130_000);
        expect(app).toBe(lerFonte(FONTE_GUIA));
    });
});
