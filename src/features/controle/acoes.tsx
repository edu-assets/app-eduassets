import { bloquearSeConvidado, bloquearSeNaoAdmin } from '../../core/auth/guestGate.js';
import { t, traduzirErro } from '../../core/state/i18nStore.js';
import { resolveOcorrencias } from '../../core/state/ocorrenciasStore.js';
import { confirmarAcao, confirmarExclusao, showToast } from '../../core/ui/index.js';
import { limparErroCampo, sinalizarErroCampo } from '../../shared/forms/fieldErrors.js';
import { Icone } from '../../shared/react/Icone.js';
import { removerRegistro } from './service.js';
import type { OcorrenciaUI } from '../../types/index.js';

let excluindo = false;

/** `aoConfirmar` runs once the person confirmed, before the request. */
export async function excluirComConfirmacao(registro: OcorrenciaUI, aoConfirmar: () => void): Promise<void> {
    if (excluindo) return;
    if (bloquearSeNaoAdmin()) return;

    excluindo = true;
    try {
        const confirmado = await confirmarExclusao({
            titulo: 'Excluir ocorrência',
            mensagem: 'Esta ação não pode ser desfeita.',
            detalhes: (
                <div className="modal-summary-panel">
                    <div className="modal-summary-person">
                        <span className="modal-summary-avatar"><Icone nome="devices" /></span>
                        <div>
                            <div className="modal-summary-title">{`${registro.categoria} — ${registro.modelo}`}</div>
                            <div className="modal-summary-sub">{`Nº ${registro.numero}`}</div>
                        </div>
                    </div>
                    <p className="controle-resolver-descricao">{registro.descricao}</p>
                </div>
            ),
            textoAtencao: 'Ao excluir esta ocorrência, todas as informações relacionadas serão removidas permanentemente do sistema.'
        });
        if (!confirmado) return;

        aoConfirmar();
        try {
            await removerRegistro(registro.id);
            showToast('Ocorrência excluída.', 'success');
        } catch (erro) {
            showToast(traduzirErro(erro, 'feedback.erro_excluir_registro'), 'error');
        }
    } finally {
        excluindo = false;
    }
}

const campoMedidas = (container: HTMLElement) => container.querySelector<HTMLTextAreaElement>('#lote-medidas');

/** F42: resolve several maintenance/broken records at once, with the same measures. */
export async function resolverEmLote(ids: string[]): Promise<boolean> {
    if (bloquearSeConvidado()) return false;
    const resultado = await confirmarAcao<{ medidas: string }>({
        titulo: t('lote.resolver_titulo').replace('{n}', String(ids.length)),
        mensagem: t('lote.resolver_mensagem'),
        rotuloConfirmar: 'lote.resolver',
        variante: 'info',
        icone: 'task_alt',
        conteudo: {
            elemento: (
                <div className="form-group">
                    <label htmlFor="lote-medidas">{t('shell.medidas_tomadas')}</label>{' '}
                    <textarea id="lote-medidas" rows={4} maxLength={2000} />
                </div>
            ),
            validar: (container) => {
                const campo = campoMedidas(container);
                if (!campo) return false;
                limparErroCampo(campo);
                if (campo.value.trim()) return true;
                sinalizarErroCampo(campo, t('feedback.descreva_medidas_confirmar'));
                return false;
            },
            coletar: (container) => ({ medidas: campoMedidas(container)?.value.trim() ?? '' })
        }
    });
    if (!resultado) return false;
    const { resolvidas, falhas } = await resolveOcorrencias(ids.map(Number), resultado.medidas);
    if (resolvidas.length) showToast(t('lote.resolvidas').replace('{n}', String(resolvidas.length)), 'success');
    if (falhas.length) showToast(t('lote.falhas_resolver').replace('{n}', String(falhas.length)), 'error');
    return true;
}
