import { API_BASE_URL } from './apiConfig.js';
import { t } from '../state/i18nStore.js';
import type { GradeHoraria } from '../utils/gradeHoraria.js';

export interface ValidationErrorDetail {
    campo?: string;
    mensagem?: string;
    [key: string]: unknown;
}

export interface ApiErrorPayload {
    erro?: string;
    sessaoExpirada?: boolean;
    detalhes?: ValidationErrorDetail[];
    [key: string]: unknown;
}

export class ApiError extends Error {
    status: number;
    payload: ApiErrorPayload | null;
    detalhesValidacao: ValidationErrorDetail[] | null;

    constructor(message: string, status: number, payload: ApiErrorPayload | null) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.payload = payload;
        this.detalhesValidacao = Array.isArray(payload?.detalhes) ? payload.detalhes : null;
    }
}

let cookieSessionSupport: boolean | null = null;
let passwordRecoverySupport = false;
let pushNotificationsSupport = false;
let gradeHoraria: GradeHoraria | null = null;
let cookieSessionSupportCheck: Promise<boolean> | null = null;
const ouvintesGrade = new Set<() => void>();

export function supportsHttpOnlySession(): Promise<boolean> {
    return cookieSessionSupport !== null ? Promise.resolve(cookieSessionSupport) : lerCapacidades();
}

function lerCapacidades(): Promise<boolean> {
    if (!cookieSessionSupportCheck) {
        cookieSessionSupportCheck = (async () => {
            try {
                const response = await fetch(`${API_BASE_URL}/auth/session-capabilities`, {
                    method: 'GET',
                    credentials: 'omit',
                    cache: 'no-store',
                    headers: { Accept: 'application/json' },
                });
                if (response.status === 404) {
                    cookieSessionSupport = false;
                    return false;
                }
                if (!response.ok) return false;
                const result = await response.json() as { cookieSession?: unknown; passwordRecovery?: unknown; pushNotifications?: unknown; gradeHoraria?: GradeHoraria };
                cookieSessionSupport = result.cookieSession === true;
                passwordRecoverySupport = result.passwordRecovery === true;
                pushNotificationsSupport = result.pushNotifications === true;
                gradeHoraria = Array.isArray(result.gradeHoraria?.turnos) ? result.gradeHoraria : null;
                return cookieSessionSupport;
            } catch {
                return false;
            } finally {
                cookieSessionSupportCheck = null;
            }
        })();
    }
    return cookieSessionSupportCheck;
}

/** True when the API can send password recovery emails (SMTP configured). */
export async function supportsPasswordRecovery(): Promise<boolean> {
    const cookieSession = await supportsHttpOnlySession();
    return cookieSession && passwordRecoverySupport;
}

/** School timetable for lesson-based return deadlines; null on an API without it. */
export async function obterGradeHoraria(): Promise<GradeHoraria | null> {
    await supportsHttpOnlySession();
    return gradeHoraria;
}

/** An administrator changed the timetable: reads it again and tells the open screens. A failure keeps the current one. */
export async function atualizarGradeHoraria(): Promise<void> {
    await lerCapacidades();
    ouvintesGrade.forEach((avisar) => avisar());
}

export function subscribeGradeHoraria(avisar: () => void): () => void {
    ouvintesGrade.add(avisar);
    return () => { ouvintesGrade.delete(avisar); };
}

/** True when the API has Web Push (VAPID keys) configured. */
export async function supportsPushNotifications(): Promise<boolean> {
    const cookieSession = await supportsHttpOnlySession();
    return cookieSession && pushNotificationsSupport;
}

function formatarDetalhesValidacao(detalhes: ValidationErrorDetail[] | null | undefined): string | null {
    if (!Array.isArray(detalhes) || detalhes.length === 0) return null;

    const mensagem = detalhes
        .map((detalhe) => {
            const campo = detalhe.campo?.trim();
            const texto = detalhe.mensagem?.trim();

            if (campo && texto) return `${campo}: ${texto}`;
            return campo || texto || null;
        })
        .filter((valor): valor is string => Boolean(valor))
        .map((valor) => `- ${valor}`)
        .join('\n');

    return mensagem || null;
}

