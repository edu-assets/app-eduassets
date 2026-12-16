import { html, raw } from '../../core/utils/html.js';
import { getEquipamentoIcon } from '../../core/utils/equipamentoIcons.js';
import { gerarIniciais, formatarHora } from './utils.js';
import { linhaDevolvidos, resumoParcial, textoQuantidade } from './quantidades.js';
import { unidadesPendentes } from '../../core/utils/estoque.js';
import { estadoAgendamento, formatarInstante, partesQuando } from './agendamento.js';
import type { EstadoAgendamento } from './agendamento.js';
import { renderEmptyState, renderEmptyStateSemResultados } from '../../shared/components/emptyState.js';
import { caminhoIlustracao } from '../../shared/components/kitVisual.js';
import { renderPessoaProtegida, renderIniciaisProtegidas } from '../../shared/components/restrictedPerson.js';
import { renderStatusIndicator } from '../../shared/components/statusBadge.js';
import { t } from '../../core/state/i18nStore.js';
import { isAcessoConvidadoAutorizado } from '../../core/state/authStore.js';
import { isAdmin } from '../../core/auth/permissions.js';
import { renderAutoriaCriador, envolverAutoria } from '../../shared/components/autoria.js';
import type { LoanItemUI, LoanUI } from '../../types/index.js';

const LIMITE_ICONES_CARD = 3;

export function renderDevolucaoEmptyState(): string {
    return renderEmptyState({
        containerClass: 'devolucao-vazia',
        imageSrc: caminhoIlustracao('tudoDevolvido'),
        imageClass: 'estado-ilustracao',
        titulo: t('devolucao.emprestimos_aparecerao_aqui'),
        tituloClass: 'devolucao-vazia-texto',
        subtitulo: t('devolucao.registre_um_novo_emprestimo_para_comecar'),
        subtituloClass: 'devolucao-vazia-sub'
    });
}

export function renderAgendamentosEmptyState(): string {
    return renderEmptyState({
        containerClass: 'devolucao-vazia',
        imageSrc: caminhoIlustracao('tudoDevolvido'),
        imageClass: 'estado-ilustracao',
        titulo: t('devolucao.agendamentos_vazio'),
        tituloClass: 'devolucao-vazia-texto',
        subtitulo: t('devolucao.agendamentos_vazio_sub'),
        subtituloClass: 'devolucao-vazia-sub'
    });
}

export function renderDevolucaoSemResultados(consulta: string): string {
    return renderEmptyStateSemResultados({
        consulta,
        limpar: 'busca',
        containerClass: 'devolucao-vazia',
        tituloClass: 'devolucao-vazia-texto'
    });
}

export function renderDevolucaoTabelaHeader(): string {
    return html`
        <div class="devolucao-tabela-header">
            <span>${t('devolucao.responsavel')}</span>
            <span>${t('devolucao.equipamentos')}</span>
            <span>${t('devolucao.emprestimo')}</span>
            <span>${t('devolucao.acoes')}</span>
        </div>
    `;
}

/** `title` com o texto completo quando a célula corta com reticências; omitido para convidados (dado restrito). */
function tituloSeVisivel(valor: string, restrito = false): string {
    return restrito || isAcessoConvidadoAutorizado() ? '' : html` title="${valor}"`;
}

/** Another teacher's loan seen from a teacher account: no actions, only whether the units are out or reserved. */
function renderAcaoRestrita(chave: string): string {
    return html`<span class="devolucao-restrito-status">${t(chave)}</span>`;
}

export function renderAgendamentoTabelaHeader(): string {
    return html`
        <div class="devolucao-tabela-header devolucao-tabela-header--agendamento">
            <span>${t('devolucao.responsavel')}</span>
            <span>${t('devolucao.equipamentos')}</span>
            <span>${t('agendamento.quando')}</span>
            <span>${t('devolucao.acoes')}</span>
        </div>
    `;
}

/** Só o que pede atenção ganha palavra: "Atrasado" (vermelho) e "Expirado" (laranja, pendente de resolução). "Hoje" já está no dia. */
const ALERTA_SITUACAO: Partial<Record<EstadoAgendamento['situacao'], string>> = {
    atrasado: 'devolucao.badge_atrasado',
    expirado: 'devolucao.badge_expirado'
};

/** Texto de apoio quando a retirada ainda não está liberada (vazio nos demais casos). */
export function textoLiberacaoAgendamento(estado: EstadoAgendamento, referencia: Date): string {
    if (estado.podeConfirmar || estado.situacao === 'expirado') return '';
    return t('devolucao.retirada_a_partir_de').replace('{hora}', formatarInstante(estado.liberaEm, referencia));
}

