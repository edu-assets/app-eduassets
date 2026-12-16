import { confirmarAcao, showToast } from '../../core/ui/index.js';
import { estenderPrazo } from '../../core/state/loanStore.js';
import { obterGradeHoraria } from '../../core/api/apiClient.js';
import { isProfessor } from '../../core/auth/permissions.js';
import { bloquearSeConvidado } from '../../core/auth/guestGate.js';
import { agora } from '../../core/time/serverClock.js';
import { fimDoDiaEscolar } from '../../core/utils/gradeHoraria.js';
import { formatarDataHoraCurta, t, traduzirErro } from '../../core/state/i18nStore.js';
import { sinalizarErroCampo } from '../../shared/forms/fieldErrors.js';
import { iniciarPrazoAulas, renderOpcoesPrazo, type PrazoAulas } from '../emprestimo/prazoAulas.js';
import type { LoanUI } from '../../types/index.js';

/**
 * "Estender prazo" of a loan in progress: the same lesson selector as the loan form, counted from the current
 * deadline (or now, if it has passed). Teachers stay inside the school day; the server checks reservations.
 */
export async function estenderPrazoComModal(loan: LoanUI): Promise<boolean> {
    if (bloquearSeConvidado()) return false;
    const atual = loan.dataPrevistaDevolucao ? new Date(loan.dataPrevistaDevolucao) : null;
    const base = () => new Date(Math.max(agora().getTime(), atual?.getTime() ?? 0));
    const grade = await obterGradeHoraria();
    const limite = isProfessor() && grade ? () => fimDoDiaEscolar(agora(), grade) : () => undefined;
    let prazo: (PrazoAulas & { destruir(): void }) | null = null;

    const novo = await confirmarAcao({
        titulo: t('devolucao.estender_prazo'),
        mensagem: atual ? t('devolucao.estender_mensagem').replace('{data}', formatarDataHoraCurta(atual)) : '',
        rotuloConfirmar: 'devolucao.estender',
        variante: 'info',
        icone: 'more_time',
        conteudo: {
            html: renderOpcoesPrazo(),
            aoAbrir: (container) => {
                let ativo = true;
                const raiz = container.querySelector<HTMLElement>('.prazo-aulas');
                if (raiz) {
                    void iniciarPrazoAulas(raiz, base, { limite, estatico: true }).then((criado) => {
                        if (ativo) prazo = criado;
                        else criado.destruir();
                    });
                }
                return () => {
                    ativo = false;
                    prazo?.destruir();
                    prazo = null;
                };
            },
            validar: (container) => {
                if (prazo?.fim()) return true;
                const campo = container.querySelector<HTMLElement>('.prazo-aulas-outro input');
                if (campo) sinalizarErroCampo(campo, t('emprestimo.prazo_obrigatorio'));
                return false;
            },
            coletar: (): Date => prazo?.fim() as Date
        }
    });
    if (!novo) return false;

    try {
        await estenderPrazo(loan.id, novo.toISOString());
        showToast(t('feedback.prazo_estendido').replace('{data}', formatarDataHoraCurta(novo)), 'success');
        return true;
    } catch (erro) {
        showToast(traduzirErro(erro, 'feedback.erro_estender_prazo'), 'error');
        return false;
    }
}
