import { html, raw } from '../../core/utils/html.js';
import { AVATAR_CONVIDADO, renderAvatarUsuario } from '../../shared/components/kitVisual.js';
import { t } from '../../core/state/i18nStore.js';
import type { AuthUser } from '../../types/index.js';

export function renderUserMenuAutenticado(usuario: AuthUser): string {
    const nivelLabel = usuario.nivelAcesso === 'ADMINISTRADOR' ? t('cadastros.administrador') : t('cadastros.editor');

    return html`
        <button type="button" class="user-menu-trigger" id="user-menu-trigger"
            aria-expanded="false" aria-haspopup="true" aria-controls="user-menu-dropdown">
            ${raw(renderAvatarUsuario(usuario.id, 'user-menu-avatar user-menu-avatar--img'))}
            <span class="user-menu-info">
                <span class="user-menu-name">${usuario.nome}</span>
                <span class="user-menu-role">${nivelLabel}</span>
            </span>
            <span class="material-symbols-outlined user-menu-chevron">expand_more</span>
        </button>
        <div class="user-menu-dropdown" id="user-menu-dropdown">
            <a href="#app/conta" class="user-menu-item nav-link" data-panel="panel-conta">
                <span class="icon-badge icon-badge--sm icon-badge--neutral">
                    <span class="material-symbols-outlined">account_circle</span>
                </span>
                ${t('conta.titulo')}
            </a>
            <button type="button" class="user-menu-item" id="btn-user-menu-ajuda" data-ajuda-tela>
                <span class="icon-badge icon-badge--sm icon-badge--neutral">
                    <span class="material-symbols-outlined">help</span>
                </span>
                ${t('conta.ajuda_desta_tela')}
            </button>
            <button type="button" class="user-menu-item user-menu-item-danger" id="btn-user-menu-sair">
                <span class="icon-badge icon-badge--sm icon-badge--error">
                    <span class="material-symbols-outlined">logout</span>
                </span>
                ${t('auth.sair')}
            </button>
        </div>
    `;
}

export function renderUserMenuConvidado(): string {
    return html`
        <img src="${AVATAR_CONVIDADO}" alt="" class="user-menu-avatar user-menu-avatar--img" width="40" height="40">
        <span class="user-menu-info">
            <span class="user-menu-name">${t('auth.modo_convidado')}</span>
            <span class="user-menu-role">${t('convidado.somente_leitura')}</span>
        </span>
        <button type="button" class="auth-status-action" id="btn-auth-toggle">
            <span class="material-symbols-outlined">login</span> ${t('shell.entrar')}
        </button>
    `;
}
