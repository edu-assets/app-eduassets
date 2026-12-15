import { html } from '../../core/utils/html.js';
import { t, formatarDataHoraCurta } from '../../core/state/i18nStore.js';
import type { AuthUser, LoanUI, OcorrenciaUI } from '../../types/index.js';

export interface AtividadeConta {
    emprestimosAbertos: LoanUI[];
    ocorrenciasAbertas: number;
    ocorrenciasResolvidas: number;
}

const doUsuario = (autor: { id?: number | null } | null | undefined, usuario: AuthUser): boolean =>
    autor?.id != null && Number(autor.id) === Number(usuario.id);

/** What this person did in the system, from data the app already holds (no extra request). */
export function calcularAtividade(usuario: AuthUser | null, loans: LoanUI[], ocorrencias: OcorrenciaUI[]): AtividadeConta | null {
    if (!usuario) return null;
    const emprestimosAbertos = loans
        .filter((loan) => (loan.status === 'aberto' || loan.status === 'agendado') && doUsuario(loan.criadoPor, usuario))
        .sort((a, b) => new Date(a.data).getTime() - new Date(b.data).getTime());
    return {
        emprestimosAbertos,
        ocorrenciasAbertas: ocorrencias.filter((o) => o.status === 'aberto' && doUsuario(o.criadoPor, usuario)).length,
        ocorrenciasResolvidas: ocorrencias.filter((o) => o.status === 'resolvidos' && doUsuario(o.resolvidoPor, usuario)).length
    };
}

/** The three oldest open loans this person registered: who has them, what, since when; then how many more. */
export function renderRecentes(loans: LoanUI[], limite = 3): string {
    if (!loans.length) return html`<li class="conta-recentes-vazio">${t('conta.sem_emprestimos')}</li>`;
    const linhas = loans.slice(0, limite).map((loan) => {
        const [primeiro, ...resto] = loan.itens;
        const itens = primeiro
            ? `${primeiro.quantidade}x ${primeiro.nome}${resto.length ? ` · ${t(resto.length === 1 ? 'conta.mais_um' : 'conta.mais').replace('{n}', String(resto.length))}` : ''}`
            : '';
        return html`
            <li class="conta-recente">
                <span class="conta-recente-quem"><strong>${loan.responsavel}</strong> · ${loan.aluno}</span>
                <span class="conta-recente-itens">${itens}</span>
                <time class="conta-recente-data" datetime="${loan.data}">${formatarDataHoraCurta(loan.data)}</time>
            </li>
        `;
    }).join('');
    // F9: the count above includes every open loan; say how many are not listed here.
    const restantes = loans.length - limite;
    if (restantes <= 0) return linhas;
    const texto = t(restantes === 1 ? 'conta.mais_emprestimo' : 'conta.mais_emprestimos').replace('{n}', String(restantes));
    return linhas + html`<li class="conta-recentes-vazio">${texto}</li>`;
}
