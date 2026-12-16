import { obterGradeHoraria } from '../../core/api/apiClient.js';
import { criarDataHoraPicker, fimDoDia } from '../../core/ui/datepicker.js';
import { formatarDataHoraCurta, getLocale, subscribe as subscribeI18n, t } from '../../core/state/i18nStore.js';
import { agora } from '../../core/time/serverClock.js';
import { DURACAO_MAXIMA_AGENDAMENTO_MS, ehAgendamento } from '../../core/utils/estoque.js';
import { aulasRestantes, fimDoDiaEscolar, type GradeHoraria } from '../../core/utils/gradeHoraria.js';
import { html, raw } from '../../core/utils/html.js';

/**
 * "Devolver até" of a teacher account: 1, 2 (default) or 3 lessons counted from the pickup, inside its shift, or
 * another time. A same-day loan ends by the last lesson of the day; a reservation may run up to 15 days.
 */
export interface PrazoAulas {
    /** The chosen return time; null when none applies (no lessons left and no other time picked). */
    fim(): Date | null;
    /** Recomputes the options from the pickup (now or the one chosen in the form). */
    atualizar(): void;
    reset(): void;
}

type Escolha = '1' | '2' | '3' | 'outro';
const PADRAO: Escolha = '2';

function hora(data: Date): string {
    return data.toLocaleTimeString(getLocale(), { hour: '2-digit', minute: '2-digit' });
}

/** "até 10h20" on the pickup day, date and time on another day. */
export function textoAte(fim: Date, retirada: Date): string {
    const mesmoDia = fim.toDateString() === retirada.toDateString();
    return t('emprestimo.prazo_ate').replace('{hora}', mesmoDia ? hora(fim) : formatarDataHoraCurta(fim));
}

/** Latest return time the server accepts: end of the school day for a loan now, 15 days for a reservation. */
export function limitePrazo(retirada: Date, grade: GradeHoraria | null, referencia: Date): Date {
    if (ehAgendamento(retirada, referencia)) return new Date(retirada.getTime() + DURACAO_MAXIMA_AGENDAMENTO_MS);
    return grade ? fimDoDiaEscolar(retirada, grade) : fimDoDia(retirada);
}

/**
 * `retirada`: where lessons are counted from (the pickup; for "Estender", the current deadline). `limite` replaces
 * the latest time of "Outro horário" (`limitePrazo`; undefined leaves it open); `estatico` keeps the calendar in a modal.
 */
