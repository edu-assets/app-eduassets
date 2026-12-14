import { closeModal, openModal, showToast } from '../../core/ui/index.js';
import { entrar, entrarComoConvidado, sair, isAutenticado, isAcessoConvidadoAutorizado, subscribe } from '../../core/state/authStore.js';
import { isLoginRoute, resolveEntryDestination, setEntryRoute, TERMS_ROUTE_HASH, PRIVACY_ROUTE_HASH } from '../../core/layout/entryRoute.js';
import { renderAuthStatus, mostrarErroLogin } from './render.js';
import type { AuthEls } from './render.js';
import { traduzirErro, t, definirIdioma, getIdioma, subscribe as subscribeI18n } from '../../core/state/i18nStore.js';
import { setButtonLoading } from '../../shared/dom/buttonLoading.js';
import { mostrarFormularioLogin } from './passwordRecovery.js';
import { definirTema, getTemaResolvido, subscribe as subscribeTheme } from '../../core/state/themeStore.js';
import { isAdmin } from '../../core/auth/permissions.js';
import { desativarDispositivoSilenciosamente } from '../../core/notifications/pushNotifications.js';
import { EVENTO_SAIR_SOLICITADO, registrarLogoutExplicito } from '../../core/auth/sessionTimeout.js';
import { EVENTO_ABRIR_LOGIN } from '../../core/auth/guestMode.js';
import { restaurarRotaPosLogin } from '../../core/auth/rotaPosLogin.js';

