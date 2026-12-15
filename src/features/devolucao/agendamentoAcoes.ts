import { marcarConcluido } from '../../core/ui/motion.js';
import { confirmarAcao, showToast } from '../../core/ui/index.js';
import { confirmarRetirada, excluirAgendamento, excluirEmprestimo, resolverExpirado } from '../../core/state/loanStore.js';
import type { ResolucaoExpirado } from '../../core/api/emprestimos.js';
import { criarDataHoraPicker, type FlatpickrInstance } from '../../core/ui/datepicker.js';
import { agora } from '../../core/time/serverClock.js';
import { limparErroCampo, sinalizarErroCampo } from '../../shared/forms/fieldErrors.js';
import { atualizarAgora } from '../../core/state/liveSync.js';
import { t, traduzirErro, formatarDataHoraCurta } from '../../core/state/i18nStore.js';
import { ApiError } from '../../core/api/apiClient.js';
import { bloquearSeConvidado } from '../../core/auth/guestGate.js';
import { isAdmin } from '../../core/auth/permissions.js';
import { html, raw } from '../../core/utils/html.js';
import { ANTECEDENCIA_CONFIRMACAO_MS, estadoAgendamento, formatarJanela } from './agendamento.js';
import type { EmprestimoPendenteDevolucao, LoanUI } from '../../types/index.js';

const ERRO_UNIDADES_NAO_DEVOLVIDAS = 'backend.emprestimos.unidades_nao_devolvidas';

function linhaResumo(icone: string, texto: string): string {
    return html`
        <span class="modal-summary-row">
            <span class="icon-badge icon-badge--sm icon-badge--neutral">
                <span class="material-symbols-outlined" aria-hidden="true">${icone}</span>
            </span>
            <span>${texto}</span>
        </span>`;
}

/** Resumo do agendamento (solicitante, janela e itens) para os modais de confirmação. */
export function resumoAgendamentoHtml(loan: LoanUI): string {
    const estado = estadoAgendamento(loan);
    const itens = loan.itens.map((item) => html`
        <span class="modal-summary-item">
            <span class="material-symbols-outlined" aria-hidden="true">inventory_2</span>
            <span class="modal-summary-item-text">${item.quantidade}x ${item.nome}</span>
        </span>`).join('');
    return html`
        <div class="modal-summary-panel">
            ${raw(linhaResumo('person', `${loan.aluno} · ${loan.responsavel}`))}
            ${raw(linhaResumo('event', formatarJanela(estado.inicio, estado.fim)))}
            <div class="modal-summary-items">
                <span class="modal-summary-label">${t('agendamento.itens')}</span>
                <div class="modal-summary-items-list">${raw(itens)}</div>
            </div>
        </div>`;
}

function ehErroUnidadesNaoDevolvidas(erro: unknown): erro is ApiError {
    return erro instanceof ApiError && erro.status === 409 && erro.payload?.erro === ERRO_UNIDADES_NAO_DEVOLVIDAS;
}

function pendentesHtml(pendentes: EmprestimoPendenteDevolucao[]): string {
    const linhas = pendentes.map((p) => linhaResumo(
        'assignment_late',
        t('devolucao.pendente_item')
            .replace('{solicitante}', p.solicitanteNome)
            .replace('{data}', formatarDataHoraCurta(p.dataPrevistaDevolucao) || '—')
    )).join('');
    return html`<div class="modal-summary-panel">${raw(linhas)}</div>`;
}

/** Empréstimos que ainda seguram as unidades deste agendamento (409): lista quem precisa devolver. */
export async function mostrarPendentesDevolucao(pendentes: EmprestimoPendenteDevolucao[]): Promise<void> {
    await confirmarAcao({
        titulo: t(ERRO_UNIDADES_NAO_DEVOLVIDAS),
        mensagem: t('devolucao.pendentes_titulo'),
        detalhesHtml: pendentes.length ? pendentesHtml(pendentes) : undefined,
        rotuloConfirmar: 'controle.entendi',
        variante: 'error',
        icone: 'assignment_late'
    });
}

/** Confirma a retirada de um agendamento (modal informativo; trata o 409 de unidades ainda não devolvidas). */
export async function confirmarRetiradaAgendamento(loan: LoanUI): Promise<boolean> {
    if (bloquearSeConvidado()) return false;
    if (!estadoAgendamento(loan).podeConfirmar) return false;

    const confirmado = await confirmarAcao({
        titulo: t('devolucao.confirmar_retirada_titulo'),
        mensagem: t('devolucao.confirmar_retirada_mensagem'),
        detalhesHtml: resumoAgendamentoHtml(loan),
        rotuloConfirmar: 'devolucao.confirmar_retirada',
        variante: 'info',
        icone: 'how_to_reg'
    });
    if (!confirmado) return false;

    // The picked-up schedule leaves the Agendamentos list in green.
    marcarConcluido(loan.id);
    try {
        await confirmarRetirada(loan.id);
        showToast(t('feedback.retirada_confirmada'), 'success');
        return true;
    } catch (erro) {
        if (ehErroUnidadesNaoDevolvidas(erro)) {
            const pendentes = erro.payload?.emprestimosPendentes;
            await mostrarPendentesDevolucao(Array.isArray(pendentes) ? pendentes as EmprestimoPendenteDevolucao[] : []);
        } else {
            showToast(traduzirErro(erro, 'feedback.erro_confirmar_retirada'), 'error');
        }
        // Outra pessoa pode ter confirmado/excluído antes: atualiza a lista em vez de esperar o próximo ciclo.
        void atualizarAgora();
        return false;
    }
}

