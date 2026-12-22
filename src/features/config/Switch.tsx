import type { ButtonHTMLAttributes } from 'react';
import { t } from '../../core/state/i18nStore.js';
import { cx } from '../../shared/react/classes.js';

/** On/off switch of the settings cards. */
export function Switch({ ativo, ...resto }: ButtonHTMLAttributes<HTMLButtonElement> & { ativo: boolean }) {
    return (
        <button type="button" {...resto} className={cx('config-switch', ativo && 'active')} role="switch" aria-checked={ativo}>
            <span className="config-switch-thumb" />
            {' '}
            <span className="config-switch-label">{t(ativo ? 'notif.ligado' : 'notif.desligado')}</span>
        </button>
    );
}
