import { sair, getUsuario, getOrigemSessao, subscribe } from '../state/authStore.js';
import { isAdmin, isProfessor } from './permissions.js';
import { fetchMe } from '../api/auth.js';
import { showToast } from '../ui/index.js';
import { setEntryRoute } from '../layout/entryRoute.js';
import { getHashRotaAtual } from '../layout/navigation.js';
import { abrirLogin } from '../layout/telaEntrada.js';
import { t } from '../state/i18nStore.js';
import { esquecerRotaDoUsuario, salvarRotaPosLogin } from './rotaPosLogin.js';

/**
 * Client-side inactivity timeout with a warning dialog.
 *
 * - Administrators: the API ends the session after 30 min without a non-passive request
 *   (IDLE_TIMEOUT_MS in api-eduassets/backend/src/lib/adminActivity.ts). The client mirrors it from the last
 *   user activity and, while the user is active, renews the server timer with a non-passive GET /auth/me at most
 *   once per INTERVALO_RENOVACAO_SERVIDOR_MS. Passive background requests (live sync, /sync/estado) never count.
 * - Teachers: the same rule with 60 min.
 * - Other editors: no server idle limit. An optional, client-only limit can be enabled per browser in Configurações;
 *   for a teacher it can only shorten the 60 min.
 * - A warning appears ANTECEDENCIA_AVISO_MS before the client limit; "Continuar conectado" sends a non-passive
 *   GET /auth/me (renews the admin timer), "Sair agora" signs out.
 * - User activity = trusted pointer (only when the position changes), keyboard, wheel and touch events (throttled).
 *   Becoming visible again only re-evaluates the deadlines. It is shared across tabs through localStorage, so
 *   activity in one tab postpones the warning in the others; expiry and explicit sign-out are broadcast too.
 *   Every shared value carries the user id and is ignored when it belongs to another user.
 * - Administrators and teachers: the deadline is based on the last server renewal that was CONFIRMED (fetchMe succeeded), so
 *   the countdown never outlasts the API session.
 */

/** Same value as IDLE_TIMEOUT_MS in the API (adminActivity.ts). */
export const LIMITE_INATIVIDADE_ADMIN_MS = 30 * 60_000;
/** Same value as INATIVIDADE_PROFESSOR_MS in the API. */
export const LIMITE_INATIVIDADE_PROFESSOR_MS = 60 * 60_000;
/** The warning opens this long before the client limit (28 min for administrators). */
export const ANTECEDENCIA_AVISO_MS = 2 * 60_000;
/** User activity is recorded (and shared with other tabs) at most once per interval. */
export const INTERVALO_REGISTRO_ATIVIDADE_MS = 5_000;
/**
 * While an administrator is active, the server idle timer is renewed at most once per interval. It must stay well
 * below ANTECEDENCIA_AVISO_MS so the server never expires before the client warning appears.
 */
export const INTERVALO_RENOVACAO_SERVIDOR_MS = 60_000;
export const OPCOES_INATIVIDADE_EDITOR_MIN = [15, 30, 60] as const;
export const INATIVIDADE_EDITOR_PADRAO_MIN = 30;

export const CHAVE_ULTIMA_ATIVIDADE = 'eduassets_sessao_ultima_atividade';
export const CHAVE_ULTIMA_RENOVACAO = 'eduassets_sessao_ultima_renovacao';
export const CHAVE_EVENTO_SESSAO = 'eduassets_sessao_evento';
export const CHAVE_INATIVIDADE_EDITOR = 'eduassets_sessao_inatividade_editor';
/** Cancelable window event: the auth feature performs the full explicit sign-out and calls preventDefault(). */
export const EVENTO_SAIR_SOLICITADO = 'eduassets:sair-solicitado';

const EVENTOS_ATIVIDADE = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const;

export interface PreferenciaInatividadeEditor {
    ativo: boolean;
    minutos: number;
}

type MotivoExpiracao = 'inatividade' | 'servidor';

interface EventoSessao {
    tipo: 'expirada' | 'logout';
    motivo?: MotivoExpiracao;
    em: number;
}

/** Shared timestamp, tied to the user that produced it. */
interface MarcaCompartilhada {
    u: number;
    t: number;
}

