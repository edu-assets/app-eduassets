/** Backend `senhaForte` policy: single source of truth for every password UI. */
export const SENHA_MIN_CARACTERES = 12;
export const SENHA_MAX_BYTES = 72;

export interface AvaliacaoSenha {
    tamanho: boolean;
    bytes: boolean;
    minuscula: boolean;
    maiuscula: boolean;
    numero: boolean;
    especial: boolean;
}

export type RegraSenha = keyof AvaliacaoSenha;

export const REGRAS_SENHA: ReadonlyArray<{ regra: RegraSenha; chave: string }> = [
    { regra: 'tamanho', chave: 'password.regra_tamanho' },
    { regra: 'minuscula', chave: 'password.regra_minuscula' },
    { regra: 'maiuscula', chave: 'password.regra_maiuscula' },
    { regra: 'numero', chave: 'password.regra_numero' },
    { regra: 'especial', chave: 'password.regra_especial' },
    { regra: 'bytes', chave: 'password.regra_bytes' }
];

export function avaliarSenha(senha: string): AvaliacaoSenha {
    return {
        tamanho: senha.length >= SENHA_MIN_CARACTERES,
        bytes: new TextEncoder().encode(senha).length <= SENHA_MAX_BYTES,
        minuscula: /[a-z]/.test(senha),
        maiuscula: /[A-Z]/.test(senha),
        numero: /\d/.test(senha),
        especial: /[^A-Za-z0-9]/.test(senha)
    };
}

export function senhaAtendeRegras(senha: string): boolean {
    return Object.values(avaliarSenha(senha)).every(Boolean);
}
