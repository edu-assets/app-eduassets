import { html } from '../../core/utils/html.js';
import { getEquipamentos, subscribe as subscribeEquipamentos } from '../../core/state/equipamentoStore.js';
import { confirmarAcao, criarDataAutoPicker, showToast } from '../../core/ui/index.js';
import { marcarConcluido } from '../../core/ui/motion.js';
import { criarSelecaoLote } from '../../shared/components/selecaoLote.js';
import { bloquearSeConvidado } from '../../core/auth/guestGate.js';
import { renderLista, popularSelectDetalheEquipamento, atualizarTemposAgendamentos } from './render.js';
import type { AbaDevolucao } from './render.js';
import { attachDevolucaoEvents } from './events.js';
import { ligarAlturaDetalhe } from './alturaDetalhe.js';
import { getLoansAbertos, getAgendamentos, returnLoans, subscribe } from '../../core/state/loanStore.js';
import { agora } from '../../core/time/serverClock.js';
import { attachTablistKeyboard, sincronizarAbasAria } from '../../shared/dom/tabs.js';
import { t } from '../../core/state/i18nStore.js';
import { aoTrocarSessao } from '../../core/state/sessionChange.js';
import { subscribe as subscribeI18n } from '../../core/state/i18nStore.js';
import { subscribeLoadStatus } from '../../core/state/loadStatus.js';
import { ligarTentarNovamente } from '../../shared/components/loadState.js';
import { atualizarRotulosOrdem, criarFiltroDevolucoes, filtrarOrdenarDevolucoes, filtrarOrdenarAgendamentos, montarFerramentasDevolucoes } from './filtro.js';
import type { LoanItemUI } from '../../types/index.js';

/** Reavalia badges e botões dos agendamentos conforme o relógio avança. */
export const INTERVALO_ATUALIZACAO_AGENDAMENTOS_MS = 30_000;