let iniciado = false;
let cancelarAuth: (() => void) | null = null;
let sessaoAtual: string | null = null;
let ultimaAtividade = 0;
let ultimaRenovacao = 0;
let renovando = false;
let ultimoX: number | null = null;
let ultimoY: number | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
/** Warning dialog, drawn by AvisoSessao.tsx. */
export interface AvisoSessao {
    aberto: boolean;
    /** Moment the session ends (the countdown's zero). */
    expiraEm: number;
    /** Waiting for the server after "Continuar conectado". */
    continuando: boolean;
    erro: boolean;
}
const AVISO_FECHADO: AvisoSessao = { aberto: false, expiraEm: 0, continuando: false, erro: false };
let aviso = AVISO_FECHADO;
const ouvintesAviso = new Set<() => void>();
let preferencia: PreferenciaInatividadeEditor | null = null;
let ouvintesPreferencia: Array<(preferencia: PreferenciaInatividadeEditor) => void> = [];

// ---------------------------------------------------------------- storage (always guarded)

/** Timestamp of a shared value, or 0 when it is malformed or belongs to another user. */
function interpretarMarca(valor: string | null): number {
    if (!valor) return 0;
    try {
        const marca = JSON.parse(valor) as Partial<MarcaCompartilhada> | null;
        const usuario = getUsuario();
        if (!usuario || typeof marca !== 'object' || marca === null || marca.u !== usuario.id) return 0;
        const t = Number(marca.t);
        return Number.isFinite(t) && t > 0 ? Math.min(t, Date.now()) : 0;
    } catch {
        return 0;
    }
}

function lerMarca(chave: string): number {
    try {
        return interpretarMarca(localStorage.getItem(chave));
    } catch {
        return 0;
    }
}

function gravarMarca(chave: string, t: number): void {
    const usuario = getUsuario();
    if (usuario) gravar(chave, JSON.stringify({ u: usuario.id, t } satisfies MarcaCompartilhada));
}

function gravar(chave: string, valor: string): void {
    try {
        localStorage.setItem(chave, valor);
    } catch {
        /* storage unavailable: this tab keeps working on its own */
    }
}

function publicarEvento(evento: Omit<EventoSessao, 'em'>): void {
    // A unique payload makes every publication fire `storage` in the other tabs.
    const usuario = getUsuario();
    if (!usuario) return;
    gravar(CHAVE_EVENTO_SESSAO, JSON.stringify({ ...evento, u: usuario.id, em: Date.now(), n: Math.random() }));
}

function lerEvento(valor: string | null): EventoSessao | null {
    if (!valor) return null;
    try {
        const evento = JSON.parse(valor) as (Partial<EventoSessao> & { u?: unknown }) | null;
        if (typeof evento !== 'object' || evento === null) return null;
        // Events of another user (or without a user id) are not ours.
        if (evento.u !== getUsuario()?.id) return null;
        if (evento.tipo !== 'expirada' && evento.tipo !== 'logout') return null;
        return { tipo: evento.tipo, motivo: evento.motivo === 'servidor' ? 'servidor' : 'inatividade', em: Number(evento.em) || 0 };
    } catch {
        return null;
    }
}

// ---------------------------------------------------------------- editor preference (per browser)

function normalizarPreferencia(valor: Partial<PreferenciaInatividadeEditor> | null | undefined): PreferenciaInatividadeEditor {
    const minutos = OPCOES_INATIVIDADE_EDITOR_MIN.includes(valor?.minutos as typeof OPCOES_INATIVIDADE_EDITOR_MIN[number])
        ? Number(valor?.minutos)
        : INATIVIDADE_EDITOR_PADRAO_MIN;
    return { ativo: valor?.ativo === true, minutos };
}

function lerPreferenciaArmazenada(): PreferenciaInatividadeEditor {
    try {
        const bruto = localStorage.getItem(CHAVE_INATIVIDADE_EDITOR);
        return normalizarPreferencia(bruto ? JSON.parse(bruto) as Partial<PreferenciaInatividadeEditor> : null);
    } catch {
        return normalizarPreferencia(null);
    }
}

/** Optional client-only inactivity limit for editors. Off by default; stored in this browser only. */
export function getPreferenciaInatividadeEditor(): PreferenciaInatividadeEditor {
    preferencia ??= lerPreferenciaArmazenada();
    return { ...preferencia };
}

export function definirPreferenciaInatividadeEditor(nova: Partial<PreferenciaInatividadeEditor>): void {
    preferencia = normalizarPreferencia({ ...getPreferenciaInatividadeEditor(), ...nova });
    gravar(CHAVE_INATIVIDADE_EDITOR, JSON.stringify(preferencia));
    // Changing the setting is user activity: the countdown starts now.
    if (getUsuario()) marcarAtividade(Date.now());
    notificarPreferencia();
    avaliar();
}

