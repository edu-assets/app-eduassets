import { t } from '../../core/state/i18nStore.js';
import { html } from '../../core/utils/html.js';

export interface OpcoesSelecaoLote {
    /** Container of the rows; its `.lote-checkbox[data-lote-id]` inputs are read by delegation. */
    lista: HTMLElement;
    /** The bar goes at the end of this element's parent and sticks to the bottom of the screen, so showing it
     *  never pushes the list (owner 16/12: the clicked row jumped away). */
    ancora: HTMLElement;
    /** i18n key and icon of the bulk action button. */
    rotuloAcao: string;
    icone: string;
    /** Runs the action on the selected ids; the selection is cleared when it resolves true. */
    aoExecutar: (ids: string[]) => Promise<boolean>;
}

export interface SelecaoLote {
    /** Call after every list render: re-checks the selected rows and drops ids no longer listed. */
    sincronizar: () => void;
    limpar: () => void;
}

/**
 * F42: pick several rows and run one action on all of them (Devoluções, Ocorrências). The bar shows only while
 * something is selected; guests never see it (CSS on body.guest-mode).
 */
export function criarSelecaoLote(opcoes: OpcoesSelecaoLote): SelecaoLote {
    const selecionados = new Set<string>();
    const barra = document.createElement('div');
    barra.className = 'lote-barra';
    barra.hidden = true;
    barra.setAttribute('role', 'region');
    opcoes.ancora.parentElement?.append(barra);

    const caixas = (): HTMLInputElement[] =>
        Array.from(opcoes.lista.querySelectorAll<HTMLInputElement>('.lote-checkbox[data-lote-id]'))
            .filter((caixa) => !caixa.closest('.is-saindo'));

    const desenhar = (): void => {
        barra.hidden = selecionados.size === 0;
        barra.setAttribute('aria-label', t(opcoes.rotuloAcao));
        barra.innerHTML = html`
            <span class="lote-contagem" aria-live="polite">${t('lote.n_selecionados').replace('{n}', String(selecionados.size))}</span>
            <button type="button" class="btn btn-neutral btn-sm lote-limpar">${t('lote.limpar')}</button>
            <button type="button" class="btn btn-primary btn-sm lote-acao">
                <span class="material-symbols-outlined" aria-hidden="true">${opcoes.icone}</span>${t(opcoes.rotuloAcao)}
            </button>`;
    };

    const sincronizar = (): void => {
        const presentes = new Set<string>();
        caixas().forEach((caixa) => {
            const id = caixa.dataset.loteId ?? '';
            presentes.add(id);
            caixa.checked = selecionados.has(id);
            caixa.closest('[data-id]:not(input)')?.classList.toggle('is-selecionado', caixa.checked);
        });
        [...selecionados].forEach((id) => { if (!presentes.has(id)) selecionados.delete(id); });
        desenhar();
    };

    const limpar = (): void => {
        selecionados.clear();
        sincronizar();
    };

    opcoes.lista.addEventListener('change', (e) => {
        const caixa = (e.target as HTMLElement).closest<HTMLInputElement>('.lote-checkbox[data-lote-id]');
        if (!caixa) return;
        if (caixa.checked) selecionados.add(caixa.dataset.loteId ?? '');
        else selecionados.delete(caixa.dataset.loteId ?? '');
        sincronizar();
    });

    barra.addEventListener('click', async (e) => {
        const alvo = e.target as HTMLElement;
        if (alvo.closest('.lote-limpar')) { limpar(); return; }
        const botao = alvo.closest<HTMLButtonElement>('.lote-acao');
        if (!botao || !selecionados.size) return;
        botao.disabled = true;
        try {
            if (await opcoes.aoExecutar([...selecionados])) limpar();
        } finally {
            botao.disabled = false;
        }
    });

    desenhar();
    return { sincronizar, limpar };
}
