const TOKEN_HASH_PATTERN = /^#redefinir-senha=([A-Za-z0-9_-]{43})$/;

export function extrairTokenRecuperacao(hash: string): string | null {
    return TOKEN_HASH_PATTERN.exec(hash)?.[1] ?? null;
}

let token: string | null = null;

/** Token of the emailed recovery link, until it is used. */
export const getTokenRecuperacao = (): string | null => token;
export const esquecerTokenRecuperacao = (): void => { token = null; };

/**
 * Reads the emailed recovery token from the URL fragment and immediately replaces it with #login,
 * so the token does not stay in the address bar or in the browser history.
 */
export function consumirTokenRecuperacaoDaUrl(): string | null {
    token = extrairTokenRecuperacao(window.location.hash);
    if (token) {
        window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}#login`);
    }
    return token;
}
