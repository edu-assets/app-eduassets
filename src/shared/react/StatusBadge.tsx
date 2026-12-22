import { t } from '../../core/state/i18nStore.js';
import { STATUS_MAP } from '../components/statusBadge.js';
import { cx } from './classes.js';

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
