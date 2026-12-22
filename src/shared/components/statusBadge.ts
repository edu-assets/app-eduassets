import { escapeHtml } from '../../core/utils/sanitize.js';
import { t } from '../../core/state/i18nStore.js';

interface StatusInfo {
    texto: string;
    modificador: string;
}

export const STATUS_MAP: Record<string, StatusInfo> = {
    agendado: { texto: 'shared.statusBadge.agendado', modificador: 'agendado' },
    aberto: { texto: 'shared.statusBadge.aberto', modificador: 'aberto' },
    devolvido: { texto: 'shared.statusBadge.devolvido', modificador: 'devolvido' },
    nao_retirado: { texto: 'shared.statusBadge.nao_retirado', modificador: 'nao-retirado' },
    desativado: { texto: 'shared.statusBadge.desativado', modificador: 'desativado' },
    esgotado: { texto: 'dashboard.estoque_esgotado', modificador: 'esgotado' },
    'estoque-baixo': { texto: 'dashboard.estoque_baixo', modificador: 'estoque-baixo' }
};

/**
 * The one status indicator: icon (from status-badge.css, hidden from assistive tech), state color and a label
 * that names the state. `modificador` picks the state; `texto` is the visible label, escaped here.
 */
export function renderStatusIndicator(modificador: string, texto: string, classeExtra = ''): string {
    const classes = ['status-badge', `status-badge--${modificador}`, classeExtra].filter(Boolean).join(' ');
    return `<span class="${classes}">${escapeHtml(texto)}</span>`;
}

export function renderStatusBadge(status: string): string {
    const info = STATUS_MAP[status];
    return info ? renderStatusIndicator(info.modificador, t(info.texto)) : renderStatusIndicator('default', status);
}
