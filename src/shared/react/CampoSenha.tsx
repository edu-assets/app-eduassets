import { useEffect, useId, useRef, useState, type InputHTMLAttributes, type Ref } from 'react';
import { t } from '../../core/state/i18nStore.js';
import { avaliarSenha, REGRAS_SENHA } from '../components/passwordField.js';
import { Icone } from './Icone.js';

function Olho({ cortado }: { cortado: boolean }) {
    return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className="password-field__eye">
            {cortado
                ? <><path d="M17.94 17.94A10.9 10.9 0 0 1 12 19C5 19 1 12 1 12a18.5 18.5 0 0 1 5.06-5.94" /><path d="M9.9 4.24A9.1 9.1 0 0 1 12 5c7 0 11 7 11 7a18.5 18.5 0 0 1-2.16 3.19" /><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" /></>
                : <><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" /><circle cx="12" cy="12" r="3" /></>}
        </svg>
    );
}

function Regras({ senha, id }: { senha: string; id: string }) {
    const av = avaliarSenha(senha);
    const atendidas = REGRAS_SENHA.filter(({ regra }) => av[regra]).length;
    return (
        <>
            <ul className="password-rules" id={id}>
                {REGRAS_SENHA.map(({ regra, chave }) => {
                    const ok = av[regra];
                    return (
                        // The length ceiling is a technical limit nobody hits by accident: it only shows when it fails.
                        <li key={regra} data-regra={regra} data-state={ok ? 'met' : 'unmet'} hidden={regra === 'bytes' && ok}>
                            <Icone nome={ok ? 'check_circle' : 'radio_button_unchecked'} className="password-rules__icon" />
                            <span className="visually-hidden">{t(ok ? 'password.atendida' : 'password.pendente')}: </span>
                            <span>{t(chave)}</span>
                        </li>
                    );
                })}
            </ul>
            <p className="password-rules__summary visually-hidden" aria-live="polite">
                {t('password.resumo').replace('{n}', String(atendidas)).replace('{total}', String(REGRAS_SENHA.length))}
            </p>
        </>
    );
}

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value'> {
    value: string;
    /** Live rules below the field (only for new-password inputs). */
    regras?: boolean;
    /** Any change hides the password again (dialog closed, form sent): bump it, or pass the dialog's open flag. */
    ocultarQuando?: unknown;
    ref?: Ref<HTMLInputElement>;
}

/** Password input with show/hide and, optionally, the live rules checklist. Controlled. */
export function CampoSenha({ regras = false, ocultarQuando, value, ref, 'aria-describedby': descricao, ...resto }: Props) {
    const [visivel, setVisivel] = useState(false);
    const idRegras = `${useId()}-regras`;
    const input = useRef<HTMLInputElement | null>(null);
    useEffect(() => setVisivel(false), [ocultarQuando]);
    useEffect(() => {
        const form = input.current?.form;
        const ocultar = (): void => setVisivel(false);
        form?.addEventListener('submit', ocultar);
        return () => form?.removeEventListener('submit', ocultar);
    }, []);
    return (
        <>
            <div className="password-field">
                <input {...resto} type={visivel ? 'text' : 'password'} value={value}
                    aria-describedby={[descricao, regras && idRegras].filter(Boolean).join(' ') || undefined}
                    ref={(el) => { input.current = el; if (typeof ref === 'function') ref(el); else if (ref) ref.current = el; }} />
                <button type="button" className="password-field__toggle" aria-pressed={visivel}
                    aria-label={t(visivel ? 'password.ocultar' : 'password.mostrar')} onClick={() => setVisivel(!visivel)}>
                    <Olho cortado={visivel} />
                </button>
            </div>
            {regras && <Regras senha={value} id={idRegras} />}
        </>
    );
}