/** Without a message from the server, the status says the cause; each text also says what to do next. */
function mensagemPorStatus(status: number): string {
    if (status === 403) return t('feedback.erro_sem_permissao');
    if (status === 404) return t('feedback.erro_nao_encontrado');
    if (status === 429) return t('feedback.erro_muitas_tentativas');
    if (status >= 500) return t('feedback.erro_servidor');
    return t('feedback.erro_api_generico');
}

function formatarMensagemErro(payload: ApiErrorPayload | null, status: number): string {
    const mensagemBase = payload?.erro ? t(payload.erro) : mensagemPorStatus(status);
    const detalhes = formatarDetalhesValidacao(payload?.detalhes);

    return detalhes ? `${mensagemBase}\n${detalhes}` : mensagemBase;
}

/** Opções de leitura aceitas pelos carregadores de lista. */
export interface OpcoesLeitura {
    /** Requisição automática (polling/recarga): não conta como atividade do usuário no timeout do admin. */
    passivo?: boolean;
}

interface RequestOptions extends OpcoesLeitura {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    authMode?: 'cookie';
}

async function request<T>(path: string, { method = 'GET', body, authMode, passivo }: RequestOptions = {}): Promise<T> {
    // Each extra header makes the browser ask permission (OPTIONS) before the request itself: only what is needed.
    const headers: Record<string, string> = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (authMode === 'cookie') headers['X-Auth-Mode'] = 'cookie';
    if (passivo) headers['X-EduAssets-Atividade'] = 'passiva';

    let response: Response;
    try {
        response = await fetch(`${API_BASE_URL}${path}`, {
            method,
            headers,
            credentials: 'include',
            body: body !== undefined ? JSON.stringify(body) : undefined,
            // A dead connection must not leave the screen waiting forever. Cloudflare gives up on the API at 100 s.
            signal: AbortSignal.timeout?.(method === 'GET' ? 30_000 : 100_000)
        });
    } catch {
        const payload = { erro: 'backend.geral.api_indisponivel' };
        throw new ApiError(t(payload.erro), 503, payload);
    }

    const temConteudo = response.status !== 204;
    // 202 Accepted (e.g. the push test) may legitimately carry no body.
    const corpoOpcional = response.status === 202;
    let payload: ApiErrorPayload | null = null;
    let respostaInvalida = false;

    if (temConteudo) {
        try {
            payload = await response.json();
        } catch {
            respostaInvalida = !corpoOpcional;
        }
    }

    if (!response.ok) {
        if (response.status === 401) {
            window.dispatchEvent(new Event('eduassets:sessao-expirada'));
        }
        const mensagem = formatarMensagemErro(payload, response.status);
        throw new ApiError(mensagem, response.status, payload);
    }

    if (respostaInvalida) {
        throw new ApiError(
            t('feedback.erro_resposta_invalida'),
            response.status,
            null
        );
    }

    return payload as T;
}

export const http = {
    get: <T>(path: string, options: Pick<RequestOptions, 'passivo'> = {}): Promise<T> => request<T>(path, options),
    post: <T>(path: string, body?: unknown, options: Pick<RequestOptions, 'authMode'> = {}): Promise<T> => request<T>(path, { ...options, method: 'POST', body }),
    put: <T>(path: string, body?: unknown, options: Pick<RequestOptions, 'authMode'> = {}): Promise<T> => request<T>(path, { ...options, method: 'PUT', body }),
    patch: <T>(path: string, body?: unknown, options: Pick<RequestOptions, 'authMode'> = {}): Promise<T> => request<T>(path, { ...options, method: 'PATCH', body }),
    delete: <T>(path: string, body?: unknown): Promise<T> => request<T>(path, { method: 'DELETE', body })
};
