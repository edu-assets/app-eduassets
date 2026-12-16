import { describe, expect, it } from 'vitest';
import { guiaRapidoDisponivel } from '../features/inicio/guiaRapido.js';

const resposta = (status: number, tipo: string) => async () => new Response(null, { status, headers: { 'content-type': tipo } });

describe('guia rÃ¡pido no InÃ­cio', () => {
    it('aparece sÃ³ quando o arquivo Ã© um PDF', async () => {
        expect(await guiaRapidoDisponivel(resposta(200, 'application/pdf'))).toBe(true);
        expect(await guiaRapidoDisponivel(resposta(200, 'text/html'))).toBe(false); // SPA fallback
        expect(await guiaRapidoDisponivel(resposta(404, 'application/pdf'))).toBe(false);
        expect(await guiaRapidoDisponivel(async () => { throw new Error('offline'); })).toBe(false);
    });
});

describe('urlGuiaRapido', () => {
    it('abre o guia do idioma da pÃ¡gina', async () => {
        const { urlGuiaRapido } = await import('../features/inicio/guiaRapido.js');
        expect(urlGuiaRapido('en')).toBe('/docs/guia-rapido/en.html');
        expect(urlGuiaRapido('pt-BR')).toBe('/docs/guia-rapido/pt.html');
    });
});