/** Exclui um agendamento (ex.: quem não compareceu), depois de confirmar. */
export async function excluirAgendamentoComConfirmacao(loan: LoanUI): Promise<boolean> {
    if (bloquearSeConvidado()) return false;

    const confirmado = await confirmarAcao({
        titulo: t('devolucao.excluir_agendamento_titulo'),
        mensagem: t('devolucao.excluir_agendamento_mensagem'),
        detalhesHtml: resumoAgendamentoHtml(loan),
        rotuloConfirmar: 'devolucao.excluir_agendamento',
        variante: 'error',
        icone: 'event_busy'
    });
    if (!confirmado) return false;

    try {
        await excluirAgendamento(loan.id);
        showToast(t('feedback.agendamento_excluido'), 'success');
        return true;
    } catch (erro) {
        showToast(traduzirErro(erro, 'feedback.erro_excluir_agendamento'), 'error');
        void atualizarAgora();
        return false;
    }
}

/** Exclui um empréstimo em andamento registrado por engano (as unidades voltam ao estoque), depois de confirmar. */
export async function excluirEmprestimoComConfirmacao(loan: LoanUI): Promise<boolean> {
    if (bloquearSeConvidado()) return false;

    const confirmado = await confirmarAcao({
        titulo: t('devolucao.excluir_emprestimo_titulo'),
        mensagem: t('devolucao.excluir_emprestimo_mensagem'),
        rotuloConfirmar: 'devolucao.excluir_emprestimo',
        variante: 'error',
        icone: 'delete'
    });
    if (!confirmado) return false;

    try {
        await excluirEmprestimo(loan.id);
        showToast(t('feedback.emprestimo_excluido'), 'success');
        return true;
    } catch (erro) {
        showToast(traduzirErro(erro, 'feedback.erro_excluir_emprestimo'), 'error');
        // Prazo vencido, já devolvido ou excluído por outra pessoa: atualiza a lista.
        void atualizarAgora();
        return false;
    }
}

const NOTA_MINIMA = 5;
const NOTA_MAXIMA = 500;

function opcaoResolucaoHtml(valor: ResolucaoExpirado, icone: string, titulo: string, descricao: string): string {
    return html`
        <button type="button" class="exportar-tipo-card" data-resolucao="${valor}" aria-pressed="false">
            <span class="exportar-tipo-icon"><span class="material-symbols-outlined" aria-hidden="true">${icone}</span></span>
            <span class="exportar-tipo-texto">
                <span class="exportar-tipo-titulo">${titulo}</span>
                <span class="exportar-tipo-desc">${descricao}</span>
            </span>
            <span class="material-symbols-outlined exportar-tipo-check" aria-hidden="true">check_circle</span>
        </button>`;
}

/**
 * Resolve um agendamento expirado (decisão de 14/12): a pessoa diz o que aconteceu. "Não retirado" encerra; "Retirado
 * sem confirmação" pede o horário real e vira empréstimo em andamento. A nota é obrigatória nas duas saídas.
 */
