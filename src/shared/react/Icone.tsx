import { cx } from './classes.js';

/** Decorative Material Symbols icon (hidden from assistive tech: the label next to it names the action). */
export function Icone({ nome, className }: { nome: string; className?: string }) {
    return <span className={cx('material-symbols-outlined', className)} aria-hidden="true">{nome}</span>;
}