export function subscribePreferenciaInatividadeEditor(callback: (preferencia: PreferenciaInatividadeEditor) => void): () => void {
    ouvintesPreferencia.push(callback);
    return () => { ouvintesPreferencia = ouvintesPreferencia.filter((ouvinte) => ouvinte !== callback); };
}

function notificarPreferencia(): void {
    const atual = getPreferenciaInatividadeEditor();
    ouvintesPreferencia.forEach((callback) => callback(atual));
}

// ---------------------------------------------------------------- timing

/** The API ends these sessions by itself, so the client renews its timer while the person is active. */
const limiteNoServidor = (): boolean => isAdmin() || isProfessor();

/** Client limit for the signed-in user, or null when there is none. */
export function getLimiteInatividadeMs(): number | null {
    const usuario = getUsuario();
    if (!usuario) return null;
    if (usuario.nivelAcesso === 'ADMINISTRADOR') return LIMITE_INATIVIDADE_ADMIN_MS;
    const pref = getPreferenciaInatividadeEditor();
    const escolhido = pref.ativo ? pref.minutos * 60_000 : null;
    return isProfessor() ? Math.min(escolhido ?? Infinity, LIMITE_INATIVIDADE_PROFESSOR_MS) : escolhido;
}

function antecedencia(limite: number): number {
    return Math.min(ANTECEDENCIA_AVISO_MS, limite / 2);
}

function sincronizarAtividadeCompartilhada(): void {
    ultimaAtividade = Math.max(ultimaAtividade, lerMarca(CHAVE_ULTIMA_ATIVIDADE));
}

function marcarAtividade(agora: number): void {
    ultimaAtividade = agora;
    gravarMarca(CHAVE_ULTIMA_ATIVIDADE, agora);
}

function confirmarRenovacao(agora: number): void {
    ultimaRenovacao = agora;
    gravarMarca(CHAVE_ULTIMA_RENOVACAO, agora);
}

/**
 * Moment the client session ends. Administrators: the API timer restarts at the last confirmed renewal, which can
 * lag behind the last activity, so the countdown must not outlast it.
 */
function calcularExpiraEm(limite: number): number {
    if (!limiteNoServidor()) return ultimaAtividade + limite;
    const renovacao = Math.max(ultimaRenovacao, lerMarca(CHAVE_ULTIMA_RENOVACAO));
    return Math.min(ultimaAtividade, renovacao) + limite;
}

function limparTimer(): void {
    if (timer) clearTimeout(timer);
    timer = null;
}

/** Recomputes the state from timestamps (robust to throttled timers in background tabs) and schedules the next step. */
function avaliar(): void {
    limparTimer();
    const limite = getLimiteInatividadeMs();
    if (limite === null) {
        fecharAviso();
        return;
    }
    sincronizarAtividadeCompartilhada();
    const agora = Date.now();
    const expiraEm = calcularExpiraEm(limite);
    const avisoEm = expiraEm - antecedencia(limite);

    if (agora >= expiraEm) {
        expirarSessao('inatividade');
        return;
    }
    if (agora >= avisoEm) {
        abrirAviso(expiraEm);
        timer = setTimeout(avaliar, expiraEm - agora);
        return;
    }
    fecharAviso();
    timer = setTimeout(avaliar, avisoEm - agora);
}

function registrarAtividade(evento: Event): void {
    // Synthetic events (scripts, extensions) are never user activity.
    if (!evento.isTrusted) return;
    if (evento.type === 'pointermove') {
        // Layout shifts and still devices fire pointermove without a real movement.
        const { clientX, clientY } = evento as PointerEvent;
        if (typeof clientX !== 'number' || typeof clientY !== 'number') return;
        const igual = clientX === ultimoX && clientY === ultimoY;
        ultimoX = clientX;
        ultimoY = clientY;
        if (igual) return;
    }
    const limite = getLimiteInatividadeMs();
    if (limite === null) return;
    const agora = Date.now();
    if (agora - ultimaAtividade < INTERVALO_REGISTRO_ATIVIDADE_MS) return;

    sincronizarAtividadeCompartilhada();
    // Inside the warning window only an explicit choice ("Continuar conectado") keeps the session.
    if (aviso.aberto || agora >= calcularExpiraEm(limite) - antecedencia(limite)) {
        avaliar();
        return;
    }
    marcarAtividade(agora);
    renovarServidorSeNecessario(agora);
    avaliar();
}

