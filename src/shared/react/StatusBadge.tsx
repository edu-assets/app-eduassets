import { t } from '../../core/state/i18nStore.js';
import { cx } from './classes.js';

const STATUS_MAP: Record<string, { texto: string; modificador: string }> = {
    agendado: { texto: 'shared.statusBadge.agendado', modificador: 'agendado' },
    aberto: { texto: 'shared.statusBadge.aberto', modificador: 'aberto' },
    devolvido: { texto: 'shared.statusBadge.devolvido', modificador: 'devolvido' },
    nao_retirado: { texto: 'shared.statusBadge.nao_retirado', modificador: 'nao-retirado' },
    desativado: { texto: 'shared.statusBadge.desativado', modificador: 'desativado' },
    esgotado: { texto: 'dashboard.estoque_esgotado', modificador: 'esgotado' },
    'estoque-baixo': { texto: 'dashboard.estoque_baixo', modificador: 'estoque-baixo' }
};

/** The one status indicator: icon and color come from status-badge.css, the label names the state. */
export function IndicadorStatus({ modificador, texto, className }: { modificador: string; texto: string; className?: string }) {
    return <span className={cx('status-badge', `status-badge--${modificador}`, className)}>{texto}</span>;
}

export function StatusBadge({ status }: { status: string }) {
    const info = STATUS_MAP[status];
    return info
        ? <IndicadorStatus modificador={info.modificador} texto={t(info.texto)} />
        : <IndicadorStatus modificador="default" texto={status} />;
}
