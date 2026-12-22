import { applyGuestMode, EVENTO_ABRIR_LOGIN } from '../../core/auth/guestMode.js';
import { restaurarRotaPosLogin } from '../../core/auth/rotaPosLogin.js';
import { EVENTO_SAIR_SOLICITADO } from '../../core/auth/sessionTimeout.js';
import { resolveEntryDestination, setEntryRoute } from '../../core/layout/entryRoute.js';
import { abrirLegal, abrirLogin } from '../../core/layout/telaEntrada.js';
import { getUsuario, iniciarSessao, isAcessoConvidadoAutorizado, isAutenticado, subscribe } from '../../core/state/authStore.js';
import { mostrarTelaLogin, primeiraEntrada, sincronizarRotaDeEntrada } from './entrada.js';
import { getTokenRecuperacao } from './recuperacao.js';
import { sairExplicitamente } from './sair.js';

/** Access level as body classes: CSS hides or locks what the guest, the editor or the teacher does not use. */
function refletirSessao(): void {
    const usuario = isAutenticado() ? getUsuario() : null;
    const editor = usuario?.nivelAcesso === 'EDITOR';
    document.body.classList.toggle('guest-mode', !usuario);
    document.body.classList.toggle('editor-mode', editor);
    // Teacher account: the loan form drops Responsável/Solicitante (the API fills them) and asks for the return.
    document.body.classList.toggle('professor-mode', editor && usuario?.responsavelId != null);
    applyGuestMode(!usuario);
}

/** Restores the session and resolves once the app may be shown: at once, or after the login card is answered. */
export async function initAuth(): Promise<void> {
    window.addEventListener('hashchange', sincronizarRotaDeEntrada);
    // "Sair agora" in the session-expiry warning: same explicit sign-out as the user menu.
    window.addEventListener(EVENTO_SAIR_SOLICITADO, (evento) => {
        evento.preventDefault();
        void sairExplicitamente();
    });
    document.addEventListener(EVENTO_ABRIR_LOGIN, mostrarTelaLogin);
    subscribe(refletirSessao);

    await iniciarSessao();
    refletirSessao();

    // An emailed recovery link always opens the login card on the new-password form.
    const comToken = getTokenRecuperacao() !== null;
    const destino = comToken ? 'login' : resolveEntryDestination(window.location.hash, isAutenticado(), isAcessoConvidadoAutorizado());

    if (destino === 'app') {
        // Session restored on load (e.g. card sign-in reloads the tab at #login): reopen the panel saved at expiry.
        if (isAutenticado()) restaurarRotaPosLogin();
        setEntryRoute('app');
        return;
    }
    setEntryRoute(destino);
    if (destino !== 'login') {
        abrirLegal(destino);
        return;
    }
    abrirLogin(comToken ? 'redefinir' : 'login');
    await primeiraEntrada;
}
