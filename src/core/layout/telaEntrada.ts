export type TelaLegal = 'terms' | 'privacy';
/** Form shown in the login card. */
export type VistaLogin = 'login' | 'recuperar' | 'redefinir';

/** Full-screen dialogs in front of the app: the login card and the legal pages. */
export interface TelaEntrada {
    login: boolean;
    vista: VistaLogin;
    legal: TelaLegal | null;
    /** Changes on every request to show the login card: it clears its error and takes the focus again. */
    pedido: number;
}

let estado: TelaEntrada = { login: false, vista: 'login', legal: null, pedido: 0 };
const ouvintes = new Set<() => void>();

function definir(novo: Partial<TelaEntrada>): void {
    estado = { ...estado, ...novo };
    ouvintes.forEach((ouvinte) => ouvinte());
}

export const getTelaEntrada = (): TelaEntrada => estado;

export function subscribeTelaEntrada(callback: () => void): () => void {
    ouvintes.add(callback);
    return () => { ouvintes.delete(callback); };
}

export function abrirLogin(vista: VistaLogin = 'login'): void {
    definir({ login: true, legal: null, vista, pedido: estado.pedido + 1 });
}

export function trocarVistaLogin(vista: VistaLogin): void {
    definir({ vista, pedido: estado.pedido + 1 });
}

export function abrirLegal(legal: TelaLegal): void {
    definir({ login: false, legal });
}

/** Back to the app. */
export function fecharEntrada(): void {
    if (estado.login || estado.legal) definir({ login: false, legal: null });
}
