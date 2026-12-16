import { html, raw } from '../../core/utils/html.js';
import { escapeHtml } from '../../core/utils/sanitize.js';
import { getEquipamentoIcon } from '../../core/utils/equipamentoIcons.js';
import { renderStatusBadge, renderStatusIndicator } from '../../shared/components/statusBadge.js';
import { estadoAgendamento } from '../devolucao/agendamento.js';
import { renderPessoaProtegida } from '../../shared/components/restrictedPerson.js';
import { t, formatarDataHoraCurta, getLocale } from '../../core/state/i18nStore.js';
import { renderAutoriaEmprestimo, envolverAutoria } from '../../shared/components/autoria.js';
import { renderEmptyState, renderEmptyStateSemResultados } from '../../shared/components/emptyState.js';
import { caminhoIlustracao, renderIconeEquipamento } from '../../shared/components/kitVisual.js';
import { linhaDevolvidos, textoQuantidade } from '../devolucao/quantidades.js';
import type { Equipamento, LoanUI, LoanItemUI, CategoriaResumoDados } from '../../types/index.js';

/** Loan status for Histórico and its inspector. A booking whose window has ended reads "Expirado", as in Devoluções (F6). */
export function renderStatusEmprestimo(loan: LoanUI): string {
    if (loan.status === 'agendado' && estadoAgendamento(loan).situacao === 'expirado') {
        return renderStatusIndicator('expirado', t('devolucao.badge_expirado'));
    }
    return renderStatusBadge(loan.status);
}

const LIMITE_CHIPS_HISTORICO_PADRAO = 2;

export function renderDashboardCategoriaForm(dados: CategoriaResumoDados): string {
    // Read-only data reads as a ledger (label left, figure right), not as disabled form fields.
    // The panel title already names the model, so only the category is repeated here.
    const metrica = (classe: string, icone: string, rotulo: string, valor: number) => html`
        <div class="inspetor-metrica ${classe}">
            <dt><span class="metric-icon-wrap"><span class="material-symbols-outlined" aria-hidden="true">${icone}</span></span>${rotulo}</dt>
            <dd class="metric-readonly-value">${valor}</dd>
        </div>
    `;

    return html`
        <p class="inspetor-sub">${dados.categoria}</p>
        <h4 class="inspetor-secao">${t('dashboard.resumo_da_categoria')}</h4>
        <dl class="inspetor-metricas">
            ${raw(metrica('col-total', 'devices', t('dashboard.total'), dados.total))}
            ${raw(metrica('col-disponivel', 'check_circle', t('dashboard.disponiveis'), dados.disponivel))}
            ${raw(metrica('col-emprestado', 'schedule', t('dashboard.emprestados'), dados.emprestado))}
            ${raw(metrica('col-manutencao', 'build', t('dashboard.manutencao'), dados.manutencao))}
            ${raw(metrica('col-quebrado', 'warning', t('dashboard.quebrados'), dados.quebrado))}
        </dl>
    `;
}

/** Status de estoque exibido na linha: 'esgotado' (disponível 0), 'estoque-baixo' (≤10% do total) ou null. */
export function statusEstoqueEquipamento(equipamento: Equipamento): 'esgotado' | 'estoque-baixo' | 'desativado' | null {
    // Inactive equipment stays listed for reference, marked as such and out of the totals (rule 3).
    if (equipamento.ativo === false) return 'desativado';
    const total = equipamento.quantidadeTotal;
    const disponivel = equipamento.quantidadeDisponivel;
    if (!(total > 0)) return null;
    if (disponivel === 0) return 'esgotado';
    if (disponivel > 0 && disponivel <= Math.max(1, Math.floor(total * 0.1))) return 'estoque-baixo';
    return null;
}

/** Units on loan and in open maintenance per equipment id (Estoque columns, F8). */
export interface ContagensEstoque {
    emprestado: Map<string, number>;
    manutencao: Map<string, number>;
}

const SEM_CONTAGENS: ContagensEstoque = { emprestado: new Map(), manutencao: new Map() };

