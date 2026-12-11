import { subscribe as subscribeI18n, t } from '../../core/state/i18nStore.js';

/** Keeps the band summary next to the form in step with what is filled in. */
const LIMITE_LINHAS = 3;

function texto(el: Element | null): string {
    return el?.textContent?.trim() ?? '';
}

export function atualizarResumoEmprestimo(form: HTMLFormElement): void {
    const definir = (id: string, valor: string) => {
        const el = document.getElementById(id);
        if (el) el.textContent = valor || '—';
    };
    const responsavel = form.querySelector<HTMLSelectElement>('#responsavel');
    const escolhido = responsavel && responsavel.value ? texto(responsavel.selectedOptions[0] ?? null) : '';
    definir('emprestimo-resumo-responsavel', escolhido);
    definir('emprestimo-resumo-solicitante', form.querySelector<HTMLInputElement>('#solicitante')?.value.trim() ?? '');
    definir('emprestimo-resumo-data', form.querySelector<HTMLInputElement>('#data-emprestimo')?.value ?? '');

    const destino = document.getElementById('emprestimo-resumo-itens');
    if (!destino) return;
    const linhas = [...form.querySelectorAll('#itens-emprestimo-list .item-emprestimo-row')].map(
        (row) => `${texto(row.querySelector('.item-emprestimo-qtd'))} ${texto(row.querySelector('.item-emprestimo-nome'))}`.trim()
    );
    destino.replaceChildren();
    if (!linhas.length) {
        destino.textContent = '—';
        return;
    }
    // Past the limit the list ends in "…": a toggle that opens every item (and closes them again).
    const excede = linhas.length > LIMITE_LINHAS;
    if (!excede) delete destino.dataset.expandido;
    const expandido = excede && destino.dataset.expandido === 'true';
    const visiveis = excede && !expandido ? linhas.slice(0, LIMITE_LINHAS) : linhas;
    visiveis.forEach((linha, i) => {
        const span = document.createElement('span');
        span.className = 'emprestimo-resumo-itens-linha';
        if (expandido && i >= LIMITE_LINHAS) span.classList.add('is-revelada');
        span.textContent = linha;
        destino.append(span);
    });
    if (!excede) return;

    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'emprestimo-resumo-mais';
    botao.setAttribute('aria-expanded', String(expandido));
    const rotulo = expandido
        ? t('emprestimo.resumo_ver_menos')
        : t('emprestimo.resumo_ver_todos').replace('{n}', String(linhas.length));
    botao.setAttribute('aria-label', rotulo);
    botao.title = rotulo;
    botao.innerHTML = expandido
        ? '<span class="material-symbols-outlined" aria-hidden="true">expand_less</span>'
        : '<span aria-hidden="true">…</span><span class="material-symbols-outlined" aria-hidden="true">expand_more</span>';
    botao.addEventListener('click', () => {
        destino.dataset.expandido = String(!expandido);
        atualizarResumoEmprestimo(form);
        destino.querySelector<HTMLButtonElement>('.emprestimo-resumo-mais')?.focus();
    });
    destino.append(botao);
}

export function ligarResumoEmprestimo(form: HTMLFormElement): void {
    const atualizar = () => atualizarResumoEmprestimo(form);
    form.addEventListener('input', atualizar);
    form.addEventListener('change', atualizar);
    const lista = form.querySelector('#itens-emprestimo-list');
    if (lista) new MutationObserver(atualizar).observe(lista, { childList: true, subtree: true });
    subscribeI18n(atualizar);
    atualizar();
}
