import { getPreferenciaTema, definirTema, subscribe as subscribeTema } from '../../core/state/themeStore.js';
import { getIdioma, definirIdioma, subscribe as subscribeI18n, t } from '../../core/state/i18nStore.js';
import { marcarTemaAtivo, marcarIdiomaAtivo } from './render.js';
import type { IdiomaPreferencia } from './render.js';

let idiomaSwapTimers: number[] = [];

function limparIdiomaSwapTimers(): void {
    idiomaSwapTimers.forEach((timer) => window.clearTimeout(timer));
    idiomaSwapTimers = [];
}

function animarTrocaIdioma(grupoIdioma: HTMLElement, idioma: IdiomaPreferencia): void {
    const painel = grupoIdioma.closest<HTMLElement>('#panel-config');
    if (!painel) {
        definirIdioma(idioma);
        marcarIdiomaAtivo(grupoIdioma, idioma);
        return;
    }

    limparIdiomaSwapTimers();
    painel.classList.add('config-panel--language-switching');

    idiomaSwapTimers.push(window.setTimeout(() => {
        definirIdioma(idioma);
        marcarIdiomaAtivo(grupoIdioma, idioma);
    }, 120));

    idiomaSwapTimers.push(window.setTimeout(() => {
        painel.classList.remove('config-panel--language-switching');
        limparIdiomaSwapTimers();
    }, 280));
}

export function attachConfigEvents(): void {
    // Push notification switches (data-notif-switch) are wired in notificacoes.ts and the session switch
    // (data-sessao-switch) in sessao.ts; both apply immediately.
    document.querySelectorAll<HTMLElement>('.config-switch:not([data-notif-switch]):not([data-sessao-switch])').forEach((switchEl) => {
        switchEl.addEventListener('click', () => {
            const ativo = switchEl.classList.toggle('active');
            switchEl.setAttribute('aria-checked', String(ativo));
            const label = switchEl.querySelector<HTMLElement>('.config-switch-label');
            if (label) label.textContent = ativo ? t('notif.ligado') : t('notif.desligado');
        });
    });
}

/** Claro / Escuro / Sistema: three named choices, the saved preference marked (not the resolved theme). */
export function attachTemaToggle(grupoTema: HTMLElement): void {
    grupoTema.querySelectorAll<HTMLButtonElement>('[data-tema]').forEach((btn) => {
        btn.addEventListener('click', () => definirTema(btn.dataset.tema as Parameters<typeof definirTema>[0]));
    });
    const sincronizarEstado = (): void => marcarTemaAtivo(grupoTema, getPreferenciaTema());
    sincronizarEstado();
    subscribeTema(sincronizarEstado);
}

export function attachIdiomaToggle(grupoIdioma: HTMLElement): void {
    const botoes = grupoIdioma.querySelectorAll<HTMLElement>('.config-toggle-btn');
    marcarIdiomaAtivo(grupoIdioma, getIdioma());

    botoes.forEach((btn) => {
        btn.addEventListener('click', () => {
            const idioma = btn.dataset.idioma as IdiomaPreferencia;
            if (idioma === getIdioma()) return;
            animarTrocaIdioma(grupoIdioma, idioma);
        });
    });

    subscribeI18n(() => marcarIdiomaAtivo(grupoIdioma, getIdioma()));
}