export function attachAuthEvents(els: AuthEls, onInitialAccess: () => void = () => undefined): void {
    els.sidebarFooter.addEventListener('click', async (e) => {
        const target = e.target as HTMLElement;

        const trigger = target.closest<HTMLElement>('#user-menu-trigger');
        if (trigger) {
            e.stopPropagation();
            const dropdown = document.getElementById('user-menu-dropdown');
            const aberto = dropdown?.classList.toggle('active');
            trigger.setAttribute('aria-expanded', String(!!aberto));
            return;
        }

        if (target.closest('#btn-user-menu-sair, #conta-sair')) {
            fecharDropdown();
            await sairExplicitamente();
            return;
        }

        if (target.closest('#btn-auth-toggle')) {
            mostrarTelaLogin(els);
            return;
        }

        if (target.closest('.user-menu-item.nav-link, #btn-user-menu-ajuda')) {
            fecharDropdown();
        }
    });

    document.addEventListener('click', (e) => {
        const target = e.target as Node;
        if (!els.sidebarFooter.contains(target)) fecharDropdown();

        const legalTrigger = (e.target as HTMLElement).closest<HTMLElement>('[data-open-terms], [data-open-privacy]');
        if (legalTrigger) {
            e.preventDefault();
            mostrarTelaLegal(legalTrigger.hasAttribute('data-open-privacy') ? 'privacy' : 'terms');
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') fecharDropdown();
    });

    els.btnHeroLogin?.addEventListener('click', async () => {
        if (isAutenticado()) {
            await removerNotificacoesDoDispositivo();
            registrarLogoutExplicito();
            void sair().then(() => {
                setEntryRoute('login');
                showToast(t('feedback.sessao_encerrada'), 'success');
            });
            return;
        }
        mostrarTelaLogin(els);
    });

    els.btnContinuarConvidado.addEventListener('click', () => {
        entrarComoConvidado();
        mostrarErroLogin(els, '');
        setEntryRoute('app');
        closeModal('modal-login');
        onInitialAccess();
    });
    els.form.addEventListener('submit', (event) => {
        event.preventDefault();
        void fazerLogin(els, onInitialAccess);
    });
    document.querySelectorAll<HTMLElement>('[data-terms-close], [data-privacy-close]').forEach((button) => {
        button.addEventListener('click', () => fecharTelaLegal(els));
    });
    els.emailInput.addEventListener('input', () => mostrarErroLogin(els, ''));
    els.senhaInput.addEventListener('input', () => mostrarErroLogin(els, ''));
    window.addEventListener('hashchange', () => sincronizarRotaLogin(els));
    // "Sair agora" in the session-expiry warning: same explicit sign-out as the user menu.
    window.addEventListener(EVENTO_SAIR_SOLICITADO, (evento) => {
        evento.preventDefault();
        void sairExplicitamente();
    });
    attachEntryPreferences();
    // "Entrar" do banner de convidado: mesmo caminho do botão do hero.
    document.addEventListener(EVENTO_ABRIR_LOGIN, () => mostrarTelaLogin(els));

    subscribe(({ autenticado, usuario }) => renderAuthStatus(els, autenticado, usuario));
}

/** Explicit sign-out (user menu, "Sair agora"): the next person on this tab starts at Início. */
async function sairExplicitamente(): Promise<void> {
    if (!isAutenticado()) return;
    await removerNotificacoesDoDispositivo();
    registrarLogoutExplicito();
    void sair();
    setEntryRoute('login');
    showToast(t('feedback.sessao_encerrada'), 'success');
}

/**
 * Explicit sign-out only: stop pushes to this device (a shared school computer must not keep receiving them).
 * Runs before sair() because the request needs the session. Idle expiry deliberately does not call this.
 */
async function removerNotificacoesDoDispositivo(): Promise<void> {
    if (!isAdmin()) return;
    await desativarDispositivoSilenciosamente();
}

function attachEntryPreferences(): void {
    document.querySelectorAll<HTMLButtonElement>('[data-entry-language]').forEach((button) => {
        button.addEventListener('click', () => {
            const idioma = button.dataset.entryLanguage;
            if (idioma === 'pt' || idioma === 'en') definirIdioma(idioma);
        });
    });

    document.querySelector<HTMLButtonElement>('[data-entry-theme-toggle]')?.addEventListener('click', () => {
        definirTema(getTemaResolvido() === 'dark' ? 'light' : 'dark');
    });

    updateEntryLanguageSelection();
    updateEntryThemeSelection();
    subscribeI18n(() => {
        updateEntryLanguageSelection();
        updateEntryThemeSelection();
    });
    subscribeTheme(updateEntryThemeSelection);
}

function updateEntryLanguageSelection(): void {
    document.querySelectorAll<HTMLButtonElement>('[data-entry-language]').forEach((button) => {
        const active = button.dataset.entryLanguage === getIdioma();
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
        if (active) button.setAttribute('aria-current', 'true');
        else button.removeAttribute('aria-current');
    });
}

function updateEntryThemeSelection(): void {
    const button = document.querySelector<HTMLButtonElement>('[data-entry-theme-toggle]');
    if (!button) return;
    const dark = getTemaResolvido() === 'dark';
    const label = t(dark ? 'auth.tema_ativar_claro' : 'auth.tema_ativar_escuro');
    button.setAttribute('aria-pressed', String(dark));
    button.setAttribute('aria-label', label);
    button.title = label;
}

function mostrarTelaLogin(els: AuthEls): void {
    mostrarErroLogin(els, '');
    mostrarFormularioLogin();
    setEntryRoute('login');
    const modal = document.getElementById('modal-login');
    if (!modal?.classList.contains('active')) openModal('modal-login');
    els.emailInput.focus();
}

type TelaLegal = 'terms' | 'privacy';
const MODAL_LEGAL: Record<TelaLegal, string> = { terms: 'modal-terms', privacy: 'modal-privacy' };

function mostrarTelaLegal(tela: TelaLegal): void {
    closeModal('modal-login');
    closeModal(MODAL_LEGAL[tela === 'terms' ? 'privacy' : 'terms']);
    setEntryRoute(tela);
    openModal(MODAL_LEGAL[tela]);
}

function fecharTelaLegal(els: AuthEls): void {
    closeModal('modal-terms');
    closeModal('modal-privacy');
    const destino = isAutenticado() || isAcessoConvidadoAutorizado() ? 'app' : 'login';
    setEntryRoute(destino);
    if (destino === 'login') {
        openModal('modal-login');
        els.emailInput.focus();
    }
}

function sincronizarRotaLogin(els: AuthEls): void {
    if (window.location.hash === TERMS_ROUTE_HASH || window.location.hash === PRIVACY_ROUTE_HASH) {
        mostrarTelaLegal(window.location.hash === TERMS_ROUTE_HASH ? 'terms' : 'privacy');
        return;
    }

    const destino = resolveEntryDestination(
        window.location.hash,
        isAutenticado(),
        isAcessoConvidadoAutorizado()
    );

    if (destino === 'login') {
        mostrarTelaLogin(els);
        return;
    }

    closeModal('modal-terms');
    closeModal('modal-privacy');
    if (isLoginRoute()) setEntryRoute('app');
    if (document.getElementById('modal-login')?.classList.contains('active')) {
        closeModal('modal-login');
    }
}

function fecharDropdown(): void {
    document.getElementById('user-menu-dropdown')?.classList.remove('active');
    document.getElementById('user-menu-trigger')?.setAttribute('aria-expanded', 'false');
}

async function fazerLogin(els: AuthEls, onInitialAccess: () => void): Promise<void> {
    if (els.btnEntrar.disabled) return;
    const login = els.emailInput.value.trim();
    const senha = els.senhaInput.value;

    if (!login || !senha) {
        mostrarErroLogin(els, t('auth.informe_login_senha'));
        return;
    }

    setButtonLoading(els.btnEntrar, true);
    els.btnContinuarConvidado.disabled = true;
    try {
        await entrar(login, senha);
        // After an expiry, reopen the panel the user was on (the router still applies permissions).
        restaurarRotaPosLogin();
        setEntryRoute('app');
        closeModal('modal-login');
        els.emailInput.value = '';
        els.senhaInput.value = '';
        showToast(t('feedback.login_realizado'), 'success');
        onInitialAccess();
    } catch (erro) {
        mostrarErroLogin(els, traduzirErro(erro, 'feedback.erro_entrar'));
    } finally {
        setButtonLoading(els.btnEntrar, false);
        els.btnContinuarConvidado.disabled = false;
    }
}
