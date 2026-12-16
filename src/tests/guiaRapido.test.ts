import { describe, expect, it } from 'vitest';
import { guiaRapidoDisponivel } from '../features/inicio/guiaRapido.js';

const resposta = (status: number, tipo: string) => async () => new Response(null, { status, headers: { 'content-type': tipo } });

describe('guia rápido no Início', () => {
    it('aparece só quando o arquivo é um PDF', async () => {
        expect(await guiaRapidoDisponivel(resposta(200, 'application/pdf'))).toBe(true);
        expect(await guiaRapidoDisponivel(resposta(200, 'text/html'))).toBe(false); // SPA fallback
        expect(await guiaRapidoDisponivel(resposta(404, 'application/pdf'))).toBe(false);
        expect(await guiaRapidoDisponivel(async () => { throw new Error('offline'); })).toBe(false);
    });
});
