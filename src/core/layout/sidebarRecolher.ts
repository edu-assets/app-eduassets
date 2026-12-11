import { t, subscribe as subscribeI18n } from '../state/i18nStore.js';

/** Desktop only: the sidebar folds into a narrow rail. Visible by default; the choice persists per browser. */
const CHAVE = 'eduassets_sidebar_oculta';

function lerPreferencia(): boolean {
    try {
        return localStorage.getItem(CHAVE) === '1';
    } catch {
        return false;
    }
}

function salvarPreferencia(oculta: boolean): void {
    try {
        if (oculta) localStorage.setItem(CHAVE, '1');
        else localStorage.removeItem(CHAVE);
    } catch {
        /* storage blocked: the choice lasts for this visit only */
    }
}

export function initSidebarRecolher(): void {
    const sidebar = document.getElementById('sidebar');
    const btn = document.getElementById('btn-sidebar-recolher');
    if (!sidebar || !btn) return;
    const icone = btn.querySelector('.material-symbols-outlined');
    let oculta = lerPreferencia();

    const aplicar = (): void => {
        sidebar.classList.toggle('is-recolhida', oculta);
        btn.setAttribute('aria-expanded', String(!oculta));
        const rotulo = t(oculta ? 'shell.mostrar_menu' : 'shell.ocultar_menu');
        btn.setAttribute('aria-label', rotulo);
        btn.title = rotulo;
        if (icone) icone.textContent = oculta ? 'left_panel_open' : 'left_panel_close';
        dicasDosLinks();
    };

    // Rail shows icons only: the page name becomes the link's tooltip.
    const dicasDosLinks = (): void => {
        sidebar.querySelectorAll<HTMLElement>('.sidebar-nav .nav-link').forEach((link) => {
            const nome = link.querySelector('span:not(.material-symbols-outlined)')?.textContent?.trim();
            if (oculta && nome) link.title = nome;
            else link.removeAttribute('title');
        });
    };

    const fimAnimacao = (e: TransitionEvent): void => {
        if (e.target === sidebar && e.propertyName === 'width') sidebar.classList.remove('is-animando');
    };
    sidebar.addEventListener('transitionend', fimAnimacao);
    sidebar.addEventListener('transitioncancel', fimAnimacao);

    btn.addEventListener('click', () => {
        oculta = !oculta;
        sidebar.classList.add('is-animando');
        aplicar();
        salvarPreferencia(oculta);
        // Reduced motion has no transition, so no transitionend arrives.
        window.setTimeout(() => sidebar.classList.remove('is-animando'), 400);
    });

    // The page names are translated by the i18n scan; read them after it ran.
    subscribeI18n(() => requestAnimationFrame(aplicar));
    aplicar();
}
