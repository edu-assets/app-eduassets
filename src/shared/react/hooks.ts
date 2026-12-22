import { useEffect, useLayoutEffect, useReducer, useRef } from 'react';
import { EVENTO_PAINEL_ATIVADO, type PainelAtivadoDetalhe } from '../../core/layout/appRoutes.js';
import { isAutenticado, getUsuario, subscribe as subscribeAuth } from '../../core/state/authStore.js';
import { getIdioma, subscribe as subscribeI18n } from '../../core/state/i18nStore.js';
import { getLoadStatus, subscribeLoadStatus, type ChaveCarga, type EstadoCarga } from '../../core/state/loadStatus.js';
import { isAdmin } from '../../core/auth/permissions.js';

type Assinar = (aviso: () => void) => () => void;

/**
 * Re-renders when any of the stores notifies. The stores stay plain modules whose getters may build a new array
 * per call, so components read them during render (`getLoansAbertos()`) instead of through a snapshot.
 * Pass module-level functions: the list is read once, on mount.
 */
export function useAssinatura(...stores: Assinar[]): void {
    const [, avisar] = useReducer((n: number) => n + 1, 0);
    const iniciais = useRef(stores);
    useEffect(() => {
        const cancelar = iniciais.current.map((assinar) => assinar(() => avisar()));
        // A store may have changed between the first render and this subscription.
        avisar();
        return () => cancelar.forEach((c) => c());
    }, []);
}

/** Current language; the component (and its children) re-render on a language switch. Call it at the top of every panel. */
export function useIdioma(): 'pt' | 'en' {
    useAssinatura(subscribeI18n);
    return getIdioma();
}

export function useSessao() {
    useAssinatura(subscribeAuth);
    return { autenticado: isAutenticado(), usuario: getUsuario(), admin: isAdmin() };
}

export function useEstadoCarga(chave: ChaveCarga): EstadoCarga {
    useAssinatura(subscribeLoadStatus);
    return getLoadStatus(chave).status;
}

/** Always calls the latest version of `fn`, so listeners never see stale state. */
export function useUltimo<T>(valor: T): { readonly current: T } {
    const ref = useRef(valor);
    useLayoutEffect(() => { ref.current = valor; });
    return ref;
}

export function useEvento<E extends Event>(alvo: EventTarget, tipo: string, ouvinte: (e: E) => void): void {
    const atual = useUltimo(ouvinte);
    useEffect(() => {
        const chamar = (e: Event): void => atual.current(e as E);
        alvo.addEventListener(tipo, chamar);
        return () => alvo.removeEventListener(tipo, chamar);
    }, [alvo, tipo, atual]);
}

/** Runs `fn` every time the router shows this panel. */
export function useAoAbrirPainel(painelId: string, fn: () => void): void {
    useEvento<CustomEvent<PainelAtivadoDetalhe>>(document, EVENTO_PAINEL_ATIVADO, (e) => {
        if (e.detail.painelId === painelId) fn();
    });
}
