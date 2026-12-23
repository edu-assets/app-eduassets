import { getUsuario } from '../state/authStore.js';
import { aoTrocarSessao } from '../state/sessionChange.js';

/**
 * The session cookie is shared by every tab. When someone signs in or out in one of them, the others would keep showing
 * the previous person while saving in the name of the new one: they reload and open with the real session.
 */
export function initOutrasAbas(recarregar: () => void = () => window.location.reload()): void {
    if (!('BroadcastChannel' in window)) return;
    const canal = new BroadcastChannel('eduassets-sessao');
    const atual = (): number | null => getUsuario()?.id ?? null;
    canal.onmessage = ({ data }: MessageEvent<number | null>) => { if (data !== atual()) recarregar(); };
    aoTrocarSessao(() => canal.postMessage(atual()));
}
