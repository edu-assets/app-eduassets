import { resolveOcorrencias, subscribe as subscribeOcorrencias } from '../../core/state/ocorrenciasStore.js';
import { t } from '../../core/state/i18nStore.js';
import { confirmarAcao, showToast } from '../../core/ui/index.js';
import { criarSelecaoLote } from '../../shared/components/selecaoLote.js';
import { bloquearSeConvidado } from '../../core/auth/guestGate.js';
import { limparErroCampo, sinalizarErroCampo } from '../../shared/forms/fieldErrors.js';
import { html } from '../../core/utils/html.js';
import { subscribe as subscribeI18n } from '../../core/state/i18nStore.js';
import { attachControleEvents } from './events.js';
import { subscribeLoadStatus } from '../../core/state/loadStatus.js';
import { ligarTentarNovamente } from '../../shared/components/loadState.js';
import { renderControle } from './render.js';
import type { ControleEls, ControleEstado } from './render.js';

export function initControle(): void {
    const registrosContainer = document.querySelector<HTMLElement>('.controle-registros-container');
    if (!registrosContainer) return;

    const els: ControleEls = {
        registrosContainer,
        btnNovo: document.getElementById('btn-novo-registro'),
        menuNovo: document.getElementById('novo-registro-menu'),
        btnResolver: document.getElementById('btn-resolver-registro') as HTMLButtonElement | null,
        btnEditar: document.getElementById('btn-editar-registro') as HTMLButtonElement | null,
        btnDeletar: document.getElementById('btn-deletar-registro') as HTMLButtonElement | null,
        paginacaoTexto: document.getElementById('controle-paginacao-texto'),
        modalTitle: document.getElementById('controle-modal-title'),
        modalSubtitle: document.getElementById('controle-modal-subtitle'),
        modalHeaderIcon: document.getElementById('controle-modal-icon'),
        modalHeaderIconSymbol: document.getElementById('controle-modal-icon-symbol'),
        campoCategoria: document.getElementById('controle-modal-categoria') as HTMLSelectElement,
        campoModelo: document.getElementById('controle-modal-modelo') as HTMLSelectElement,
        campoNumero: document.getElementById('controle-modal-numero') as HTMLInputElement,
        campoProblema: document.getElementById('controle-modal-problema') as HTMLSelectElement,
        campoDescricao: document.getElementById('controle-modal-descricao') as HTMLTextAreaElement,
        linhaMedidas: document.getElementById('controle-modal-medidas-row'),
        campoMedidas: document.getElementById('controle-modal-medidas') as HTMLTextAreaElement | null,
        btnModalCancelar: document.getElementById('controle-modal-cancelar'),
        btnModalSalvar: document.getElementById('controle-modal-salvar') as HTMLButtonElement | null,
        resolverCategoriaModelo: document.getElementById('controle-resolver-categoria-modelo'),
        resolverNumeroProblema: document.getElementById('controle-resolver-numero-problema'),
        resolverDescricao: document.getElementById('controle-resolver-descricao'),
        resolverMedidas: document.getElementById('controle-resolver-medidas') as HTMLTextAreaElement | null,
        btnResolverCancelar: document.getElementById('controle-resolver-cancelar'),
        btnResolverConfirmar: document.getElementById('controle-resolver-confirmar') as HTMLButtonElement | null,
        inputBusca: document.getElementById('controle-busca') as HTMLInputElement | null
    };

    const estado: ControleEstado = {
        linhaSelecionada: null,
        tipoAtual: null,
        idEditando: null,
        linhaEditando: null,
        idResolvendo: null,
        termoBusca: ''
    };

    attachControleEvents(els, estado);

    // F42: resolve several maintenance/broken records at once, with the same measures.
    const primeiraAba = document.getElementById('tab-observacao');
    if (primeiraAba) {
        const lote = criarSelecaoLote({
            lista: registrosContainer,
            ancora: primeiraAba,
            rotuloAcao: 'lote.resolver',
            icone: 'task_alt',
            aoExecutar: async (ids) => {
                if (bloquearSeConvidado()) return false;
                const resultado = await confirmarAcao<{ medidas: string }>({
                    titulo: t('lote.resolver_titulo').replace('{n}', String(ids.length)),
                    mensagem: t('lote.resolver_mensagem'),
                    rotuloConfirmar: 'lote.resolver',
                    variante: 'info',
                    icone: 'task_alt',
                    conteudo: {
                        html: html`
                            <div class="form-group">
                                <label for="lote-medidas">${t('shell.medidas_tomadas')}</label>
                                <textarea id="lote-medidas" rows="4" maxlength="2000"></textarea>
                            </div>`,
                        validar: (container) => {
                            const campo = container.querySelector<HTMLTextAreaElement>('#lote-medidas');
                            if (!campo) return false;
                            limparErroCampo(campo);
                            if (campo.value.trim()) return true;
                            sinalizarErroCampo(campo, t('feedback.descreva_medidas_confirmar'));
                            return false;
                        },
                        coletar: (container) => ({ medidas: container.querySelector<HTMLTextAreaElement>('#lote-medidas')?.value.trim() ?? '' })
                    }
                });
                if (!resultado) return false;
                const { resolvidas, falhas } = await resolveOcorrencias(ids.map(Number), resultado.medidas);
                if (resolvidas.length) showToast(t('lote.resolvidas').replace('{n}', String(resolvidas.length)), 'success');
                if (falhas.length) showToast(t('lote.falhas_resolver').replace('{n}', String(falhas.length)), 'error');
                return true;
            }
        });
        estado.aoRenderizar = lote.sincronizar;
    }

    renderControle(els, estado);
    subscribeOcorrencias(() => renderControle(els, estado));
    // Datas das linhas seguem o idioma: refaz ao trocá-lo.
    subscribeI18n(() => renderControle(els, estado));
    subscribeLoadStatus((chave) => { if (chave === 'ocorrencias') renderControle(els, estado); });
    ligarTentarNovamente(registrosContainer, 'ocorrencias');
}