/** Keeps the API admin timer aligned with real user activity (passive live-sync requests do not renew it). */
function renovarServidorSeNecessario(agora: number): void {
    if (!limiteNoServidor()) return;
    if (renovando) return;
    const ultima = Math.max(ultimaRenovacao, lerMarca(CHAVE_ULTIMA_RENOVACAO));
    if (agora - ultima < INTERVALO_RENOVACAO_SERVIDOR_MS) return;
    const id = getUsuario()?.id;
    renovando = true;
    // A renewal counts only once the API confirmed it. A 401 is handled by the API client
    // ("eduassets:sessao-expirada"); network errors are ignored (the deadline then stays on the last confirmation).
    fetchMe()
        .then(() => {
            if (getUsuario()?.id !== id) return;
            confirmarRenovacao(Date.now());
            avaliar();
        })
        .catch(() => undefined)
        .finally(() => { renovando = false; });
}

/** Becoming visible is NOT activity: it only re-evaluates the deadlines (timers are throttled in background tabs). */
function aoMudarVisibilidade(): void {
    if (document.visibilityState !== 'visible') return;
    avaliar();
}

// ---------------------------------------------------------------- expiry and sign-out

function expirarSessao(motivo: MotivoExpiracao, propagar = true): void {
    const usuario = getUsuario();
    if (!usuario) return;
    const porInatividade = motivo === 'inatividade' || limiteNoServidor();

    limparTimer();
    fecharAviso();
    salvarRotaPosLogin(getHashRotaAtual());
    if (propagar) publicarEvento({ tipo: 'expirada', motivo });
    // Only the tab where it happened revokes the session; the others just follow.
    void sair(propagar);
    showToast(t(porInatividade ? 'feedback.sessao_expirada' : 'feedback.sessao_expirada_generica'), 'warning');
    setEntryRoute('login');
    abrirLogin();
}

/**
 * Called by every explicit sign-out (user menu, "Sair agora") before sair(): the saved route and the router's
 * last panel are forgotten (the next user starts at Início) and the other tabs sign out too.
 */
export function registrarLogoutExplicito(): void {
    esquecerRotaDoUsuario();
    limparTimer();
    fecharAviso();
    if (getUsuario()) publicarEvento({ tipo: 'logout' });
}

function sairEmOutraAba(): void {
    if (!getUsuario()) return;
    esquecerRotaDoUsuario();
    limparTimer();
    fecharAviso();
    void sair(false);
    showToast(t('sessao.encerrada_outra_aba'), 'info');
    setEntryRoute('login');
    abrirLogin();
}

function aoMudarStorage(evento: StorageEvent): void {
    switch (evento.key) {
        case CHAVE_ULTIMA_ATIVIDADE: {
            // Only values written by this same user count (malformed ones are ignored).
            const valor = interpretarMarca(evento.newValue);
            if (valor > ultimaAtividade) {
                ultimaAtividade = valor;
                avaliar();
            }
            break;
        }
        case CHAVE_ULTIMA_RENOVACAO:
            // A renewal confirmed by another tab moves the administrator deadline (read from storage when evaluating).
            avaliar();
            break;
        case CHAVE_INATIVIDADE_EDITOR:
            preferencia = lerPreferenciaArmazenada();
            notificarPreferencia();
            avaliar();
            break;
        case CHAVE_EVENTO_SESSAO: {
            const recebido = lerEvento(evento.newValue);
            if (recebido?.tipo === 'expirada') expirarSessao(recebido.motivo ?? 'inatividade', false);
            else if (recebido?.tipo === 'logout') sairEmOutraAba();
            break;
        }
        default:
            break;
    }
}

// ---------------------------------------------------------------- warning dialog

function definirAviso(novo: Partial<AvisoSessao>): void {
    aviso = { ...aviso, ...novo };
    ouvintesAviso.forEach((ouvinte) => ouvinte());
}

export const getAvisoSessao = (): AvisoSessao => aviso;

export function subscribeAvisoSessao(callback: () => void): () => void {
    ouvintesAviso.add(callback);
    return () => { ouvintesAviso.delete(callback); };
}

export function formatarContagem(ms: number): string {
    const total = Math.max(0, Math.ceil(ms / 1000));
    const minutos = Math.floor(total / 60);
    const segundos = total % 60;
    return `${String(minutos).padStart(2, '0')}:${String(segundos).padStart(2, '0')}`;
}

