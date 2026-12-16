import { renderUserMenuAutenticado, renderUserMenuConvidado } from './templates.js';
import { applyGuestMode } from '../../core/auth/guestMode.js';
import type { AuthUser } from '../../types/index.js';

export interface AuthEls {
    sidebarFooter: HTMLElement;
    form: HTMLFormElement;
    emailInput: HTMLInputElement;
    senhaInput: HTMLInputElement;
    erro: HTMLElement;
    btnEntrar: HTMLButtonElement;
    btnContinuarConvidado: HTMLButtonElement;
}

export function renderAuthStatus(els: AuthEls, autenticado: boolean, usuario: AuthUser | null): void {
    els.sidebarFooter.classList.toggle('user-menu', autenticado);
    els.sidebarFooter.innerHTML = autenticado && usuario
        ? renderUserMenuAutenticado(usuario)
        : renderUserMenuConvidado();

    document.body.classList.toggle('guest-mode', !autenticado);
    document.body.classList.toggle('editor-mode', autenticado && usuario?.nivelAcesso === 'EDITOR');
    // Teacher account: the loan form drops Responsável/Solicitante (the API fills them) and asks for the return.
    document.body.classList.toggle('professor-mode', autenticado && usuario?.nivelAcesso === 'EDITOR' && usuario.responsavelId != null);

    // Sign-in lives in the sidebar and, on phones, in the top bar: the Início hero has no login button.
    applyGuestMode(!autenticado);
}

export function mostrarErroLogin(els: AuthEls, mensagem: string): void {
    els.erro.textContent = mensagem;
    els.erro.style.display = mensagem ? 'block' : 'none';
}
