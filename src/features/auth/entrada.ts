import { restaurarRotaPosLogin } from '../../core/auth/rotaPosLogin.js';
import { isLoginRoute, PRIVACY_ROUTE_HASH, resolveEntryDestination, setEntryRoute, TERMS_ROUTE_HASH } from '../../core/layout/entryRoute.js';
import { abrirLegal, abrirLogin, fecharEntrada, type TelaLegal } from '../../core/layout/telaEntrada.js';
import { isAcessoConvidadoAutorizado, isAutenticado } from '../../core/state/authStore.js';

/** Resolved the first time someone gets in, signed in or as a guest (see initAuth). */
let liberarEntrada: () => void = () => undefined;
export const primeiraEntrada = new Promise<void>((resolve) => { liberarEntrada = resolve; });

/** Signed in or chose the guest mode: show the app. */
export function entrarNoApp(): void {
    // After an expiry, reopen the panel the user was on (the router still applies permissions).
    if (isAutenticado()) restaurarRotaPosLogin();
    setEntryRoute('app');
    fecharEntrada();
    liberarEntrada();
}

export function mostrarTelaLogin(): void {
    setEntryRoute('login');
    abrirLogin();
}

export function mostrarTelaLegal(tela: TelaLegal): void {
    setEntryRoute(tela);
    abrirLegal(tela);
}

export function fecharTelaLegal(): void {
    if (isAutenticado() || isAcessoConvidadoAutorizado()) {
        setEntryRoute('app');
        fecharEntrada();
    } else {
        mostrarTelaLogin();
    }
}

/** The address bar changed (link, Back/Forward): follow it. */
export function sincronizarRotaDeEntrada(): void {
    const hash = window.location.hash;
    if (hash === TERMS_ROUTE_HASH || hash === PRIVACY_ROUTE_HASH) {
        mostrarTelaLegal(hash === TERMS_ROUTE_HASH ? 'terms' : 'privacy');
        return;
    }
    if (resolveEntryDestination(hash, isAutenticado(), isAcessoConvidadoAutorizado()) === 'login') {
        mostrarTelaLogin();
        return;
    }
    if (isLoginRoute()) setEntryRoute('app');
    fecharEntrada();
}