export async function resolverAgendamentoExpirado(loan: LoanUI): Promise<boolean> {
    if (bloquearSeConvidado()) return false;
    const estado = estadoAgendamento(loan);
    if (estado.situacao !== 'expirado') return false;
    if (!isAdmin()) {
        showToast(t('devolucao.resolver_so_admin'), 'warning');
        return false;
    }

    let picker: FlatpickrInstance | null = null;
    const conteudoHtml = html`
        <div class="modal-fields resolver-expirado">
            ${raw(resumoAgendamentoHtml(loan))}
            <div class="resolver-expirado-opcoes" role="group" aria-label="${t('devolucao.resolver_o_que_houve')}">
                ${raw(opcaoResolucaoHtml('NAO_RETIRADO', 'event_busy', t('devolucao.resolver_nao_retirado'), t('devolucao.resolver_nao_retirado_desc')))}
                ${raw(opcaoResolucaoHtml('RETIRADO', 'how_to_reg', t('devolucao.resolver_retirado'), t('devolucao.resolver_retirado_desc')))}
            </div>
            <p class="form-error resolver-expirado-erro-opcao" role="alert" hidden>${t('devolucao.resolver_escolha')}</p>
            <div class="form-group resolver-expirado-hora" hidden>
                <label for="resolver-retirada">${t('devolucao.resolver_hora_real')}</label>
                <input type="text" id="resolver-retirada" autocomplete="off">
            </div>
            <div class="form-group">
                <label for="resolver-nota">${t('devolucao.resolver_nota')}</label>
                <textarea id="resolver-nota" rows="3" maxlength="${NOTA_MAXIMA}" placeholder="${t('devolucao.resolver_nota_placeholder')}"></textarea>
            </div>
        </div>`;

    const escolhida = (container: HTMLElement): ResolucaoExpirado | null =>
        (container.querySelector<HTMLElement>('[data-resolucao][aria-pressed="true"]')?.dataset.resolucao as ResolucaoExpirado | undefined) ?? null;

    const resultado = await confirmarAcao<{ resolucao: ResolucaoExpirado; nota: string; dataRetirada?: string }>({
        titulo: t('devolucao.resolver_titulo'),
        mensagem: t('devolucao.resolver_mensagem'),
        rotuloConfirmar: 'devolucao.resolver',
        variante: 'warning',
        icone: 'pending_actions',
        conteudo: {
            html: conteudoHtml,
            aoAbrir: (container) => {
                const campoHora = container.querySelector<HTMLElement>('.resolver-expirado-hora');
                const input = container.querySelector<HTMLInputElement>('#resolver-retirada');
                container.querySelectorAll<HTMLButtonElement>('[data-resolucao]').forEach((botao) => {
                    botao.addEventListener('click', () => {
                        container.querySelectorAll<HTMLButtonElement>('[data-resolucao]').forEach((b) => {
                            const ativo = b === botao;
                            b.classList.toggle('active', ativo);
                            b.setAttribute('aria-pressed', String(ativo));
                        });
                        const erro = container.querySelector<HTMLElement>('.resolver-expirado-erro-opcao');
                        if (erro) erro.hidden = true;
                        if (campoHora) campoHora.hidden = botao.dataset.resolucao !== 'RETIRADO';
                    });
                });
                let ativo = true;
                void (async () => {
                    if (!input) return;
                    // Default: the scheduled start; allowed from 30 min before it up to now (the API checks the same).
                    const criado = await criarDataHoraPicker(input, {
                        defaultDate: estado.inicio,
                        minDate: () => new Date(estado.inicio.getTime() - ANTECEDENCIA_CONFIRMACAO_MS),
                        maxDate: () => agora(),
                        aoMudar: () => limparErroCampo(input)
                    });
                    if (!ativo) { criado.destroy(); return; }
                    picker = criado;
                })();
                return () => {
                    ativo = false;
                    picker?.destroy();
                    picker = null;
                };
            },
            validar: (container) => {
                let ok = true;
                const resolucao = escolhida(container);
                const erroOpcao = container.querySelector<HTMLElement>('.resolver-expirado-erro-opcao');
                if (erroOpcao) erroOpcao.hidden = Boolean(resolucao);
                if (!resolucao) ok = false;
                const input = container.querySelector<HTMLInputElement>('#resolver-retirada');
                if (resolucao === 'RETIRADO' && input) {
                    limparErroCampo(input);
                    if (!picker?.selectedDates[0]) {
                        sinalizarErroCampo(input, t('devolucao.resolver_erro_hora'));
                        ok = false;
                    }
                }
                const nota = container.querySelector<HTMLTextAreaElement>('#resolver-nota');
                if (nota) {
                    limparErroCampo(nota);
                    if (nota.value.trim().length < NOTA_MINIMA) {
                        sinalizarErroCampo(nota, t('devolucao.resolver_erro_nota'));
                        ok = false;
                    }
                }
                return ok;
            },
            coletar: (container) => {
                const resolucao = escolhida(container) as ResolucaoExpirado;
                const nota = container.querySelector<HTMLTextAreaElement>('#resolver-nota')?.value.trim() ?? '';
                const hora = picker?.selectedDates[0];
                return resolucao === 'RETIRADO' && hora
                    ? { resolucao, nota, dataRetirada: hora.toISOString() }
                    : { resolucao, nota };
            }
        }
    });
    if (!resultado) return false;

    marcarConcluido(loan.id);
    try {
        await resolverExpirado(loan.id, resultado);
        showToast(t(resultado.resolucao === 'RETIRADO' ? 'feedback.expirado_retirado' : 'feedback.expirado_nao_retirado'), 'success');
        return true;
    } catch (erro) {
        if (ehErroUnidadesNaoDevolvidas(erro)) {
            const pendentes = erro.payload?.emprestimosPendentes;
            await mostrarPendentesDevolucao(Array.isArray(pendentes) ? pendentes as EmprestimoPendenteDevolucao[] : []);
        } else {
            showToast(traduzirErro(erro, 'feedback.erro_resolver_expirado'), 'error');
        }
        void atualizarAgora();
        return false;
    }
}