export async function initDevolucao(): Promise<void> {
    const lista = document.getElementById('lista-devolucoes-items');
    if (!lista) return;

    const devolucaoDataInput = document.getElementById('modal-devolucao-data') as HTMLInputElement;
    const detalheEquipamentoSelect = document.getElementById('detalhe-equipamento') as HTMLSelectElement;

    const els = {
        lista: lista as HTMLElement,
        devolucaoDataInput,
        confirmarDevolucaoResumo: document.getElementById('modal-confirmar-devolucao-resumo'),
        btnCancelarDevolucao: document.getElementById('modal-confirmar-devolucao-cancelar'),
        btnConfirmarDevolucao: document.getElementById('btn-confirmar-devolucao') as HTMLButtonElement,
        detalheEmpty: document.getElementById('devolucao-detalhe-empty') as HTMLElement,
        detalheConteudo: document.getElementById('devolucao-detalhe-conteudo') as HTMLElement,
        detalhePapelIcon: document.getElementById('detalhe-papel-icon'),
        detalheResp: document.getElementById('detalhe-emprestimo-resp') as HTMLElement,
        detalheAluno: document.getElementById('detalhe-emprestimo-aluno') as HTMLElement,
        detalheData: document.getElementById('detalhe-emprestimo-data') as HTMLElement,
        detalheObs: document.getElementById('detalhe-emprestimo-obs') as HTMLElement,
        detalheLista: document.getElementById('detalhe-emprestimo-lista') as HTMLElement,
        detalheItensContagem: document.getElementById('detalhe-itens-contagem') as HTMLElement,
        detalheParcial: document.getElementById('detalhe-parcial-aviso'),
        detalheEditWrap: document.getElementById('detalhe-emprestimo-edit') as HTMLElement,
        detalheEquipamentoSelect,
        detalheQuantidadeInput: document.getElementById('detalhe-quantidade') as HTMLInputElement,
        btnDetalheAdicionarItem: document.getElementById('btn-detalhe-adicionar-item') as HTMLButtonElement,
        btnDetalheEditar: document.getElementById('btn-detalhe-editar') as HTMLElement,
        btnDetalheSalvar: document.getElementById('btn-detalhe-salvar') as HTMLButtonElement,
        btnDetalheFechar: document.getElementById('btn-detalhe-fechar') as HTMLElement,
        btnDetalheCancelar: document.getElementById('btn-detalhe-cancelar') as HTMLElement,
        btnConfirmarDevolucaoPainel: document.getElementById('btn-confirmar-devolucao-painel') as HTMLElement,
        btnDetalheConfirmarRetirada: document.getElementById('btn-detalhe-confirmar-retirada') as HTMLButtonElement | null,
        btnDetalheExcluirAgendamento: document.getElementById('btn-detalhe-excluir-agendamento') as HTMLElement | null,
        btnDetalheExcluirEmprestimo: document.getElementById('btn-detalhe-excluir-emprestimo') as HTMLElement | null,
        btnDetalheRegistrarProblema: document.getElementById('btn-detalhe-registrar-problema') as HTMLElement | null,
        btnDetalheEstender: document.getElementById('btn-detalhe-estender') as HTMLElement | null,
        detalheTitulo: document.getElementById('devolucao-detalhe-titulo'),
        detalheAgendamentoHint: document.getElementById('detalhe-agendamento-hint'),
        painel: document.querySelector('.devolucao-detalhe-painel') as HTMLElement | null,
        backdrop: document.getElementById('devolucao-detalhe-backdrop'),
        devolucaoPicker: await criarDataAutoPicker(devolucaoDataInput)
    };

    popularSelectDetalheEquipamento(els.detalheEquipamentoSelect, getEquipamentos());

    const estado: {
        idPendente: string | number | null;
        idDetalheAberto: number | null;
        itensEditando: LoanItemUI[];
        itensOriginais: LoanItemUI[];
        modoEdicaoAtivo: boolean;
    } = {
        idPendente: null,
        idDetalheAberto: null,
        itensEditando: [],
        itensOriginais: [],
        modoEdicaoAtivo: false
    };

    attachDevolucaoEvents(els, estado);
    if (els.painel) ligarAlturaDetalhe(els.painel);

    const filtro = criarFiltroDevolucoes();
    // A aba não é lembrada entre sessões: cada abertura do app começa em "Em andamento".
    let abaAtual: AbaDevolucao = 'andamento';
    let timer: number | null = null;

    const abas = Array.from(document.querySelectorAll<HTMLElement>('#devolucao-abas [role="tab"]'));
    const pararTimer = (): void => {
        if (timer !== null) { window.clearInterval(timer); timer = null; }
    };
    const tick = (): void => {
        if (abaAtual !== 'agendamentos') return;
        atualizarTemposAgendamentos(els, getAgendamentos(), estado.idDetalheAberto, agora());
    };
    /** O timer só existe enquanto há agendamentos na tela (aba aberta e lista não vazia). */
    const sincronizarTimer = (): void => {
        const precisa = abaAtual === 'agendamentos' && getAgendamentos().length > 0;
        if (precisa && timer === null) timer = window.setInterval(tick, INTERVALO_ATUALIZACAO_AGENDAMENTOS_MS);
        else if (!precisa) pararTimer();
    };
    const atualizarAbas = (): void => {
        const abertos = getLoansAbertos().length;
        const agendados = getAgendamentos().length;
        abas.forEach((aba) => {
            const ativa = aba.dataset.tab === abaAtual;
            aba.classList.toggle('active', ativa);
            // F20: one tab spec on every screen, icon + name (+ count).
            const agenda = aba.dataset.tab === 'agendamentos';
            const rotulo = agenda
                ? t('devolucao.aba_agendamentos_n').replace('{n}', String(agendados))
                : t('devolucao.aba_em_andamento_n').replace('{n}', String(abertos));
            aba.innerHTML = html`<span class="material-symbols-outlined" aria-hidden="true">${agenda ? 'event' : 'assignment_return'}</span>${rotulo}`;
        });
        sincronizarAbasAria(abas);
        // F11: the subtitle follows the tab (the i18n key goes with it, so a language switch keeps it right).
        const subtitulo = document.querySelector<HTMLElement>('#panel-devolucao .panel-subtitle');
        if (subtitulo) {
            const chave = abaAtual === 'agendamentos' ? 'devolucao.subtitulo_agendamentos' : 'shell.emprestimos_em_aberto_aguardando_devoluc';
            if (subtitulo.dataset.i18nKey !== chave) {
                subtitulo.dataset.i18nKey = chave;
                subtitulo.textContent = t(chave);
            }
        }
        els.lista.setAttribute('role', 'tabpanel');
        els.lista.setAttribute('aria-labelledby', abas.find((aba) => aba.classList.contains('active'))?.id ?? '');
    };

    const renderAtual = (): void => {
        const agendamentos = abaAtual === 'agendamentos';
        const base = agendamentos ? getAgendamentos() : getLoansAbertos();
        const filtrados = agendamentos ? filtrarOrdenarAgendamentos(base, filtro) : filtrarOrdenarDevolucoes(base, filtro);
        renderLista(els, estado, filtrados, { termo: filtro.termo, totalBase: base.length, aba: abaAtual, referencia: agora() });
        lote.sincronizar();
        atualizarAbas();
        sincronizarTimer();
    };
    const ferramentas = montarFerramentasDevolucoes(els.lista, filtro, renderAtual);
    // F42: several returns at once (e.g. the whole class at the bell), each one in full.
    const lote = criarSelecaoLote({
        lista: els.lista,
        ancora: els.lista,
        rotuloAcao: 'lote.devolver',
        icone: 'assignment_return',
        aoExecutar: async (ids) => {
            if (bloquearSeConvidado()) return false;
            const loans = getLoansAbertos().filter((l) => ids.includes(String(l.id)));
            if (!loans.length) return true;
            const nomes = loans.map((l) => html`<li>${l.responsavel} · ${l.aluno}</li>`).join('');
            const ok = await confirmarAcao({
                titulo: t('lote.devolver_titulo').replace('{n}', String(loans.length)),
                mensagem: t('lote.devolver_mensagem'),
                detalhesHtml: `<ul class="lote-resumo">${nomes}</ul>`,
                rotuloConfirmar: 'lote.devolver',
                variante: 'info',
                icone: 'assignment_return'
            });
            if (!ok) return false;
            loans.forEach((l) => marcarConcluido(l.id));
            const { devolvidos, falhas } = await returnLoans(loans.map((l) => l.id));
            if (devolvidos.length) showToast(t('lote.devolvidos').replace('{n}', String(devolvidos.length)), 'success');
            if (falhas.length) showToast(t('lote.falhas').replace('{n}', String(falhas.length)), 'error');
            return true;
        }
    });

    const tablist = document.getElementById('devolucao-abas');
    abas.forEach((aba) => aba.addEventListener('click', () => {
        const nova: AbaDevolucao = aba.dataset.tab === 'agendamentos' ? 'agendamentos' : 'andamento';
        if (nova === abaAtual) return;
        abaAtual = nova;
        filtro.agendamentos = nova === 'agendamentos';
        atualizarRotulosOrdem(filtro);
        renderAtual();
    }));
    if (tablist) attachTablistKeyboard(tablist, '[role="tab"]');

    renderAtual();
    aoTrocarSessao(() => {
        filtro.termo = '';
        abaAtual = 'andamento';
        filtro.agendamentos = false;
        atualizarRotulosOrdem(filtro);
        pararTimer();
        const campo = document.getElementById('devolucao-busca') as HTMLInputElement | null;
        if (campo) campo.value = '';
        renderAtual();
    });
    subscribe(renderAtual);
    subscribeLoadStatus((chave) => { if (chave === 'emprestimos') renderAtual(); });
    ligarTentarNovamente(els.lista, 'emprestimos');
    subscribeEquipamentos((equipamentos) => popularSelectDetalheEquipamento(els.detalheEquipamentoSelect, equipamentos));
    subscribeI18n(() => { ferramentas.atualizarRotulos(); renderAtual(); });
}