function renderDashboardEstoqueLinha(equipamento: Equipamento, contagens: ContagensEstoque): string {
    const id = String(equipamento.id);
    const status = statusEstoqueEquipamento(equipamento);
    // One mark per cell: "Esgotado" replaces the 0 it would repeat; low stock tints the number and names it on hover
    // and for screen readers, instead of a number plus a seal side by side.
    const celulaDisponivel = status === 'esgotado' || status === 'desativado'
        ? renderStatusBadge(status)
        : status === 'estoque-baixo'
            ? html`<span class="estoque-qtd--baixo" title="${t('dashboard.estoque_baixo')}"><span class="material-symbols-outlined" aria-hidden="true">warning</span>${equipamento.quantidadeDisponivel}<span class="visually-hidden">${t('dashboard.estoque_baixo')}</span></span>`
            : String(equipamento.quantidadeDisponivel);
    return html`
        <div class="estoque-row${raw(status === 'desativado' ? ' is-desativado' : '')}" data-id="${equipamento.id}" data-equipamento-id="${equipamento.id}"
            role="button" tabindex="0">
            <span data-col="categoria">
                ${raw(renderIconeEquipamento(equipamento.categoria?.nome, 'estoque-icone'))}
                <span class="estoque-textos">
                    <span class="estoque-modelo">${equipamento.modelo}</span>
                    <span class="estoque-categoria">${equipamento.categoria?.nome ?? ''}</span>
                </span>
            </span>
            <span data-col="total" data-label="${t('dashboard.total')}">${equipamento.quantidadeTotal}</span>
            <span data-col="disponivel" data-label="${t('dashboard.disponivel')}">${raw(celulaDisponivel)}</span>
            <span data-col="emprestado" data-label="${t('dashboard.emprestados')}">${contagens.emprestado.get(id) ?? 0}</span>
            <span data-col="manutencao" data-label="${t('dashboard.manutencao')}">${contagens.manutencao.get(id) ?? 0}</span>
            <span data-col="quebrado" data-label="${t('dashboard.quebrado')}">${equipamento.quantidadeQuebrada}</span>
        </div>
    `;
}

/** `termoBusca`: busca ativa que zerou a lista (distingue "sem resultados" de "nada cadastrado"). */
export function renderDashboardEstoqueContent(equipamentos: Equipamento[], termoBusca = '', contagens: ContagensEstoque = SEM_CONTAGENS): string {
    const header = html`
        <div class="estoque-header">
            <span>${t('dashboard.equipamento')}</span>
            <span>${t('dashboard.total')}</span>
            <span>${t('dashboard.disponivel')}</span>
            <span>${t('dashboard.emprestados')}</span>
            <span>${t('dashboard.manutencao')}</span>
            <span>${t('dashboard.quebrado')}</span>
        </div>
    `;

    const linhas = equipamentos.length
        ? equipamentos.map((e) => renderDashboardEstoqueLinha(e, contagens)).join('')
        : termoBusca.trim()
            ? renderEmptyStateSemResultados({ consulta: termoBusca, containerClass: 'estado-vazio-resultados', limpar: 'busca' })
            : renderEmptyState({
                containerClass: 'estado-vazio-resultados',
                imageSrc: caminhoIlustracao('semEquipamentos'),
                imageClass: 'estado-ilustracao estado-ilustracao--sm',
                titulo: t('dashboard.nenhum_equipamento_cadastrado')
            });

    return header + linhas;
}

export function renderDashboardAndamentoContent(loans: LoanUI[]): string {
    if (!loans.length) return '';

    return loans.map((loan) => {
        const itensTexto = loan.itens.map((item) => escapeHtml(textoQuantidade(item))).join(', ');
        return html`
            <div class="dashboard-andamento-item">
                <span class="dashboard-andamento-resp">${raw(renderPessoaProtegida(loan.responsavel, loan.restrito))}</span>
                <span class="dashboard-andamento-itens">${raw(itensTexto)}</span>
            </div>
        `;
    }).join('');
}

export function renderDashboardChip(item: LoanItemUI): string {
    const titulo = `${item.quantidade}x ${escapeHtml(item.nome)}`;
    return html`
        <span class="historico-item-chip" title="${raw(titulo)}">
            <span class="icon-badge icon-badge--sm icon-badge--primary">
                <span class="material-symbols-outlined">${getEquipamentoIcon(item.id)}</span>
            </span>
            <span class="historico-item-qtd">${item.quantidade}</span>
            <span class="historico-item-nome">${item.nome}</span>
        </span>
    `;
}

/**
 * Desktop: até `limiteChips` chips (ícone + quantidade) e "+N". Mobile (via CSS): só o 1º chip, com nome, seguido
 * do "+N" compacto (`historico-item-mais-compacto`, oculto no desktop) com o total de itens restantes.
 */
export function renderDashboardChipsItens(itens: LoanItemUI[], limiteChips: number = LIMITE_CHIPS_HISTORICO_PADRAO): string {
    const compacto = itens.length > 1
        ? html`<span class="historico-item-chip historico-item-chip-mais historico-item-mais-compacto">+${itens.length - 1}</span>`
        : '';

    if (itens.length <= limiteChips) {
        return itens.map(renderDashboardChip).join('') + compacto;
    }

    const visiveis = itens.slice(0, limiteChips);
    const restantes = itens.length - visiveis.length;

    return visiveis.map(renderDashboardChip).join('') +
        html`<span class="historico-item-chip historico-item-chip-mais">+${restantes}</span>` + compacto;
}

