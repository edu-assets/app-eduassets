import { filtrarPorBusca } from '../../core/utils/busca.js';
import { html, raw } from '../../core/utils/html.js';
import { t } from '../../core/state/i18nStore.js';
import type { LoanUI } from '../../types/index.js';

export type OrdemDevolucoes = 'antigos' | 'recentes';

export interface FiltroDevolucoes {
    termo: string;
    ordem: OrdemDevolucoes;
    /** Agendamentos tab: future bookings sort by "nearest/farthest", not "oldest/newest" (F44). */
    agendamentos?: boolean;
}

export function criarFiltroDevolucoes(): FiltroDevolucoes {
    return { termo: '', ordem: 'antigos' };
}

function textoBusca(loan: LoanUI): string {
    return [
        loan.aluno,
        loan.responsavel,
        loan.criadoPor?.nome ?? '',
        ...loan.itens.map((item) => item.nome)
    ].join(' ');
}

/** Busca (solicitante, responsável, equipamento, "registrado por"; sem acento/caixa) e ordenação por data de criação. */
export function filtrarOrdenarDevolucoes(loans: LoanUI[], filtro: FiltroDevolucoes): LoanUI[] {
    const filtrados = filtrarPorBusca(loans, filtro.termo, textoBusca);
    const sinal = filtro.ordem === 'recentes' ? -1 : 1;
    return [...filtrados].sort((a, b) => sinal * ((a.createdAt.getTime() - b.createdAt.getTime()) || (a.id - b.id)));
}

/** Agendamentos: mesma busca; a ordem usa o início da janela (mais próximos primeiro / mais distantes primeiro). */
export function filtrarOrdenarAgendamentos(loans: LoanUI[], filtro: FiltroDevolucoes): LoanUI[] {
    const filtrados = filtrarPorBusca(loans, filtro.termo, textoBusca);
    const sinal = filtro.ordem === 'recentes' ? -1 : 1;
    const inicio = (loan: LoanUI): number => new Date(loan.dataAgendada ?? loan.data).getTime() || 0;
    return [...filtrados].sort((a, b) => sinal * ((inicio(a) - inicio(b)) || (a.id - b.id)));
}

/** F44: only the two sort labels change with the tab; the search field (and what is typed in it) stays. */
export function atualizarRotulosOrdem(filtro: FiltroDevolucoes): void {
    const rotulos: Record<OrdemDevolucoes, string> = filtro.agendamentos
        ? { antigos: 'devolucao.mais_proximos_primeiro', recentes: 'devolucao.mais_distantes_primeiro' }
        : { antigos: 'devolucao.mais_antigos_primeiro', recentes: 'devolucao.mais_recentes_primeiro' };
    document.querySelectorAll<HTMLElement>('#devolucao-ordem [data-ordem]').forEach((botao) => {
        const texto = botao.querySelector('span:last-child');
        if (texto) texto.textContent = t(rotulos[botao.dataset.ordem === 'recentes' ? 'recentes' : 'antigos']);
    });
}

export function renderDevolucoesFerramentas(filtro: FiltroDevolucoes): string {
    const opcao = (valor: OrdemDevolucoes, chave: string, icone: string) => {
        const ativo = filtro.ordem === valor;
        return html`<button type="button" class="devolucao-ordem-opcao${raw(ativo ? ' is-active' : '')}" data-ordem="${valor}" aria-pressed="${ativo ? 'true' : 'false'}">
            <span class="material-symbols-outlined" aria-hidden="true">${icone}</span>
            <span>${t(chave)}</span>
        </button>`;
    };
    return html`
        <div class="controle-busca-wrap devolucao-busca-wrap">
            <span class="material-symbols-outlined">search</span>
            <input type="text" id="devolucao-busca" value="${filtro.termo}" placeholder="${t('devolucao.buscar_placeholder')}"
                aria-label="${t('devolucao.buscar_placeholder')}" autocomplete="off" aria-keyshortcuts="/">
            <kbd class="atalho-dica" aria-hidden="true">/</kbd>
        </div>
        <div class="devolucao-ordem" id="devolucao-ordem" role="group" aria-label="${t('devolucao.ordenar')}">
            ${raw(opcao('antigos', filtro.agendamentos ? 'devolucao.mais_proximos_primeiro' : 'devolucao.mais_antigos_primeiro', 'arrow_upward'))}
            ${raw(opcao('recentes', filtro.agendamentos ? 'devolucao.mais_distantes_primeiro' : 'devolucao.mais_recentes_primeiro', 'arrow_downward'))}
        </div>
    `;
}

/**
 * Cria (uma vez) a barra de busca/ordenação acima da lista e liga os eventos. A barra fica fora da lista para que
 * a digitação sobreviva às re-renderizações (sincronização ao vivo). Os rótulos são refeitos em `atualizarRotulos`.
 */
export function montarFerramentasDevolucoes(
    lista: HTMLElement,
    filtro: FiltroDevolucoes,
    aoMudar: () => void
): { atualizarRotulos: () => void } {
    let barra = document.getElementById('devolucao-ferramentas');
    if (!barra) {
        barra = document.createElement('div');
        barra.id = 'devolucao-ferramentas';
        barra.className = 'devolucao-ferramentas';
        lista.parentElement?.insertBefore(barra, lista);
    }
    const alvo = barra;
    const desenhar = (): void => { alvo.innerHTML = renderDevolucoesFerramentas(filtro); };
    desenhar();
    alvo.addEventListener('input', (e) => {
        const el = e.target as HTMLElement;
        if (el.id !== 'devolucao-busca') return;
        filtro.termo = (el as HTMLInputElement).value;
        aoMudar();
    });
    alvo.addEventListener('click', (e) => {
        const botao = (e.target as HTMLElement).closest<HTMLElement>('[data-ordem]');
        if (!botao) return;
        const nova: OrdemDevolucoes = botao.dataset.ordem === 'recentes' ? 'recentes' : 'antigos';
        if (nova === filtro.ordem) return;
        filtro.ordem = nova;
        desenhar();
        alvo.querySelector<HTMLElement>(`[data-ordem="${nova}"]`)?.focus();
        aoMudar();
    });
    // Limpar busca (botão do estado vazio) devolve o foco ao campo.
    lista.addEventListener('click', (e) => {
        if (!(e.target as HTMLElement).closest('[data-limpar-busca]')) return;
        filtro.termo = '';
        const input = alvo.querySelector<HTMLInputElement>('#devolucao-busca');
        if (input) { input.value = ''; input.focus(); }
        aoMudar();
    });
    return {
        atualizarRotulos: () => {
            const tinhaFoco = document.activeElement?.id;
            desenhar();
            if (tinhaFoco) document.getElementById(tinhaFoco)?.focus();
        }
    };
}
