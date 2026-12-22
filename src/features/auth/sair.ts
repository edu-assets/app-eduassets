import { recebeNotificacoes } from '../../core/auth/permissions.js';
import { registrarLogoutExplicito } from '../../core/auth/sessionTimeout.js';
import { logoutSession } from '../../core/api/auth.js';
import { setEntryRoute } from '../../core/layout/entryRoute.js';
import { desativarDispositivoSilenciosamente } from '../../core/notifications/pushNotifications.js';
import { isAutenticado, sair } from '../../core/state/authStore.js';
import { t, traduzirErro } from '../../core/state/i18nStore.js';
import { confirmarAcao, showToast } from '../../core/ui/index.js';

/** Explicit sign-out (user menu, Minha conta, "Sair agora"): the next person on this tab starts at Início. */
export async function sairExplicitamente(): Promise<void> {
    if (!isAutenticado()) return;
    await removerNotificacoesDoDispositivo();
    registrarLogoutExplicito();
    void sair();
    setEntryRoute('login');
    showToast(t('feedback.sessao_encerrada'), 'success');
}

/** Ends every session of the account, this one included. The others stop only if the server answers, so a failure keeps this one. */
export async function sairDeTodosOsAparelhos(): Promise<void> {
    if (!isAutenticado()) return;
    const confirmado = await confirmarAcao({
        titulo: 'conta.sair_todos', mensagem: 'conta.sair_todos_mensagem', rotuloConfirmar: 'conta.sair_todos', variante: 'warning', icone: 'logout',
    });
    if (!confirmado) return;
    try {
        await logoutSession(true);
    } catch (erro) {
        showToast(traduzirErro(erro, 'feedback.erro_sair_todos'), 'error');
        return;
    }
    registrarLogoutExplicito();
    void sair(false);
    setEntryRoute('login');
    showToast(t('feedback.sessoes_encerradas'), 'success');
}

/**
 * Explicit sign-out only: stop pushes to this device (a shared school computer must not keep receiving them).
 * Runs before sair() because the request needs the session. Idle expiry deliberately does not call this.
 */
async function removerNotificacoesDoDispositivo(): Promise<void> {
    if (!recebeNotificacoes()) return;
    await desativarDispositivoSilenciosamente();
}
