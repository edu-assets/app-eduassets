export const FONTE_COMPLETA: string;
export const FONTE_APP: string;
export const FONTE_GUIA: string;
export function palavrasDoCodigo(): string[];
export function abrirFonte(caminho: string): Promise<{ codigo(nome: string): number | null }>;
/** The file as base64: the app's type check has no Node types. */
export function lerFonte(caminho: string): string;
