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

    applyGuestMode(!autenticado);
}

export function mostrarErroLogin(els: AuthEls, mensagem: string): void {
    els.erro.textContent = mensagem;
    els.erro.style.display = mensagem ? 'block' : 'none';
}
