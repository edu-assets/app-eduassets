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
    const visiveis = linhas.slice(0, LIMITE_LINHAS);
    if (linhas.length > LIMITE_LINHAS) visiveis.push(`+${linhas.length - LIMITE_LINHAS}`);
    for (const linha of visiveis) {
        const span = document.createElement('span');
        span.className = 'emprestimo-resumo-itens-linha';
        span.textContent = linha;
        destino.append(span);
    }
}

export function ligarResumoEmprestimo(form: HTMLFormElement): void {
    const atualizar = () => atualizarResumoEmprestimo(form);
    form.addEventListener('input', atualizar);
    form.addEventListener('change', atualizar);
    const lista = form.querySelector('#itens-emprestimo-list');
    if (lista) new MutationObserver(atualizar).observe(lista, { childList: true, subtree: true });
    atualizar();
}
