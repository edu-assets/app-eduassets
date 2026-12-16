import { animarLista } from '../../core/ui/motion.js';
import { openModal } from '../../core/ui/index.js';
import { getOcorrenciasPorTipo } from '../../core/state/ocorrenciasStore.js';
import { renderControleLinha, renderControleEmptyState, ICONE_POR_TIPO } from './templates.js';
import { listarCategoriasDisponiveis, filtrarOcorrencias, listarEquipamentosPorCategoria, categoriaDoEquipamento, numerosConhecidos } from './service.js';
import { fillSelect, renderPlaceholderOption } from '../../shared/dom/fillSelect.js';
import { renderOpcoesSelect } from '../../shared/components/selectOptions.js';
import { t } from '../../core/state/i18nStore.js';
import { sincronizarAbasAria } from '../../shared/dom/tabs.js';
import { limparErrosModal, limparErroCampo } from './validacao.js';
import { getLoadStatus } from '../../core/state/loadStatus.js';
import { aplicarEstadoCarga, renderSkeletonLinhas, semDadosProntos, CONTADOR_INDISPONIVEL } from '../../shared/components/loadState.js';

const TIPOS_VISIVEIS = ['observacao', 'manutencao', 'quebrado', 'resolvidos'];

const TITULOS_POR_TIPO: Record<string, string> = {
    observacao: 'controle.titulo_nova_observacao',
    manutencao: 'controle.titulo_nova_manutencao',
    quebrado: 'controle.titulo_registrar_quebra',
    resolvidos: 'controle.titulo_editar_resolvido'
};

const SUBTITULOS_POR_TIPO: Record<string, string> = {
    observacao: 'controle.subtitulo_observacao',
    manutencao: 'controle.subtitulo_manutencao',
    quebrado: 'controle.subtitulo_quebrado',
    resolvidos: 'controle.subtitulo_resolvidos'
};

const COR_ICONE_POR_TIPO: Record<string, string> = {
    observacao: 'info',
    manutencao: 'warning',
    quebrado: 'error',
    resolvidos: 'success'
};

export interface ControleEls {
    registrosContainer: HTMLElement;
    btnNovo: HTMLElement | null;
    menuNovo: HTMLElement | null;
    btnResolver: HTMLButtonElement | null;
    btnEditar: HTMLButtonElement | null;
    btnDeletar: HTMLButtonElement | null;
    paginacaoTexto: HTMLElement | null;
    modalTitle: HTMLElement | null;
    modalSubtitle: HTMLElement | null;
    modalHeaderIcon: HTMLElement | null;
    modalHeaderIconSymbol: HTMLElement | null;
    campoCategoria: HTMLSelectElement;
    campoModelo: HTMLSelectElement;
    campoNumero: HTMLInputElement;
    campoProblema: HTMLSelectElement;
    campoDescricao: HTMLTextAreaElement;
    linhaMedidas: HTMLElement | null;
    campoMedidas: HTMLTextAreaElement | null;
    btnModalCancelar: HTMLElement | null;
    btnModalSalvar: HTMLButtonElement | null;
    resolverCategoriaModelo: HTMLElement | null;
    resolverNumeroProblema: HTMLElement | null;
    resolverDescricao: HTMLElement | null;
    resolverMedidas: HTMLTextAreaElement | null;
    btnResolverCancelar: HTMLElement | null;
    btnResolverConfirmar: HTMLButtonElement | null;
    inputBusca: HTMLInputElement | null;
}

export interface ControleEstado {
    linhaSelecionada: HTMLElement | null;
    tipoAtual: string | null;
    idEditando: string | null;
    linhaEditando: HTMLElement | null;
    idResolvendo: string | null;
    termoBusca: string;
    /** Called after every render (F42: the bulk selection re-checks its rows). */
    aoRenderizar?: () => void;
}

export function renderControle(els: ControleEls, estado: ControleEstado): void {
    TIPOS_VISIVEIS.forEach((tipo) => {
        const tabContent = document.getElementById(`tab-${tipo}`);
        if (!tabContent) return;

        const header = tabContent.querySelector('.registros-header')?.outerHTML
            || tabContent.querySelector('.registros-header-resolvidos')?.outerHTML
            || '';

        if (aplicarEstadoCarga(tabContent, getLoadStatus('ocorrencias').status, renderSkeletonLinhas(4), header)) return;

        const registros = getOcorrenciasPorTipo(tipo);
        // NOVO: Aplica o filtro antes de renderizar
        const registrosFiltrados = filtrarOcorrencias(registros, estado.termoBusca);

        const rows = registrosFiltrados.length
            ? registrosFiltrados.map((registro) => renderControleLinha(tipo, registro)).join('')
            : renderControleEmptyState();

        // A new record arrives tinted, a resolved one slides out: the rows around them glide into place.
        animarLista(tabContent, '.registros-row', () => {
            tabContent.innerHTML = header + rows;
        });
    });

    TIPOS_VISIVEIS.slice(0, 3).forEach(atualizarContagem);
    atualizarPaginacaoTexto(els, document.querySelector<HTMLElement>('#panel-controle .controle-tab-content.active'));

    if (estado.linhaSelecionada) {
        const selecionadaAtual = buscarLinhaPorId(estado.linhaSelecionada.dataset.id ?? '');
        if (selecionadaAtual) {
            selecionarLinha(els, estado, selecionadaAtual);
        } else {
            limparSelecao(els, estado);
        }
    }
    estado.aoRenderizar?.();
}

