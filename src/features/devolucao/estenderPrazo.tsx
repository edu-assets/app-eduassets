import { createRef, useImperativeHandle, type Ref } from 'react';
import { confirmarAcao, showToast } from '../../core/ui/index.js';
import { estenderPrazo } from '../../core/state/loanStore.js';
import { obterGradeHoraria } from '../../core/api/apiClient.js';
import { isProfessor } from '../../core/auth/permissions.js';
import { bloquearSeConvidado } from '../../core/auth/guestGate.js';
import { agora } from '../../core/time/serverClock.js';
import { fimDoDiaEscolar } from '../../core/utils/gradeHoraria.js';
import { formatarDataHoraCurta, t, traduzirErro } from '../../core/state/i18nStore.js';
import { sinalizarErroCampo } from '../../shared/forms/fieldErrors.js';
import { SeletorPrazo, usePrazoAulas } from '../emprestimo/SeletorPrazo.js';
import type { LoanUI } from '../../types/index.js';

interface NovoPrazo { fim: Date | null }

function CampoPrazo({ atual, limite, ref }: { atual: Date | null; limite: () => Date | undefined; ref: Ref<NovoPrazo> }) {
    const prazo = usePrazoAulas(new Date(Math.max(agora().getTime(), atual?.getTime() ?? 0)), limite);
    useImperativeHandle(ref, () => ({ fim: prazo.fim }));
    return <SeletorPrazo prazo={prazo} modal />;
}

/**
 * "Estender prazo" of a loan in progress: the same lesson selector as the loan form, counted from the current
 * deadline (or now, if it has passed). Teachers stay inside the school day; the server checks reservations.
 */
export async function estenderPrazoComModal(loan: LoanUI): Promise<boolean> {
    if (bloquearSeConvidado()) return false;
    const atual = loan.dataPrevistaDevolucao ? new Date(loan.dataPrevistaDevolucao) : null;
    const grade = await obterGradeHoraria();
    const limite = isProfessor() && grade ? () => fimDoDiaEscolar(agora(), grade) : () => undefined;
    const prazo = createRef<NovoPrazo>();

    const novo = await confirmarAcao({
        titulo: t('devolucao.estender_prazo'),
        mensagem: atual ? t('devolucao.estender_mensagem').replace('{data}', formatarDataHoraCurta(atual)) : '',
        rotuloConfirmar: 'devolucao.estender',
        variante: 'info',
        icone: 'more_time',
        conteudo: {
            elemento: <CampoPrazo atual={atual} limite={limite} ref={prazo} />,
            validar: (container) => {
                if (prazo.current?.fim) return true;
                const campo = container.querySelector<HTMLElement>('.prazo-aulas-outro input');
                if (campo) sinalizarErroCampo(campo, t('emprestimo.prazo_obrigatorio'));
                return false;
            },
            coletar: (): Date => prazo.current?.fim as Date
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