export async function iniciarPrazoAulas(
    raiz: HTMLElement,
    retirada: () => Date,
    opcoes: { limite?: () => Date | undefined; estatico?: boolean } = {}
): Promise<PrazoAulas & { destruir(): void }> {
    const grade = await obterGradeHoraria();
    const botoes = [...raiz.querySelectorAll<HTMLButtonElement>('[data-aulas]')];
    const campoOutro = raiz.querySelector<HTMLElement>('.prazo-aulas-outro');
    const inputOutro = raiz.querySelector<HTMLInputElement>('.prazo-aulas-outro input');
    const dica = raiz.querySelector<HTMLElement>('.prazo-aulas-dica');
    let preferida: Escolha = PADRAO;
    let efetiva: Escolha = PADRAO;
    let fins: Record<string, Date | null> = {};

    // The form's summary listens to `change` on the form.
    const avisarMudanca = () => raiz.dispatchEvent(new Event('change', { bubbles: true }));
    const picker = inputOutro
        ? await criarDataHoraPicker(inputOutro, {
            minDate: () => retirada(),
            maxDate: opcoes.limite ?? (() => limitePrazo(retirada(), grade, agora())),
            estatico: opcoes.estatico,
            aoMudar: () => { pintar(); avisarMudanca(); }
        })
        : null;
    const outro = (): Date | null => picker?.selectedDates[0] ?? null;

    function pintar(): void {
        botoes.forEach((botao) => {
            const ativo = botao.dataset.aulas === efetiva;
            botao.classList.toggle('active', ativo);
            botao.setAttribute('aria-pressed', String(ativo));
        });
        if (campoOutro) campoOutro.hidden = efetiva !== 'outro';
        const extOutro = raiz.querySelector<HTMLElement>('[data-aulas="outro"] .exportar-formato-ext');
        const escolhido = outro();
        if (extOutro) extOutro.textContent = escolhido ? textoAte(escolhido, retirada()) : t('emprestimo.prazo_escolher');
    }

    function atualizar(): void {
        const inicio = retirada();
        const aulas = grade ? aulasRestantes(inicio, grade) : [];
        fins = {};
        botoes.filter((b) => b.dataset.aulas !== 'outro').forEach((botao) => {
            const fim = aulas[Number(botao.dataset.aulas) - 1]?.fim ?? null;
            fins[botao.dataset.aulas ?? ''] = fim;
            botao.disabled = !fim;
            const ext = botao.querySelector<HTMLElement>('[data-prazo-fim]');
            if (ext) ext.textContent = fim ? textoAte(fim, inicio) : '—';
        });
        // A choice that no longer fits (fewer lessons left in the shift) falls back to the longest that does.
        const cabem = (['3', '2', '1'] as const).filter((n) => fins[n] && Number(n) <= Number(preferida));
        efetiva = preferida === 'outro' ? 'outro' : cabem[0] ?? 'outro';
        if (dica) {
            dica.textContent = aulas.length ? '' : t('emprestimo.prazo_sem_aulas');
            dica.hidden = Boolean(aulas.length);
        }
        pintar();
        avisarMudanca();
    }

    botoes.forEach((botao) => botao.addEventListener('click', () => {
        preferida = (botao.dataset.aulas ?? PADRAO) as Escolha;
        atualizar();
        if (preferida === 'outro' && !outro()) picker?.open();
    }));
    const desinscrever = subscribeI18n(atualizar);
    atualizar();

    return {
        fim: () => (efetiva === 'outro' ? outro() : fins[efetiva] ?? null),
        atualizar,
        reset: () => {
            preferida = PADRAO;
            picker?.clear();
            atualizar();
        },
        destruir: () => {
            desinscrever();
            picker?.destroy();
        }
    };
}

/** The selector's markup for a modal ("Estender"); the loan form has the same blocks in index.html. */
export function renderOpcoesPrazo(): string {
    const opcao = (valor: string, icone: string, nome: string, ext: string) => html`
        <button type="button" class="exportar-formato-btn" data-aulas="${valor}" aria-pressed="false">
            <span class="material-symbols-outlined" aria-hidden="true">${icone}</span>
            <span class="exportar-formato-nome">${nome}</span>
            <span class="exportar-formato-ext"${raw(valor === 'outro' ? '' : ' data-prazo-fim')}>${ext}</span>
        </button>`;
    return html`
        <div class="form-group prazo-aulas prazo-aulas--modal">
            <div class="exportar-formato-opcoes prazo-aulas-opcoes" role="group" aria-label="${t('emprestimo.devolver_ate')}">
                ${raw(opcao('1', 'counter_1', t('emprestimo.mais_uma_aula'), '—'))}
                ${raw(opcao('2', 'counter_2', t('emprestimo.mais_duas_aulas'), '—'))}
                ${raw(opcao('3', 'counter_3', t('emprestimo.mais_tres_aulas'), '—'))}
                ${raw(opcao('outro', 'schedule', t('emprestimo.outro_horario'), t('emprestimo.prazo_escolher')))}
            </div>
            <span class="campo-data prazo-aulas-outro" hidden>
                <input type="text" autocomplete="off" aria-label="${t('emprestimo.outro_horario')}">
                <span class="material-symbols-outlined campo-data-icone" aria-hidden="true">calendar_month</span>
            </span>
            <span class="form-hint prazo-aulas-dica" role="status" hidden></span>
        </div>`;
}
