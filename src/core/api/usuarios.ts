import { getIdioma } from '../state/i18nStore.js';
import { http } from './apiClient.js';
import type { Usuario, UsuarioCreatePayload, UsuarioUpdatePayload } from '../../types/index.js';

export function listarUsuarios(): Promise<Usuario[]> {
    return http.get<Usuario[]>('/usuarios');
}

export function criarUsuario(dados: UsuarioCreatePayload): Promise<Usuario> {
    return http.post<Usuario>('/usuarios', { ...dados, idioma: getIdioma() });
}

/** Sends the invitation again; the previous link stops working. */
export function reenviarConvite(id: number): Promise<{ conviteEnviado: boolean }> {
    return http.post(`/usuarios/${id}/convite`, { idioma: getIdioma() });
}

export interface ResultadoProfessor {
    nome: string;
    login: string;
    usuarioId: number | null;
    conviteEnviado: boolean;
    /** i18n key of why this row was refused; null when the account was created. */
    erro: string | null;
}

/** Teacher list: each row becomes a responsible person with a linked, invited account. At most 60 rows. */
export async function criarProfessores(pessoas: Array<{ nome: string; login: string }>): Promise<ResultadoProfessor[]> {
    const { resultado } = await http.post<{ resultado: ResultadoProfessor[] }>('/usuarios/lote', { pessoas, idioma: getIdioma() });
    return resultado;
}

export function atualizarUsuario(id: number, dados: UsuarioUpdatePayload): Promise<Usuario> {
    return http.patch<Usuario>(`/usuarios/${id}`, { ...dados, idioma: getIdioma() });
}

export function gerarTokenRfid(id: number): Promise<{ usuario: { id: number; nome: string }; token: string }> {
    return http.post(`/usuarios/${id}/rfid-token`);
}

export function revogarTokenRfid(id: number): Promise<void> {
    return http.delete(`/usuarios/${id}/rfid-token`);
}

export function redefinirSenhaUsuario(id: number, senha: string): Promise<void> {
    return http.post<void>(`/usuarios/${id}/password-reset`, { senha, idioma: getIdioma() });
}
