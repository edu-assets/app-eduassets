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
        // Rail: the label shows the action; expanded: the browser tooltip, as before.
        if (oculta) { btn.dataset.legenda = rotulo; btn.removeAttribute('title'); }
        else { btn.title = rotulo; delete btn.dataset.legenda; }
        if (icone) icone.textContent = oculta ? 'left_panel_open' : 'left_panel_close';
        dicasDosLinks();
    };

    // Rail shows icons only: the page name shows in the rail label (criarLegenda).
    const dicasDosLinks = (): void => {
        sidebar.querySelectorAll<HTMLElement>('.sidebar-nav .nav-link').forEach((link) => {
            const nome = link.querySelector('span:not(.material-symbols-outlined)')?.textContent?.trim();
            if (oculta && nome) link.dataset.legenda = nome;
            else delete link.dataset.legenda;
        });
        // Account: the user's name on the photo, or "Entrar" on the guest's sign-in icon.
        const conta = sidebar.querySelector<HTMLElement>('#user-menu-trigger, #btn-auth-toggle');
        const nomeConta = conta?.matches('#user-menu-trigger')
            ? conta.querySelector('.user-menu-name')?.textContent?.trim()
            : conta?.textContent?.replace(/^\s*login\s*/, '').trim();
        if (conta) {
            if (oculta && nomeConta) conta.dataset.legenda = nomeConta;
            else delete conta.dataset.legenda;
        }
    };

    // The footer is re-rendered on sign-in and sign-out.
    const rodape = document.getElementById('sidebar-footer');
    if (rodape) new MutationObserver(() => dicasDosLinks()).observe(rodape, { childList: true });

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
    criarLegenda(sidebar);
}

/**
 * Rail label: the name of the icon under the pointer or the keyboard focus, in a dark label beside it
 * (one fixed element on <body>, so the narrow rail never clips it). Hover waits a short moment; moving to
 * the next icon keeps it up; keyboard focus shows it at once. Escape, leaving, clicking or scrolling hide it.
 * Screen readers already get each name from the link itself, so the label is aria-hidden.
 */
function criarLegenda(sidebar: HTMLElement): void {
    const legenda = document.createElement('div');
    legenda.className = 'sidebar-legenda';
    legenda.setAttribute('aria-hidden', 'true');
    // The text changes per icon: keep the i18n scan from restoring the first one.
    legenda.setAttribute('data-i18n-exclude', '');
    document.body.appendChild(legenda);

    const MARGEM = 8;
    let alvo: HTMLElement | null = null;
    let timer = 0;
    const visivel = (): boolean => legenda.classList.contains('is-visivel');

    const esconder = (): void => {
        window.clearTimeout(timer);
        alvo = null;
        legenda.classList.remove('is-visivel');
    };

    const mostrar = (el: HTMLElement): void => {
        const texto = el.dataset.legenda;
        if (!texto || !sidebar.classList.contains('is-recolhida')) return;
        alvo = el;
        legenda.textContent = texto;
        const r = el.getBoundingClientRect();
        const meia = legenda.offsetHeight / 2;
        const centro = Math.min(Math.max(r.top + r.height / 2, meia + MARGEM), window.innerHeight - meia - MARGEM);
        legenda.style.left = `${Math.round(r.right + 12)}px`;
        legenda.style.top = `${Math.round(centro)}px`;
        legenda.classList.add('is-visivel');
    };

    const doEvento = (e: Event): HTMLElement | null =>
        (e.target instanceof Element ? e.target.closest<HTMLElement>('[data-legenda]') : null);

    sidebar.addEventListener('pointerover', (e) => {
        if (e.pointerType !== 'mouse') return;
        const el = doEvento(e);
        if (!el || el === alvo) return;
        window.clearTimeout(timer);
        if (visivel()) mostrar(el);
        else timer = window.setTimeout(() => mostrar(el), 300);
    });
    sidebar.addEventListener('pointerout', (e) => {
        const el = doEvento(e);
        if (!el || el.contains(e.relatedTarget as Node | null)) return;
        window.clearTimeout(timer);
        // A short grace period lets the pointer reach the next icon without a new wait.
        timer = window.setTimeout(esconder, 120);
    });
    sidebar.addEventListener('focusin', (e) => {
        const el = doEvento(e);
        if (el?.matches(':focus-visible')) mostrar(el);
    });
    sidebar.addEventListener('focusout', esconder);
    sidebar.addEventListener('click', esconder);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && visivel()) esconder(); });
    window.addEventListener('scroll', esconder, true);
    window.addEventListener('resize', esconder);
}