import { t } from '../state/i18nStore.js';
import { showToast } from './toast.js';

/**
 * Parts of the app download on demand (calendar, Excel, PDF, English). After a new version goes live, a tab left open
 * asks for files that no longer exist: the browser cannot recover from that without a reload, so the person is told.
 * Never reloads on its own: there may be a form half filled in.
 */
export function initNovaVersao(): void {
    window.addEventListener('vite:preloadError', () => {
        showToast(t('feedback.parte_indisponivel'), 'warning', {
            duration: 60_000,
            acao: { rotulo: t('feedback.recarregar_pagina'), aoClicar: () => window.location.reload() },
        });
    });
}
