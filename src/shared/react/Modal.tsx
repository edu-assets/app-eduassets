import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { t } from '../../core/state/i18nStore.js';
import { cx } from './classes.js';
import { Icone } from './Icone.js';
import { useEvento, useUltimo } from './hooks.js';

const FOCAVEIS = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface ModalProps {
    id: string;
    aberto: boolean;
    aoFechar: () => void;
    children: ReactNode;
    /** Extra classes of the box, e.g. "modal-box--md". */
    caixaClass?: string;
    className?: string;
    role?: 'dialog' | 'alertdialog';
    /** id of the title; ModalCabecalho uses `${id}-titulo`, the default here. */
    tituloId?: string;
    /** id of the text that explains the dialog (aria-describedby). */
    descricaoId?: string;
    /** false: neither Escape nor a click outside closes it (login, session warning). */
    fechaSozinho?: boolean;
    /** Runs before the focus trap; stopPropagation() there also skips the page's own shortcuts. */
    aoTeclar?: (e: KeyboardEvent<HTMLDivElement>) => void;
}

/**
 * Dialog: focus goes in when it opens, stays inside, and goes back when it closes; Escape and a click outside
 * close the topmost one. It stays in the page while closed, because the CSS animates `.active`.
 */
export function Modal({ id, aberto, aoFechar, children, caixaClass, className, role = 'dialog', tituloId = `${id}-titulo`, descricaoId, fechaSozinho = true, aoTeclar }: ModalProps) {
    const fundo = useRef<HTMLDivElement>(null);
    const caixa = useRef<HTMLDivElement>(null);
    const apertouNoFundo = useRef(false);
    const fechar = useUltimo(aoFechar);

    const focaveis = (): HTMLElement[] =>
        Array.from(caixa.current?.querySelectorAll<HTMLElement>(FOCAVEIS) ?? []).filter((el) => el.offsetParent !== null);

    // Read before the content's own effects run: they may already move the focus to their first field (the login card).
    const anterior = useRef<HTMLElement | null>(null);
    useLayoutEffect(() => { if (aberto) anterior.current = document.activeElement as HTMLElement | null; }, [aberto]);
    useEffect(() => {
        if (!aberto) return undefined;
        if (!caixa.current?.contains(document.activeElement)) (focaveis()[0] ?? caixa.current)?.focus();
        return () => anterior.current?.focus();
    }, [aberto]);

    useEvento<globalThis.KeyboardEvent>(document, 'keydown', (e) => {
        // A focused button that left the dialog ("remove item") drops the focus on the page: Tab brings it back.
        const perdeuFoco = e.key === 'Tab' && document.activeElement === document.body;
        if (!aberto || e.defaultPrevented || !(perdeuFoco || (fechaSozinho && e.key === 'Escape'))) return;
        const abertos = document.querySelectorAll('.modal-overlay.active:not(.modal-overlay--inline)');
        if (abertos[abertos.length - 1] !== fundo.current) return;
        e.preventDefault();
        if (perdeuFoco) (focaveis()[0] ?? caixa.current)?.focus();
        else fechar.current();
    });

    return (
        <div ref={fundo} id={id} className={cx('modal-overlay', className, aberto && 'active')}
            onKeyDown={(e) => {
                aoTeclar?.(e);
                if (e.key !== 'Tab') return;
                const lista = focaveis();
                const [primeiro, ultimo] = [lista[0], lista[lista.length - 1]];
                if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo?.focus(); }
                else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro?.focus(); }
            }}
            onMouseDown={(e) => { apertouNoFundo.current = e.target === fundo.current; }}
            onClick={(e) => {
                if (fechaSozinho && e.target === fundo.current && apertouNoFundo.current) aoFechar();
                apertouNoFundo.current = false;
            }}>
            <div ref={caixa} className={cx('modal-box', caixaClass)} role={role} aria-modal="true" aria-labelledby={tituloId} aria-describedby={descricaoId} tabIndex={-1}>
                {children}
            </div>
        </div>
    );
}

interface CabecalhoProps {
    /** id of the Modal, to link the title. */
    modalId: string;
    titulo: ReactNode;
    subtitulo?: ReactNode;
    icone?: string;
    /** Icon tone: classes modal-header-icon-<tom>. */
    tom?: 'info' | 'warning' | 'error' | 'success' | 'primary' | 'secondary';
    aoFechar: () => void;
}

export function BotaoFecharModal({ aoFechar }: { aoFechar: () => void }) {
    return (
        <button type="button" className="modal-close-btn" aria-label={t('dashboard.fechar')} onClick={aoFechar}>
            <Icone nome="close" />
        </button>
    );
}

export function ModalCabecalho({ modalId, titulo, subtitulo, icone, tom = 'success', aoFechar }: CabecalhoProps) {
    return (
        <div className="modal-header">
            {icone && <span className={`modal-header-icon modal-header-icon-${tom}`}><Icone nome={icone} /></span>}
            {icone || subtitulo
                ? <div className="modal-header-titles">
                    <h3 id={`${modalId}-titulo`}>{titulo}</h3>
                    {subtitulo && <p className="text-sm font-normal text-muted leading-cozy">{subtitulo}</p>}
                </div>
                : <h3 id={`${modalId}-titulo`}>{titulo}</h3>}
            <BotaoFecharModal aoFechar={aoFechar} />
        </div>
    );
}