export function renderDashboardHistoricoContent(loans: LoanUI[], limiteChips: number = LIMITE_CHIPS_HISTORICO_PADRAO): string {
    if (!loans.length) return '';

    return loans.map((loan) => html`
        <div class="historico-row" data-id="${loan.id}" role="button" tabindex="0">
            <span data-col="responsavel" data-label="${t('devolucao.responsavel')}">${raw(renderPessoaProtegida(loan.responsavel, loan.restrito))}</span>
            <span data-col="solicitante" data-label="${t('shell.solicitante')}">${raw(renderPessoaProtegida(loan.aluno, loan.restrito))}</span>
            <span class="historico-data" data-col="retirada" data-label="${t('shell.retirada')}">${formatarDataHoraCurta(loan.data)}</span>
            <span class="historico-data" data-col="devolucao" data-label="${t('shell.devolucao')}">${formatarDataHoraCurta(loan.dataDevolucao) || '—'}</span>
            <div class="historico-itens" data-col="itens" data-label="Itens">${raw(renderDashboardChipsItens(loan.itens, limiteChips))}</div>
            <span data-col="status" data-label="${t('shell.status')}">${raw(renderStatusEmprestimo(loan))}</span>
        </div>
    `).join('');
}

/**
 * Linha de retirada do detalhe: agendamento já retirado mostra "Agendado para {data} · Retirado às {hora}";
 * os demais (inclusive o agendamento ainda pendente) mostram a data de retirada.
 */
export function textoRetiradaDetalhe(loan: LoanUI): string {
    // Never picked up: only the scheduled start is true.
    if (loan.status === 'nao_retirado') return `${t('devolucao.agendado_para')} ${formatarDataHoraCurta(loan.dataAgendada ?? loan.data)}`;
    if (loan.dataAgendada && loan.status !== 'agendado') {
        const retirada = new Date(loan.data);
        const hora = Number.isNaN(retirada.getTime())
            ? ''
            : retirada.toLocaleTimeString(getLocale(), { hour: '2-digit', minute: '2-digit' });
        return t('devolucao.detalhe_agendado_retirado')
            .replace('{data}', formatarDataHoraCurta(loan.dataAgendada))
            .replace('{hora}', hora);
    }
    return `${t('dashboard.retirada_em')} ${formatarDataHoraCurta(loan.data)}`;
}

export function renderDashboardHistoricoDetalheBody(loan: LoanUI): string {
    const linhaPrevista = loan.dataPrevistaDevolucao
        ? html`<span class="devolucao-detalhe-pessoa-data">${t('emprestimo.devolucao_prevista')}: ${formatarDataHoraCurta(loan.dataPrevistaDevolucao)}</span>`
        : '';

    const itensHtml = loan.itens.map((item) => html`
        <li>
            <span class="icon-badge icon-badge--sm icon-badge--primary">
                <span class="material-symbols-outlined">${getEquipamentoIcon(item.id)}</span>
            </span>
            <span class="detalhe-item-nome"><span class="detalhe-item-qtd-num">${item.quantidade}x</span> ${item.nome}</span>
            ${raw(linhaDevolvidos(item))}
        </li>
    `).join('');

    const obsHtml = loan.observacao ? html`
        <div class="devolucao-detalhe-secao devolucao-detalhe-obs">
            <span class="detalhe-emprestimo-obs-label">${t('dashboard.observacao')}</span>
            <p>${loan.observacao}</p>
        </div>
    ` : '';
    // Note left by whoever resolved an expired schedule (Não retirado / Retirado sem confirmação).
    const notaHtml = loan.notaResolucao ? html`
        <div class="devolucao-detalhe-secao devolucao-detalhe-obs">
            <span class="detalhe-emprestimo-obs-label">${t('dashboard.nota_resolucao')}</span>
            <p>${loan.notaResolucao}</p>
        </div>
    ` : '';

    return html`
        <div class="devolucao-detalhe-pessoa">
            <div class="devolucao-detalhe-resp">
                <span class="devolucao-papel-icon devolucao-papel-icon-sm">
                    <span class="material-symbols-outlined">badge</span>
                </span>
                <div class="devolucao-detalhe-pessoa-info">
                    <span class="devolucao-detalhe-rotulo">${t('devolucao.responsavel')}</span>
                    <span class="info-resp">${raw(renderPessoaProtegida(loan.responsavel, loan.restrito))}</span>
                </div>
            </div>
            <div class="devolucao-detalhe-solicitante">
                <span class="devolucao-detalhe-rotulo">${t('shell.solicitante')}</span>
                <span class="info-value">${raw(renderPessoaProtegida(loan.aluno, loan.restrito))}</span>
            </div>
            <span class="devolucao-detalhe-pessoa-data">${textoRetiradaDetalhe(loan)}</span>
            ${raw(linhaPrevista)}
            <span class="devolucao-detalhe-pessoa-data">${t('shell.devolucao')}: ${formatarDataHoraCurta(loan.dataDevolucao) || '—'}</span>
        </div>

        <div class="devolucao-detalhe-secao">
            <div class="devolucao-detalhe-secao-header">
                <span>${t('dashboard.itens_emprestados')}</span>
                <span class="devolucao-detalhe-contagem">(${loan.itens.length})</span>
            </div>
            <ul class="detalhe-emprestimo-lista">${raw(itensHtml)}</ul>
        </div>

        ${raw(obsHtml)}
        ${raw(notaHtml)}

        ${raw(envolverAutoria(renderAutoriaEmprestimo(loan)))}
    `;
}