/** Coluna "Quando": dia e janela numa linha; abaixo, só se pedir atenção, "Atrasado" ou "Expirado". Refeita pelo timer. */
export function renderAgendamentoColData(loan: LoanUI, referencia: Date): string {
    const estado = estadoAgendamento(loan, referencia);
    const { dia, janela } = partesQuando(estado.inicio, estado.fim, referencia);
    // Someone else's schedule never reads as late or expired to a teacher (only whether it is reserved).
    const chave = loan.restrito ? undefined : ALERTA_SITUACAO[estado.situacao];
    const alerta = chave ? html`<span class="agendamento-alerta agendamento-alerta--${estado.situacao}">${t(chave)}</span>` : '';
    return html`
        <span class="agendamento-quando"><span class="agendamento-dia">${dia}</span><span class="agendamento-janela">${janela}</span></span>
        ${raw(alerta)}
    `;
}

/**
 * Primary action of a schedule: "Confirmar retirada", or "Resolver" (warning) once the window has expired.
 * Only administrators resolve an expired schedule (14/12); others see the button disabled with the reason as title.
 */
export function papelAcaoAgendamento(estado: EstadoAgendamento, admin: boolean = isAdmin()): {
    chave: string; titulo: string; icone: string; classe: string; habilitado: boolean;
} {
    if (estado.situacao === 'expirado') {
        return {
            chave: 'devolucao.resolver', titulo: admin ? 'devolucao.resolver' : 'devolucao.resolver_so_admin',
            icone: 'pending_actions', classe: 'btn-warning', habilitado: admin,
        };
    }
    return { chave: 'devolucao.confirmar_retirada', titulo: 'devolucao.confirmar_retirada', icone: 'how_to_reg', classe: 'btn-primary', habilitado: estado.podeConfirmar };
}

export function renderAgendamentoCard(loan: LoanUI, referencia: Date): string {
    const estado = estadoAgendamento(loan, referencia);
    const papel = papelAcaoAgendamento(estado);
    return html`
        <div class="devolucao-item devolucao-item--agendamento" data-id="${loan.id}" data-agendamento="1" tabindex="0">
            ${raw(renderColResp(loan))}
            <div class="devolucao-col-equip">
                <div class="devolucao-itens-icons">${raw(renderItensIcons(loan.itens))}</div>
            </div>
            <div class="devolucao-col-data">${raw(renderAgendamentoColData(loan, referencia))}</div>
            <div class="devolucao-col-acao">${raw(loan.restrito ? renderAcaoRestrita('devolucao.reservado') : renderAcoesAgendamento(loan, estado, papel, referencia))}</div>
        </div>
    `;
}

function renderAcoesAgendamento(loan: LoanUI, estado: EstadoAgendamento, papel: ReturnType<typeof papelAcaoAgendamento>, referencia: Date): string {
    return html`
                <button type="button" class="btn ${papel.classe} btn-sm confirmar-retirada-btn" data-id="${loan.id}" title="${t(papel.titulo)}" data-requires-auth${raw(papel.habilitado ? '' : ' disabled')}>
                    <span class="material-symbols-outlined" aria-hidden="true">${papel.icone}</span><span class="devolucao-acao-rotulo">${t(papel.chave)}</span>
                </button>
                <span class="agendamento-libera">${textoLiberacaoAgendamento(estado, referencia)}</span>
                <span class="registros-row-menu-wrap">
                    <button type="button" class="registros-row-menu-btn devolucao-menu-btn" aria-label="${t('controle.mais_opcoes')}" aria-haspopup="menu" aria-expanded="false">
                        <span class="material-symbols-outlined" aria-hidden="true">more_horiz</span>
                    </button>
                    <div class="registros-row-menu" role="menu">
                        <button type="button" role="menuitem" class="registros-row-menu-opcao registros-row-menu-opcao-danger excluir-agendamento-btn" data-id="${loan.id}" data-requires-auth>${t('devolucao.excluir_agendamento')}</button>
                    </div>
                </span>
    `;
}

function renderColResp(loan: LoanUI): string {
    return html`
            <div class="devolucao-col-resp">
                <div class="devolucao-avatar">${raw(renderIniciaisProtegidas(gerarIniciais(loan.responsavel), loan.restrito))}</div>
                <div class="devolucao-textos-resp">
                    <span class="info-resp-nome"${raw(tituloSeVisivel(loan.responsavel, loan.restrito))}>${raw(renderPessoaProtegida(loan.responsavel, loan.restrito))}</span>
                    ${raw(loan.restrito ? '' : html`<span class="info-aluno-nome"${raw(tituloSeVisivel(loan.aluno))}>${raw(renderPessoaProtegida(loan.aluno))}</span>`)}
                    ${raw(envolverAutoria(renderAutoriaCriador(loan, 'autoria.registrado_por')))}
                </div>
            </div>
    `;
}