function abrirAviso(expiraEm: number): void {
    if (aviso.aberto && aviso.expiraEm === expiraEm) return;
    definirAviso(aviso.aberto ? { expiraEm } : { ...AVISO_FECHADO, aberto: true, expiraEm });
}

function fecharAviso(): void {
    if (aviso.aberto) definirAviso({ aberto: false, erro: false });
}

export function isAvisoSessaoAberto(): boolean {
    return aviso.aberto;
}

function statusDoErro(erro: unknown): number | undefined {
    return typeof erro === 'object' && erro !== null && 'status' in erro
        ? Number((erro as { status: unknown }).status)
        : undefined;
}

/** "Continuar conectado": a non-passive GET /auth/me renews the admin timer on the API. */
export async function continuarConectado(): Promise<void> {
    if (aviso.continuando || !getUsuario()) return;
    definirAviso({ continuando: true, erro: false });
    try {
        await fetchMe();
        if (!getUsuario()) return;
        const agora = Date.now();
        marcarAtividade(agora);
        confirmarRenovacao(agora);
        fecharAviso();
        avaliar();
    } catch (erro) {
        if (statusDoErro(erro) === 401) {
            expirarSessao('servidor');
            return;
        }
        definirAviso({ erro: true });
    } finally {
        definirAviso({ continuando: false });
    }
}

/** "Sair agora": the auth feature performs the regular explicit sign-out (it also stops push on this device). */
export function sairAgora(): void {
    fecharAviso();
    const evento = new Event(EVENTO_SAIR_SOLICITADO, { cancelable: true });
    if (!window.dispatchEvent(evento)) return;
    // Nobody handled it (auth feature not loaded): minimal explicit sign-out.
    registrarLogoutExplicito();
    void sair();
    setEntryRoute('login');
    showToast(t('feedback.sessao_encerrada'), 'success');
}

// ---------------------------------------------------------------- lifecycle

function aoMudarSessao(): void {
    const usuario = getUsuario();
    const chave = usuario ? `${usuario.id}:${usuario.nivelAcesso}` : null;
    if (chave !== sessaoAtual) {
        sessaoAtual = chave;
        if (chave) {
            const agora = Date.now();
            const limite = getLimiteInatividadeMs();
            const armazenada = lerMarca(CHAVE_ULTIMA_ATIVIDADE);
            // A session restored on page load must not escape the inactivity limit by reloading the page.
            if (getOrigemSessao() === 'restaurada' && limite !== null && armazenada > 0 && agora - armazenada >= limite) {
                expirarSessao('inatividade');
                return;
            }
            // A new session starts now (sign-in, restored session on load): it is activity and a confirmed server
            // renewal (the sign-in / session restore request itself).
            marcarAtividade(agora);
            confirmarRenovacao(agora);
        }
    }
    avaliar();
}

export function initSessionTimeout(): void {
    if (iniciado) return;
    iniciado = true;
    EVENTOS_ATIVIDADE.forEach((evento) => document.addEventListener(evento, registrarAtividade, { passive: true, capture: true }));
    document.addEventListener('visibilitychange', aoMudarVisibilidade);
    window.addEventListener('storage', aoMudarStorage);
    window.addEventListener('eduassets:sessao-expirada', aoSessaoExpiradaNoServidor);
    cancelarAuth = subscribe(aoMudarSessao);
    aoMudarSessao();
}

function aoSessaoExpiradaNoServidor(): void {
    expirarSessao('servidor');
}

/** Test helper: removes listeners and forgets every state. */
export function __resetSessionTimeoutForTests(): void {
    EVENTOS_ATIVIDADE.forEach((evento) => document.removeEventListener(evento, registrarAtividade, { capture: true }));
    document.removeEventListener('visibilitychange', aoMudarVisibilidade);
    window.removeEventListener('storage', aoMudarStorage);
    window.removeEventListener('eduassets:sessao-expirada', aoSessaoExpiradaNoServidor);
    cancelarAuth?.();
    cancelarAuth = null;
    limparTimer();
    iniciado = false;
    sessaoAtual = null;
    ultimaAtividade = 0;
    ultimaRenovacao = 0;
    renovando = false;
    ultimoX = null;
    ultimoY = null;
    definirAviso(AVISO_FECHADO);
    preferencia = null;
    ouvintesPreferencia = [];
}
