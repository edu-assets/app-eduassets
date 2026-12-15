// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => localStorage.setItem('eduassets_lang', 'pt'));
import { definirIdioma, initI18n, t } from '../core/state/i18nStore.js';

const tick = () => new Promise((r) => setTimeout(r, 0)); // lets the MutationObserver run

// Regression (15/12): the page translator stamped the key of "Falta escolher" on the Novo empréstimo summary and
// then wrote "Falta escolher" over the responsável the person had just chosen.
describe('tradução automática de textos reescritos pelo app', () => {
    it('não devolve o texto antigo quando o app troca um texto já traduzido', async () => {
        document.body.innerHTML = '<dl><dd id="campo">—</dd></dl><button id="acao"><span class="rotulo">Confirmar retirada</span></button>';
        initI18n();
        const campo = document.getElementById('campo')!;
        campo.textContent = t('emprestimo.resumo_falta_escolher');
        await tick();
        campo.textContent = 'Marina Souza';
        await tick();
        expect(campo.textContent).toBe('Marina Souza');

        const rotulo = document.querySelector<HTMLElement>('#acao .rotulo')!;
        rotulo.textContent = t('devolucao.resolver');
        await tick();
        expect(rotulo.textContent).toBe('Resolver');
    });

    it('continua traduzindo na troca de idioma, inclusive o texto novo que o app escreveu', async () => {
        document.body.innerHTML = '<p><span id="a">Confirmar retirada</span></p>';
        initI18n();
        const a = document.getElementById('a')!;
        a.textContent = 'Resolver';
        await tick();
        definirIdioma('en');
        expect(a.textContent).toBe(t('devolucao.resolver'));
        expect(a.textContent).not.toBe('Resolver');
        definirIdioma('pt');
        expect(a.textContent).toBe('Resolver');
    });
});
