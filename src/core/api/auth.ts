import { http, supportsHttpOnlySession } from './apiClient.js';
import type { LoginResponse, AuthUser } from '../../types/index.js';

export function login(login: string, senha: string): Promise<LoginResponse> {
    return http.post<LoginResponse>('/auth/login', { login, password: senha }, { authMode: 'cookie' });
}

export function getAuthSessionCapabilities(): Promise<{ cookieSession: boolean }> {
    return supportsHttpOnlySession().then((cookieSession) => ({ cookieSession }));
}

export function exchangeRfidLoginCode(code: string): Promise<void> {
    return http.post<void>('/auth/rfid/session', { code }, { authMode: 'cookie' });
}

export function fetchMe(): Promise<AuthUser> {
    return http.get<AuthUser>('/auth/me');
}

/** Ends this session only; `todos` ends every session of the account and its notifications. */
export function logoutSession(todos = false): Promise<void> {
    return http.post<void>('/auth/logout', todos ? { todos } : undefined);
}

export function solicitarRecuperacaoSenha(login: string, idioma: 'pt' | 'en'): Promise<unknown> {
    return http.post<unknown>('/auth/senha/recuperar', { login, idioma }, { authMode: 'cookie' });
}

export function redefinirSenhaComToken(token: string, senha: string, idioma: 'pt' | 'en'): Promise<void> {
    return http.post<void>('/auth/senha/redefinir', { token, senha, idioma }, { authMode: 'cookie' });
}

export function alterarSenha(senhaAtual: string, novaSenha: string, idioma: 'pt' | 'en'): Promise<void> {
    return http.patch<void>('/auth/senha', { senhaAtual, novaSenha, idioma }, { authMode: 'cookie' });
}
