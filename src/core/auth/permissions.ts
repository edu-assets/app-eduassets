import { getUsuario } from '../state/authStore.js';

export function isAdmin(): boolean {
    return getUsuario()?.nivelAcesso === 'ADMINISTRADOR';
}

/** Teacher account: an EDITOR linked to a responsible person. Lends only in that person's name. */
export function isProfessor(): boolean {
    const usuario = getUsuario();
    return usuario?.nivelAcesso === 'EDITOR' && usuario.responsavelId != null;
}

/** Who gets push notifications (the API refuses the others): administrators and teachers. */
export function recebeNotificacoes(): boolean {
    return isAdmin() || isProfessor();
}
