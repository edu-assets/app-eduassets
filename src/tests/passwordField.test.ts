// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../core/state/i18nStore.js', () => ({ t: (k: string) => k, getIdioma: () => 'pt', traduzirErro: (e: unknown) => (e as Error).message }));

import { avaliarSenha, aprimorarCampoSenha, senhaAtendeRegras } from '../shared/components/passwordField.js';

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

describe('aprimorarCampoSenha', () => {
    beforeEach(() => { document.body.innerHTML = '<div><input type="password" id="p"></div>'; });

    it('alterna a visibilidade com aria-pressed e rótulo', () => {
        const input = document.getElementById('p') as HTMLInputElement;
        aprimorarCampoSenha(input);
        const botao = document.querySelector<HTMLButtonElement>('.password-field__toggle')!;
        expect(botao.getAttribute('aria-pressed')).toBe('false');
        expect(botao.getAttribute('aria-label')).toBe('password.mostrar');
        botao.click();
        expect(input.type).toBe('text');
        expect(botao.getAttribute('aria-pressed')).toBe('true');
        expect(botao.getAttribute('aria-label')).toBe('password.ocultar');
        expect(botao.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    });

    it('checklist atualiza ao digitar e é idempotente', () => {
        const input = document.getElementById('p') as HTMLInputElement;
        aprimorarCampoSenha(input, { checklist: true });
        aprimorarCampoSenha(input, { checklist: true });
        expect(document.querySelectorAll('.password-rules').length).toBe(1);
        input.value = 'abc';
        input.dispatchEvent(new Event('input'));
        expect(document.querySelector('[data-regra="minuscula"]')?.getAttribute('data-state')).toBe('met');
        expect(document.querySelector('[data-regra="maiuscula"]')?.getAttribute('data-state')).toBe('unmet');
        expect(document.querySelector('[aria-live="polite"]')?.textContent).toBe('password.resumo'.replace('{n}', '1').replace('{total}', '6'));
    });
});
