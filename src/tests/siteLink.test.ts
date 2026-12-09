// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { URL_SITE, initLinksDoSite } from '../core/layout/siteLink.js';
import { definirIdioma } from '../core/state/i18nStore.js';

describe('links "Voltar ao site"', () => {
    afterEach(() => {
        definirIdioma('pt');
        document.body.innerHTML = '';
    });

    it('apontam para a landing no idioma atual e acompanham a troca de idioma', () => {
        definirIdioma('pt');
        document.body.innerHTML = `
            <a class="nav-link" data-link-site href="#">Voltar ao site</a>
            <a class="icon-btn" data-link-site href="#"></a>`;
        initLinksDoSite();
        const links = [...document.querySelectorAll<HTMLAnchorElement>('a[data-link-site]')];
        expect(links.map((l) => l.href)).toEqual([URL_SITE.pt, URL_SITE.pt]);

        definirIdioma('en');
        expect(links.map((l) => l.href)).toEqual([URL_SITE.en, URL_SITE.en]);
    });
});
