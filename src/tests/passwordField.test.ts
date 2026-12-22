import { describe, expect, it } from 'vitest';

import { avaliarSenha, senhaAtendeRegras } from '../shared/components/passwordField.js';

describe('avaliarSenha', () => {
    it('avalia cada regra', () => {
        expect(avaliarSenha('Abcdefghij1#')).toEqual({ tamanho: true, bytes: true, minuscula: true, maiuscula: true, numero: true, especial: true });
        expect(avaliarSenha('abc')).toMatchObject({ tamanho: false, maiuscula: false, numero: false, especial: false });
    });

    it('conta bytes UTF-8, não caracteres', () => {
        const ok = `Aa1#${'é'.repeat(34)}`; // 4 + 68 = 72 bytes
        const longa = `Aa1#${'é'.repeat(35)}`; // 74 bytes
        expect(avaliarSenha(ok).bytes).toBe(true);
        expect(avaliarSenha(longa).bytes).toBe(false);
        expect(senhaAtendeRegras(longa)).toBe(false);
    });

    it('letra acentuada conta como símbolo', () => {
        expect(avaliarSenha('Abcdefghij1é').especial).toBe(true);
        expect(avaliarSenha('Abcdefghij1x').especial).toBe(false);
    });
});