export function buscarLinhaPorId(id: string): HTMLElement | null {
    return document.querySelector<HTMLElement>(`.registros-row[data-id="${CSS.escape(String(id))}"]`);
}

export function atualizarContagem(tipo: string): void {
    const contadorEl = document.getElementById(`contagem-${tipo}`);
    const tabContent = document.getElementById(`tab-${tipo}`);
    if (contadorEl && tabContent) {
        contadorEl.textContent = semDadosProntos(getLoadStatus('ocorrencias').status)
            ? CONTADOR_INDISPONIVEL
            : String(tabContent.querySelectorAll('.registros-row').length);
    }
}

export function atualizarPaginacaoTexto(els: ControleEls, tabContent: HTMLElement | null): void {
    if (!tabContent || !els.paginacaoTexto) return;
    const total = tabContent.querySelectorAll('.registros-row').length;
    // With no rows the empty state already says so; the count line stays blank instead of repeating it.
    els.paginacaoTexto.textContent = total > 0
        ? t('controle.mostrando_registros').replace(/\{total\}/g, String(total))
        : '';
}

export function ativarAba(els: ControleEls, estado: ControleEstado, tab: string): void {
    document.querySelectorAll('#panel-controle .controle-tab-link').forEach((t) => t.classList.remove('active'));
    document.querySelectorAll('#panel-controle .controle-tab-content').forEach((c) => c.classList.remove('active'));

    const tabLink = document.querySelector(`#panel-controle .controle-tab-link[data-controle-tab="${tab}"]`);
    const targetTab = document.getElementById(`tab-${tab}`);

    if (tabLink) tabLink.classList.add('active');
    if (targetTab) targetTab.classList.add('active');
    sincronizarAbasAria(document.querySelectorAll('#panel-controle .controle-tab-link'));

    limparSelecao(els, estado);
    fecharTodosMenus();
    atualizarPaginacaoTexto(els, targetTab);
}

export function fecharTodosMenus(exceto: Element | null = null): void {
    document.querySelectorAll('.registros-row-menu.active').forEach((menu) => {
        if (menu === exceto) return;
        menu.classList.remove('active');
        menu.previousElementSibling?.setAttribute('aria-expanded', 'false');
    });
}

export function selecionarLinha(els: ControleEls, estado: ControleEstado, row: HTMLElement): void {
    if (estado.linhaSelecionada) estado.linhaSelecionada.classList.remove('selected');
    estado.linhaSelecionada = row;
    row.classList.add('selected');
    atualizarToolbar(els, estado);
}

export function limparSelecao(els: ControleEls, estado: ControleEstado): void {
    if (estado.linhaSelecionada) estado.linhaSelecionada.classList.remove('selected');
    estado.linhaSelecionada = null;
    atualizarToolbar(els, estado);
}

export function atualizarToolbar(els: ControleEls, estado: ControleEstado): void {
    const temSelecao = estado.linhaSelecionada !== null;
    const tipoSelecionado = estado.linhaSelecionada?.closest<HTMLElement>('.controle-tab-content')?.dataset.tipo;
    const podeResolver = temSelecao && (tipoSelecionado === 'manutencao' || tipoSelecionado === 'quebrado');

    if (els.btnEditar) els.btnEditar.disabled = !temSelecao || tipoSelecionado === 'resolvidos';
    if (els.btnDeletar) els.btnDeletar.disabled = !temSelecao;
    if (els.btnResolver) els.btnResolver.disabled = !podeResolver;
}

export function popularSelectCategorias(els: ControleEls): void {
    const categorias = listarCategoriasDisponiveis();
    const opcoes = categorias.map((c) => ({ id: c, label: c }));
    fillSelect(els.campoCategoria, renderPlaceholderOption(t('shell.selecionar_categoria')), renderOpcoesSelect(opcoes));
}

export function popularSelectModelos(els: ControleEls, categoriaNome: string | null): void {
    const equipamentos = listarEquipamentosPorCategoria(categoriaNome);
    const opcoes = equipamentos.map((eq) => ({ id: eq.id, label: eq.modelo }));
    fillSelect(els.campoModelo, renderPlaceholderOption(t('shell.selecionar_modelo')), renderOpcoesSelect(opcoes));
}

/** O modelo escolhido define a categoria e as sugestões de número. */
export function aoEscolherModelo(els: ControleEls): void {
    const id = els.campoModelo.value;
    const categoria = id ? categoriaDoEquipamento(id) : '';
    if (categoria && els.campoCategoria.value !== categoria) {
        els.campoCategoria.value = categoria;
        popularSelectModelos(els, categoria);
        els.campoModelo.value = id;
    }
    const lista = document.getElementById('controle-numeros-sugeridos');
    if (lista) {
        lista.replaceChildren(...(id ? numerosConhecidos(id) : []).map((numero) => {
            const opcao = document.createElement('option');
            opcao.value = numero;
            return opcao;
        }));
    }
}

