import type { ComponentType } from 'react';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';

const raizes = new Map<string, Root>();

/** Mounts a React component inside an element that exists in index.html. The first render is synchronous. */
export function montar(id: string, Componente: ComponentType): void {
    raizes.get(id)?.unmount();
    raizes.delete(id);
    const el = document.getElementById(id);
    if (!el) return;
    el.dataset.react = '';
    const raiz = createRoot(el);
    raizes.set(id, raiz);
    flushSync(() => raiz.render(<Componente />));
}
