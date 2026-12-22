import { describe, expect, it, vi } from 'vitest';
import { consumirTokenRecuperacaoDaUrl, extrairTokenRecuperacao } from '../features/auth/recuperacao.js';

const TOKEN = 'A'.repeat(21) + '_-' + 'b'.repeat(20);

describe('password recovery link handling', () => {
    it('accepts only a 43-character URL-safe token in the fragment', () => {
        expect(extrairTokenRecuperacao(`#redefinir-senha=${TOKEN}`)).toBe(TOKEN);
        expect(extrairTokenRecuperacao('#redefinir-senha=short')).toBeNull();
        expect(extrairTokenRecuperacao(`#redefinir-senha=${TOKEN}x`)).toBeNull();
        expect(extrairTokenRecuperacao(`#login`)).toBeNull();
    });

    it('removes the token from the address bar and history after reading it', () => {
        const replaceState = vi.fn();
        vi.stubGlobal('window', {
            location: { hash: `#redefinir-senha=${TOKEN}`, pathname: '/', search: '' },
            history: { state: null, replaceState },
        });
        expect(consumirTokenRecuperacaoDaUrl()).toBe(TOKEN);
        expect(replaceState).toHaveBeenCalledWith(null, '', '/#login');
        vi.unstubAllGlobals();
    });

    it('leaves other routes untouched', () => {
        const replaceState = vi.fn();
        vi.stubGlobal('window', { location: { hash: '#app', pathname: '/', search: '' }, history: { state: null, replaceState } });
        expect(consumirTokenRecuperacaoDaUrl()).toBeNull();
        expect(replaceState).not.toHaveBeenCalled();
        vi.unstubAllGlobals();
    });
});
