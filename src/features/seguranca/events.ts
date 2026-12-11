import { setButtonLoading } from '../../shared/dom/buttonLoading.js';
import { limparErroCampo, sinalizarErroCampo } from '../../shared/forms/fieldErrors.js';
import { showToast } from '../../core/ui/index.js';
import { t, traduzirErro } from '../../core/state/i18nStore.js';
import { bloquearSeConvidado } from '../../core/auth/guestGate.js';
import { getUsuario, atualizarUsuarioLocal } from '../../core/state/authStore.js';
import { fetchMe } from '../../core/api/auth.js';
import { SENHA_ATUAL_INCORRETA, trocarSenha, validarTrocaSenha } from './service.js';
import { alternarFormSenha, mostrarErro, renderInfoConta } from './render.js';
import type { SegurancaEls, SegurancaEstado } from './render.js';

/** Refreshes only the Segurança panel (no global auth notification, so session data is not reloaded). */
export async function atualizarPainelAposTroca(els: SegurancaEls): Promise<void> {
    const atual = getUsuario();
    if (!atual) return;
    try {
        atualizarUsuarioLocal(await fetchMe());
    } catch {
        atualizarUsuarioLocal({ ...atual, senhaAlteradaEm: new Date().toISOString() });
    }
    renderInfoConta(els, getUsuario());
}

export function attachSegurancaEvents(els: SegurancaEls, estado: SegurancaEstado): void {
    els.btnToggleSenha.addEventListener('click', () => {
        if (bloquearSeConvidado()) return;
        alternarFormSenha(els, estado, !estado.formAberto);
        if (estado.formAberto) els.inputAtual.focus();
    });

    els.btnCancelar.addEventListener('click', () => {
        alternarFormSenha(els, estado, false);
        els.btnToggleSenha.focus();
    });

    // "Confirmar" checked while typing: an error as soon as the typed text stops matching the new password, after a
    // short pause (one announcement per pause, not per key), and at once on leaving the field. Matching clears it.
    let pausa = 0;
    const conferirConfirmacao = (final: boolean): void => {
        window.clearTimeout(pausa);
        const nova = els.inputNova.value;
        const confirmar = els.inputConfirmar.value;
        const diverge = confirmar !== '' && confirmar !== nova && (final || !nova.startsWith(confirmar));
        if (!diverge) {
            if (els.inputConfirmar.getAttribute('aria-invalid') === 'true') limparErroCampo(els.inputConfirmar);
            return;
        }
        const sinalizar = () => sinalizarErroCampo(els.inputConfirmar, t('validation.seguranca.confirmacao_incorreta'), false);
        if (final) sinalizar();
        else pausa = window.setTimeout(sinalizar, 500);
    };
    els.inputConfirmar.addEventListener('input', () => conferirConfirmacao(false));
    els.inputConfirmar.addEventListener('blur', () => conferirConfirmacao(true));
    els.inputNova.addEventListener('input', () => {
        if (els.inputConfirmar.value) conferirConfirmacao(false);
    });

    els.formSenha.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (bloquearSeConvidado() || els.btnSalvar.disabled) return;

        mostrarErro(els, '');
        const problema = validarTrocaSenha(els.inputAtual.value, els.inputNova.value, els.inputConfirmar.value);
        if (problema) {
            // Aviso inline no campo relacionado à regra violada.
            const vazio = [els.inputAtual, els.inputNova, els.inputConfirmar].find((i) => !i.value);
            const alvo = vazio
                ?? (problema === 'validation.seguranca.confirmacao_incorreta' ? els.inputConfirmar : els.inputNova);
            sinalizarErroCampo(alvo, t(problema));
            return;
        }
        setButtonLoading(els.btnSalvar, true);

        try {
            await trocarSenha(els.inputAtual.value, els.inputNova.value, els.inputConfirmar.value);
            showToast('Senha alterada com sucesso', 'success');
            alternarFormSenha(els, estado, false);
            await atualizarPainelAposTroca(els);
        } catch (erro) {
            // Wrong current password: said on that field, where the fix is.
            if (erro instanceof Error && erro.message === SENHA_ATUAL_INCORRETA) {
                sinalizarErroCampo(els.inputAtual, t(erro.message));
            } else {
                mostrarErro(els, traduzirErro(erro, 'feedback.erro_alterar_senha'));
            }
        } finally {
            setButtonLoading(els.btnSalvar, false);
        }
    });
}