export function renderDevolucaoCard(loan: LoanUI): string {
    const temObservacao = loan.observacao ? html`
        <span class="info-data-relativa">
            <span class="icon-badge icon-badge--sm icon-badge--neutral">
                <span class="material-symbols-outlined">sticky_note_2</span>
            </span>
            <span class="info-data-texto">${t('devolucao.com_observacao')}</span>
        </span>
    ` : '';

    const parcial = resumoParcial(loan.itens);
    const faixaParcial = parcial ? html`
        <div class="devolucao-parcial-faixa">
            <span class="material-symbols-outlined" aria-hidden="true">pending_actions</span>
            <strong>${t('devolucao.parcial_titulo')}</strong>
            <span class="devolucao-parcial-faltam">${t('devolucao.parcial_faltam').replace('{n}', String(parcial.faltam)).replace('{total}', String(parcial.total))}</span>
        </div>
    ` : '';

    return html`
        <div class="devolucao-item${parcial ? ' devolucao-item--parcial' : ''}" data-id="${loan.id}" tabindex="0">
            ${raw(faixaParcial)}
            ${raw(renderColResp(loan))}
            <div class="devolucao-col-equip">
                <div class="devolucao-itens-icons">${raw(renderItensIcons(loan.itens))}</div>
            </div>
            <div class="devolucao-col-data">
                <span class="info-data-completa">
                    <span class="icon-badge icon-badge--sm icon-badge--neutral">
                        <span class="material-symbols-outlined">schedule</span>
                    </span>
                    ${formatarHora(loan.createdAt)}
                </span>
                ${raw(temObservacao)}
            </div>
            <div class="devolucao-col-acao">${raw(loan.restrito ? renderAcaoRestrita('devolucao.em_uso') : html`
                <label class="lote-selecionar" title="${t('lote.selecionar')}">
                    <input type="checkbox" class="lote-checkbox" data-lote-id="${loan.id}" aria-label="${t('lote.selecionar')}: ${loan.responsavel}">
                </label>
                <button class="btn btn-primary btn-sm devolver-btn" data-id="${loan.id}" data-requires-auth>${t('devolucao.devolver')}</button>`)}</div>
        </div>
    `;
}

// Items already back in full leave the card: the list is about what is still out.
export function renderItensIcons(todos: LoanItemUI[]): string {
    const pendentes = todos.filter((item) => unidadesPendentes(item) > 0);
    const itens = pendentes.length ? pendentes : todos;
    if (itens.length <= LIMITE_ICONES_CARD) {
        return itens.map(renderItemIconPill).join('');
    }

    const visiveis = itens.slice(0, LIMITE_ICONES_CARD - 1);
    const restantes = itens.length - visiveis.length;

    return visiveis.map(renderItemIconPill).join('') +
        `<div class="devolucao-item-icon-pill devolucao-item-icon-mais" title="+${restantes} ${restantes > 1 ? t('devolucao.itens') : t('devolucao.item')}">+${restantes}</div>`;
}

/** "28x Tablet", or "1 de 28x Tablet" once part of it came back (partial return): the chip shows what is still out. */
export function renderItemIconPill(item: LoanItemUI): string {
    const texto = textoQuantidade(item);
    return html`
        <div class="devolucao-item-icon-pill" data-eq="${item.id}" title="${texto}">
            <span class="icon-badge icon-badge--sm icon-badge--primary">
                <span class="material-symbols-outlined">${getEquipamentoIcon(item.id)}</span>
            </span>
            <span class="devolucao-item-icon-pill-texto">${texto}</span>
        </div>
    `;
}

// Every item of an open loan is pending until the return: the panel says it once (title and action), not per row.
export function renderDetalheItensView(itens: LoanItemUI[]): string {
    return itens.map((item) => html`
        <li>
            <span class="icon-badge icon-badge--sm icon-badge--primary">
                <span class="material-symbols-outlined">${getEquipamentoIcon(item.id)}</span>
            </span>
            <span class="detalhe-item-nome" title="${item.quantidade}x ${item.nome}"><span class="detalhe-item-qtd-num">${item.quantidade}x</span> ${item.nome}</span>
            ${raw(linhaDevolvidos(item))}
        </li>
    `).join('');
}

export function renderDetalheItensEdit(itens: LoanItemUI[]): string {
    return itens.map((item) => html`
        <li class="detalhe-emprestimo-item-edit">
            <input type="number" min="${Math.max(1, item.devolvida ?? 0)}" class="detalhe-item-qtd" value="${item.quantidade}" data-id="${item.id}">
            <span class="detalhe-item-nome" title="${item.nome}">${item.nome}</span>
            <button type="button" class="item-emprestimo-remover detalhe-item-remover" data-id="${item.id}" aria-label="${t('devolucao.remover')}: ${item.nome}" title="${t('devolucao.remover')}">
                <span class="material-symbols-outlined">close</span>
            </button>
        </li>
    `).join('');
}

export function renderDetalheObservacao(observacao: string | null | undefined): string {
    if (!observacao) return '';
    return html`<span class="detalhe-emprestimo-obs-label">${t('devolucao.observacao')}</span><p>${observacao}</p>`;
}
