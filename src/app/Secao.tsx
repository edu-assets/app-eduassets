import type { ReactNode } from 'react';
import { getPainelAtivo, subscribePainelAtivo } from '../core/layout/navigation.js';
import { cx } from '../shared/react/classes.js';
import { useAssinatura } from '../shared/react/hooks.js';

/** One screen of the app. All of them stay in the page; the router shows one. */
export function Secao({ id, children }: { id: string; children: ReactNode }) {
    useAssinatura(subscribePainelAtivo);
    return <section className={cx('panel', getPainelAtivo() === id && 'active')} id={id}>{children}</section>;
}
