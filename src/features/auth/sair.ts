import { isAdmin } from '../../core/auth/permissions.js';
import { registrarLogoutExplicito } from '../../core/auth/sessionTimeout.js';
import { setEntryRoute } from '../../core/layout/entryRoute.js';
import { desativarDispositivoSilenciosamente } from '../../core/notifications/pushNotifications.js';
import { isAutenticado, sair } from '../../core/state/authStore.js';
import { t } from '../../core/state/i18nStore.js';
import { showToast } from '../../core/ui/index.js';

/** Explicit sign-out (user menu, Minha conta, "Sair agora"): the next person on this tab starts at Início. */
export async function sairExplicitamente(): Promise<void> {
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
