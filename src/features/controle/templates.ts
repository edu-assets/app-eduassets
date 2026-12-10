import { attr, html, raw } from '../../core/utils/html.js';
import { renderEmptyState } from '../../shared/components/emptyState.js';
import { caminhoIlustracao } from '../../shared/components/kitVisual.js';
import { t, formatarDataHoraCurta } from '../../core/state/i18nStore.js';
import { renderAutoriaBloco } from '../../shared/components/autoria.js';
import type { CampoAutor } from '../../core/utils/autoria.js';
import type { OcorrenciaUI } from '../../types/index.js';

interface ProblemaInfo {
    label: string;
    icon: string;
}

const PROBLEMA_ICONS: Record<string, ProblemaInfo> = {
    tela: { label: 'controle.tela', icon: 'monitor' },
    audio: { label: 'controle.audio', icon: 'headphones' },
    bateria: { label: 'controle.bateria', icon: 'battery_alert' },
    cabo: { label: 'controle.cabo', icon: 'cable' },
    touch: { label: 'controle.touch', icon: 'touch_app' },
    teclado: { label: 'controle.teclado', icon: 'keyboard' },
    botao: { label: 'controle.botao', icon: 'smart_button' },
    carcaca: { label: 'controle.carcaca', icon: 'construction' },
    outro: { label: 'controle.outro', icon: 'help' }
};

export const ICONE_POR_TIPO: Record<string, string> = {
    observacao: 'chat_bubble',
    manutencao: 'build',
    quebrado: 'heart_broken',
    resolvidos: 'task_alt'
};

export function renderControleMenuAcoes(tipo: string): string {
    const opcaoEditar = tipo !== 'resolvidos'
        ? html`<button type="button" role="menuitem" class="registros-row-menu-opcao" data-acao="editar" data-requires-auth>${t('controle.editar')}</button>`
        : '';
    const opcaoResolver = (tipo === 'manutencao' || tipo === 'quebrado')
        ? html`<button type="button" role="menuitem" class="registros-row-menu-opcao" data-acao="resolver" data-requires-auth>${t('controle.resolver')}</button>`
        : '';

    return html`
        <span class="registros-row-menu-wrap">
            <button type="button" class="registros-row-menu-btn" aria-label="${t('controle.mais_opcoes')}" aria-haspopup="menu" aria-expanded="false">
                <span class="material-symbols-outlined">more_vert</span>
            </button>
            <div class="registros-row-menu" role="menu">
                ${raw(opcaoResolver)}
                ${raw(opcaoEditar)}
                <button type="button" role="menuitem" class="registros-row-menu-opcao registros-row-menu-opcao-danger" data-acao="excluir" data-requires-admin>${t('controle.excluir')}</button>
            </div>
        </span>
    `;
}

/** One authorship line under the date (who resolved it, or who created it); every line stays in the tooltip. */
function renderAutoriaResumo(dados: OcorrenciaUI, ehResolvido: boolean): string {
    // The column header already says what the date is ("Resolvido em", "Registrado em"): the line only says who.
    const linha = renderAutoriaBloco(dados, [{ campo: ehResolvido ? 'resolvidoPor' : 'criadoPor', chave: 'autoria.por' }]);
    if (!linha) return '';
    const campos: [Exclude<CampoAutor, 'devolvidoPor'>, string][] = [['criadoPor', 'autoria.criada_por'], ['atualizadoPor', 'autoria.editado_por']];
    if (ehResolvido) campos.push(['resolvidoPor', 'autoria.resolvida_por']);
    const titulo = campos
        .filter(([campo]) => dados[campo]?.nome)
        .map(([campo, chave]) => `${t(chave)} ${dados[campo]!.nome}`)
        .join('\n');
    return html`<div class="autoria-bloco autoria-bloco--linha" title="${titulo}">${raw(linha)}</div>`;
}

export function renderControleLinha(tipo: string, dados: OcorrenciaUI): string {
    const problemaInfo = PROBLEMA_ICONS[dados.problema] || PROBLEMA_ICONS.outro;
    const iconeLinha = ICONE_POR_TIPO[tipo] || 'chat_bubble';
    const ehResolvido = tipo === 'resolvidos';
    const dataReferencia = ehResolvido ? (dados.resolvidoEm || dados.registradoEm) : dados.registradoEm;
    const dataTexto = formatarDataHoraCurta(dataReferencia);
    const numeroCelula = dados.numero
        ? html`<span class="registros-numero" data-col="numero">${dados.numero}</span>`
        : html`<span class="registros-numero registros-numero--vazio" data-col="numero" aria-label="${t('controle.sem_numero')}">—</span>`;

    const colunaMedidas = ehResolvido
        ? html`<span data-col="medidas" data-label="${t('shell.medidas_tomadas')}">${dados.medidas || '—'}</span>`
        : '';

    return html`
        <div class="${ehResolvido ? 'registros-row registros-row-resolvidos' : 'registros-row'}" data-id="${dados.id}" data-equipamento-id="${dados.equipamentoId}"
            data-tipo="${tipo}" data-status="${dados.status}" data-problema="${dados.problema}" data-categoria="${dados.categoria}"
            data-modelo="${dados.modelo}" data-numero="${dados.numero}" data-descricao="${dados.descricao}"
            data-registrado-em="${dataTexto}"${ehResolvido ? attr('data-medidas', dados.medidas || '') : ''}>
        <span class="registros-row-icon">
            <span class="icon-badge icon-badge--md icon-badge--primary">
                <span class="material-symbols-outlined">${iconeLinha}</span>
            </span>
        </span>
        <span data-col="categoria">${dados.categoria}</span>
        <span data-col="modelo">${dados.modelo}</span>
        ${raw(numeroCelula)}
        <span class="controle-problema-badge"><span class="material-symbols-outlined">${problemaInfo.icon}</span>${t(problemaInfo.label)}</span>
        <span data-col="descricao">${dados.descricao}</span>
        <span class="registros-data" data-col="registrado-em"><time class="registros-data-valor" datetime="${dataReferencia}">${formatarDataHoraCurta(dataReferencia)}</time>${raw(renderAutoriaResumo(dados, ehResolvido))}</span>
        ${raw(colunaMedidas)}
        ${raw(renderControleMenuAcoes(tipo))}
        </div>
    `;
}

export function renderControleEmptyState(): string {
    return renderEmptyState({
        containerClass: 'controle-empty-state',
        imageSrc: caminhoIlustracao('semOcorrencias'),
        imageClass: 'estado-ilustracao estado-ilustracao--sm',
        titulo: t('controle.nenhum_registro_encontrado')
    });
}

export interface DetalhesExclusaoDados {
    categoria: string;
    modelo: string;
    numero: string;
    descricao: string;
}

export function renderDetalhesExclusao(dados: DetalhesExclusaoDados): string {
    return html`
        <div class="modal-summary-panel">
            <div class="modal-summary-person">
                <span class="modal-summary-avatar"><span class="material-symbols-outlined">devices</span></span>
                <div>
                    <div class="modal-summary-title">${dados.categoria} — ${dados.modelo}</div>
                    <div class="modal-summary-sub">Nº ${dados.numero}</div>
                </div>
            </div>
            <p class="controle-resolver-descricao">${dados.descricao}</p>
        </div>
    `;
}
