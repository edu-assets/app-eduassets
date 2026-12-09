import { getIdioma, subscribe } from '../state/i18nStore.js';

/** Landing page (site-eduAssets) per app language; the site serves English under /en/. */
export const URL_SITE: Record<'pt' | 'en', string> = {
    pt: 'https://eduassets.tech/',
    en: 'https://eduassets.tech/en/'
};

function atualizarLinksDoSite(): void {
    const destino = URL_SITE[getIdioma()];
    document.querySelectorAll<HTMLAnchorElement>('a[data-link-site]').forEach((link) => {
        link.href = destino;
    });
}

/** "Back to the site" links (sidebar and sign-in screen): point to the landing page in the current language. */
export function initLinksDoSite(): void {
    atualizarLinksDoSite();
    subscribe(atualizarLinksDoSite);
}
