import type { ButtonHTMLAttributes, Ref } from 'react';
import { cx } from './classes.js';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
    /** Spinner over the label; the button keeps its size and cannot be clicked. */
    carregando?: boolean;
    ref?: Ref<HTMLButtonElement>;
}

/** Button with the app's loading state (React counterpart of setButtonLoading). */
export function Botao({ carregando = false, disabled, className, children, type = 'button', ...resto }: Props) {
    return (
        <button type={type} {...resto} className={cx(className, carregando && 'is-loading')}
            disabled={disabled || carregando} aria-busy={carregando || undefined}>
            {carregando
                ? <><span className="btn-spinner" aria-hidden="true" /><span className="btn-label">{children}</span></>
                : children}
        </button>
    );
}
