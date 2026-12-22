import { confirmarAcao, showToast } from '../../core/ui/index.js';
import { isProfessor } from '../../core/auth/permissions.js';
import { bloquearSeConvidado } from '../../core/auth/guestGate.js';
import { corrigirDados } from '../../core/state/loanStore.js';
import { getResponsaveis } from '../../core/state/responsavelStore.js';
import { t, traduzirErro } from '../../core/state/i18nStore.js';
import { limparErroCampo, sinalizarErroCampo } from '../../shared/forms/fieldErrors.js';
import { Opcoes } from '../../shared/react/Opcoes.js';
import { opcoesResponsaveis } from '../emprestimo/logic.js';
import type { DadosEmprestimoPayload } from '../../core/api/emprestimos.js';
import type { LoanUI } from '../../types/index.js';

function CamposDados({ loan, soObservacao }: { loan: LoanUI; soObservacao: boolean }) {
    // A person deactivated after the loan stays as the current choice.
    const responsaveis = opcoesResponsaveis(getResponsaveis().filter((r) => r.id !== loan.responsavelId));
    const atual = { id: loan.responsavelId ?? '', label: loan.responsavel };
    return (
        <div className="modal-fields">
            {!soObservacao && <>
                <div className="form-group">
                    <label htmlFor="editar-dados-responsavel">{t('devolucao.responsavel')}</label>
                    <select id="editar-dados-responsavel" defaultValue={String(atual.id)}>
                        <Opcoes opcoes={[atual, ...responsaveis].sort((a, b) => a.label.localeCompare(b.label))} />
                    </select>
                </div>
                <div className="form-group">
                    <label htmlFor="editar-dados-solicitante">{t('shell.solicitante')}</label>
                    <input type="text" id="editar-dados-solicitante" maxLength={150} autoComplete="off" defaultValue={loan.aluno} />
                </div>
            </>}
            <div className="form-group">
                <label htmlFor="editar-dados-observacao">{t('devolucao.observacao')}</label>
                <textarea id="editar-dados-observacao" rows={3} maxLength={2000} defaultValue={loan.observacao} />
            </div>
        </div>
    );
}

/** Corrects who answers for the loan, who asked for it and the note. Teachers change only the note. */
export async function editarDadosComModal(loan: LoanUI): Promise<void> {
    if (bloquearSeConvidado()) return;
    const soObservacao = isProfessor();
    const campo = <T extends HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(container: HTMLElement, nome: string) =>
        container.querySelector<T>(`#editar-dados-${nome}`);

    const novos = await confirmarAcao<DadosEmprestimoPayload>({
        titulo: t(soObservacao ? 'devolucao.editar_observacao' : 'devolucao.editar_dados'),
        mensagem: '',
        rotuloConfirmar: 'shell.salvar_alteracoes',
        variante: 'info',
        icone: 'edit',
        conteudo: {
            elemento: <CamposDados loan={loan} soObservacao={soObservacao} />,
            validar: (container) => {
                const solicitante = campo<HTMLInputElement>(container, 'solicitante');
                if (!solicitante) return true;
                limparErroCampo(solicitante);
                if (solicitante.value.trim()) return true;
                sinalizarErroCampo(solicitante, t('validacao.obrigatorio'));
                return false;
            },
            coletar: (container) => {
                const solicitanteNome = campo<HTMLInputElement>(container, 'solicitante')?.value.trim();
                const responsavelId = Number(campo<HTMLSelectElement>(container, 'responsavel')?.value);
                const observacao = campo<HTMLTextAreaElement>(container, 'observacao')?.value.trim() ?? '';
                return {
                    ...(solicitanteNome && solicitanteNome !== loan.aluno ? { solicitanteNome } : {}),
                    ...(responsavelId && responsavelId !== loan.responsavelId ? { responsavelId } : {}),
                    ...(observacao !== loan.observacao ? { observacao } : {})
                };
            }
        }
    });
    if (!novos || !Object.keys(novos).length) return;

    try {
        await corrigirDados(loan.id, novos);
        showToast(t(loan.status === 'agendado' ? 'feedback.agendamento_atualizado' : 'feedback.emprestimo_atualizado'), 'success');
    } catch (erro) {
        showToast(traduzirErro(erro, 'feedback.erro_atualizar_emprestimo'), 'error');
    }
}
