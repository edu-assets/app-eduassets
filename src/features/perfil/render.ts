import { t } from '../../core/state/i18nStore.js';
import { renderAvatarUsuario } from '../../shared/components/kitVisual.js';
import type { AuthUser } from '../../types/index.js';

export interface PerfilEls {
    nomeEl: HTMLElement | null;
    emailEl: HTMLElement | null;
    nivelEl: HTMLElement | null;
    avatarEl?: HTMLElement | null;
    papelEl?: HTMLElement | null;
}

export function renderPerfil(els: PerfilEls, usuario: AuthUser | null): void {
    if (els.nomeEl) els.nomeEl.textContent = usuario?.nome ?? '—';
    if (els.emailEl) els.emailEl.textContent = usuario?.login ?? '—';
    if (els.nivelEl) {
        els.nivelEl.textContent = usuario?.nivelAcesso === 'ADMINISTRADOR'
            ? t('cadastros.administrador')
            : (usuario?.nivelAcesso === 'EDITOR' ? t('cadastros.editor') : '—');
    }
    if (els.avatarEl) els.avatarEl.innerHTML = usuario ? renderAvatarUsuario(usuario.id, 'conta-avatar-img') : '';
    // What the access level allows, in one sentence: "Nível de acesso: Editor" alone meant nothing to a new teacher.
    if (els.papelEl) {
        els.papelEl.textContent = usuario?.nivelAcesso === 'ADMINISTRADOR'
            ? t('conta.papel_admin')
            : (usuario?.nivelAcesso === 'EDITOR' ? t('conta.papel_editor') : '');
    }
}