function limparCamposModal(els: ControleEls): void {
    [els.campoNumero, els.campoDescricao, els.campoMedidas].forEach((campo) => {
        if (campo) campo.value = '';
    });
    if (els.campoProblema) els.campoProblema.value = '';
    // fillSelect preserva a seleção anterior; um novo registro começa sem categoria/modelo.
    els.campoCategoria.value = '';
    els.campoModelo.value = '';
}

/** Limpa os avisos dos campos de medidas (erro de regra de negócio, fora da lista de obrigatórios do modal). */
function limparErrosMedidas(els: ControleEls): void {
    [els.campoMedidas, els.resolverMedidas].forEach((campo) => { if (campo) limparErroCampo(campo); });
}

function alternarCampoMedidas(els: ControleEls, mostrar: boolean): void {
    if (els.linhaMedidas) els.linhaMedidas.style.display = mostrar ? 'block' : 'none';
}

function atualizarHeaderModal(els: ControleEls, tipo: string): void {
    if (els.modalTitle) els.modalTitle.textContent = t(TITULOS_POR_TIPO[tipo] ?? 'shell.novo_registro');
    if (els.modalSubtitle) els.modalSubtitle.textContent = t(SUBTITULOS_POR_TIPO[tipo] ?? '');

    if (els.modalHeaderIcon) {
        const cor = COR_ICONE_POR_TIPO[tipo] || 'info';
        els.modalHeaderIcon.className = `modal-header-icon modal-header-icon-${cor}`;
    }
    if (els.modalHeaderIconSymbol) {
        els.modalHeaderIconSymbol.textContent = ICONE_POR_TIPO[tipo] || 'chat_bubble';
    }
}

export function abrirNovoRegistro(els: ControleEls, estado: ControleEstado, tipo: string, equipamentoId: string | null = null): void {
    estado.tipoAtual = tipo;
    estado.idEditando = null;
    estado.linhaEditando = null;

    atualizarHeaderModal(els, tipo);

    popularSelectCategorias(els);
    popularSelectModelos(els, null);
    limparCamposModal(els);
    limparErrosModal(els);
    limparErrosMedidas(els);
    alternarCampoMedidas(els, false);
    if (equipamentoId) els.campoModelo.value = equipamentoId;
    aoEscolherModelo(els);

    openModal('modal-controle-novo');
    if (equipamentoId && els.campoModelo.value) els.campoNumero.focus();
}

export function abrirEdicaoRegistro(els: ControleEls, estado: ControleEstado, row: HTMLElement): void {
    const tabContent = row.closest<HTMLElement>('.controle-tab-content');
    const tipo = tabContent ? tabContent.dataset.tipo : null;
    if (!tipo || tipo === 'resolvidos') return;

    estado.tipoAtual = tipo;
    estado.idEditando = row.dataset.id ?? null;
    estado.linhaEditando = row;

    atualizarHeaderModal(els, tipo);
    if (els.modalTitle) {
        els.modalTitle.textContent = tipo === 'resolvidos'
            ? t('controle.titulo_editar_resolvido')
            : t('controle.editar_registro');
    }

    popularSelectCategorias(els);
    els.campoCategoria.value = row.dataset.categoria || '';
    popularSelectModelos(els, row.dataset.categoria ?? null);
    els.campoModelo.value = row.dataset.equipamentoId || '';
    els.campoNumero.value = row.dataset.numero || '';
    els.campoProblema.value = row.dataset.problema || '';
    els.campoDescricao.value = row.dataset.descricao || '';
    limparErrosModal(els);
    limparErrosMedidas(els);

    const ehResolvido = tipo === 'resolvidos';
    alternarCampoMedidas(els, ehResolvido);
    if (els.campoMedidas) els.campoMedidas.value = ehResolvido ? (row.dataset.medidas || '') : '';

    openModal('modal-controle-novo');
}

export function abrirResolverRegistro(els: ControleEls, estado: ControleEstado, row: HTMLElement): void {
    const tabContent = row.closest<HTMLElement>('.controle-tab-content');
    const tipo = tabContent ? tabContent.dataset.tipo : null;
    if (tipo !== 'manutencao' && tipo !== 'quebrado') return;

    estado.idResolvendo = row.dataset.id ?? null;

    if (els.resolverCategoriaModelo) {
        els.resolverCategoriaModelo.textContent = `${row.dataset.categoria} — ${row.dataset.modelo}`;
    }
    if (els.resolverNumeroProblema) {
        els.resolverNumeroProblema.textContent = `Nº ${row.dataset.numero}`;
    }
    if (els.resolverDescricao) {
        els.resolverDescricao.textContent = row.dataset.descricao || '';
    }
    if (els.resolverMedidas) {
        els.resolverMedidas.value = '';
    }
    limparErrosMedidas(els);

    openModal('modal-controle-resolver');
}
