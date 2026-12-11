import { EVENTO_PAINEL_ATIVADO } from './appRoutes.js';
import { subscribe as subscribeI18n } from '../state/i18nStore.js';

/**
 * 60-30-10: the ink-blue band (the 30) frames the app as an L, the sidebar plus a band behind each screen's
 * title and subtitle. The band is a background of the scroll area (it scrolls away with the title) sized to
 * the active screen's header, measured on screen change, resize and language switch only (never on scroll).
 * Screens without a title header (Início, 404) get no band.
 */
const SELETOR_CABECALHO = ':scope > .panel-title, :scope > .panel-subtitle, :scope > .dashboard-header-row';

/** Layout offsets, not client rects: the panel enters with a translate, which a client rect would include. */
function fundoNoMain(el: HTMLElement, main: HTMLElement): number {
    let y = el.offsetHeight;
    let no: HTMLElement | null = el;
    while (no && no !== main) {
        y += no.offsetTop;
        no = no.offsetParent as HTMLElement | null;
    }
    return y;
}

export function initFaixaCabecalho(): void {
    const main = document.querySelector<HTMLElement>('.main-content');
    if (!main) return;

    const medir = (): void => {
        const painel = main.querySelector<HTMLElement>('.panel.active');
        const partes = painel ? Array.from(painel.querySelectorAll<HTMLElement>(SELETOR_CABECALHO)) : [];
        if (!partes.length) {
            main.classList.remove('tem-faixa');
            main.style.removeProperty('--faixa-h');
            return;
        }
        main.classList.add('tem-faixa');
        const folga = parseFloat(getComputedStyle(main).getPropertyValue('--faixa-folga')) || 0;
        const fim = Math.max(...partes.map((parte) => fundoNoMain(parte, main)));
        main.style.setProperty('--faixa-h', `${Math.round(fim + folga)}px`);
    };

    document.addEventListener(EVENTO_PAINEL_ATIVADO, () => requestAnimationFrame(medir));
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => medir()).observe(main);
    subscribeI18n(() => requestAnimationFrame(medir));
    // Web fonts change the title's line height after first paint; nothing resizes, so measure again.
    document.fonts?.ready.then(() => requestAnimationFrame(medir)).catch(() => {});
    medir();
}
