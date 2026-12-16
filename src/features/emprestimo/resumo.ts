import { formatarDataHoraCurta, subscribe as subscribeI18n, t } from '../../core/state/i18nStore.js';
import { isProfessor } from '../../core/auth/permissions.js';
import { getUsuario, subscribe as subscribeAuth } from '../../core/state/authStore.js';

/** Keeps the band summary next to the form in step with what is filled in. */
// The <dd> fields carry data-i18n-exclude: this module writes them already translated (and again on language change);
// the page translator would otherwise stamp the "Falta escolher" key on them and overwrite the chosen name.
const LIMITE_LINHAS = 3;

function texto(el: Element | null): string {
    return el?.textContent?.trim() ?? '';
}

function marcar(el: HTMLElement, valor: string, chaveFalta: string): void {
    el.classList.toggle('is-falta', !valor);
    if (valor) {
        el.textContent = valor;
        return;
    }
    const icone = document.createElement('span');
    icone.className = 'material-symbols-outlined';
    icone.setAttribute('aria-hidden', 'true');
    icone.textContent = 'error';
    el.replaceChildren(icone, t(chaveFalta));
}

export function atualizarResumoEmprestimo(form: HTMLFormElement, prazo?: () => Date | null): void {
    // F11: an empty required field reads as missing (amber + icon), so Registrar never looks ready too early.
    const definir = (id: string, valor: string, chaveFalta: string) => {
        const el = document.getElementById(id);
        if (el) marcar(el, valor, chaveFalta);
    };
    const responsavel = form.querySelector<HTMLSelectElement>('#responsavel');
    // Teacher accounts lend in their own name (the server fills it): the select stays hidden and empty.
    const escolhido = isProfessor()
        ? getUsuario()?.nome ?? ''
        : responsavel && responsavel.value ? texto(responsavel.selectedOptions[0] ?? null) : '';
    definir('emprestimo-resumo-responsavel', escolhido, 'emprestimo.resumo_falta_escolher');
    definir('emprestimo-resumo-solicitante', form.querySelector<HTMLInputElement>('#solicitante')?.value.trim() ?? '', 'emprestimo.resumo_falta_preencher');
    definir('emprestimo-resumo-data', form.querySelector<HTMLInputElement>('#data-emprestimo')?.value ?? '', 'emprestimo.resumo_falta_preencher');
    if (prazo) definir('emprestimo-resumo-prazo', formatarDataHoraCurta(prazo()), 'emprestimo.resumo_falta_escolher');

    const destino = document.getElementById('emprestimo-resumo-itens');
    if (!destino) return;
    const linhas = [...form.querySelectorAll('#itens-emprestimo-list .item-emprestimo-row')].map(
        (row) => `${texto(row.querySelector('.item-emprestimo-qtd'))} ${texto(row.querySelector('.item-emprestimo-nome'))}`.trim()
    );
    if (!linhas.length) {
        marcar(destino, '', 'emprestimo.resumo_falta_itens');
        return;
    }
    destino.classList.remove('is-falta');
    destino.replaceChildren();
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
        atualizarResumoEmprestimo(form, prazo);
        destino.querySelector<HTMLButtonElement>('.emprestimo-resumo-mais')?.focus();
    });
    destino.append(botao);
}

export function ligarResumoEmprestimo(form: HTMLFormElement, prazo?: () => Date | null): void {
    const atualizar = () => atualizarResumoEmprestimo(form, prazo);
    form.addEventListener('input', atualizar);
    form.addEventListener('change', atualizar);
    const lista = form.querySelector('#itens-emprestimo-list');
    if (lista) new MutationObserver(atualizar).observe(lista, { childList: true, subtree: true });
    subscribeI18n(atualizar);
    subscribeAuth(atualizar);
    atualizar();
}
