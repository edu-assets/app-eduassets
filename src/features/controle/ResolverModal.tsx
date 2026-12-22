import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { bloquearSeConvidado } from '../../core/auth/guestGate.js';
import { t, traduzirErro, traduzirTexto } from '../../core/state/i18nStore.js';
import { showToast } from '../../core/ui/index.js';
import { marcarConcluido } from '../../core/ui/motion.js';
import { sinalizarErroCampo } from '../../shared/forms/fieldErrors.js';
import { Botao } from '../../shared/react/Botao.js';
import { Icone } from '../../shared/react/Icone.js';
import { Modal, ModalCabecalho } from '../../shared/react/Modal.js';
import { resolverRegistro } from './service.js';
import { limparErroCampo } from './validacao.js';
import type { OcorrenciaUI } from '../../types/index.js';

const ID = 'modal-controle-resolver';

export interface Resolucao {
    aberto: boolean;
    /** The record as it was when the dialog opened; kept while it fades out. */
    registro: OcorrenciaUI | null;
    medidas: string;
}

export const RESOLUCAO_INICIAL: Resolucao = { aberto: false, registro: null, medidas: '' };

export function ResolverModal({ valor, aoMudar }: { valor: Resolucao; aoMudar: Dispatch<SetStateAction<Resolucao>> }) {
    const [salvando, setSalvando] = useState(false);
    const campo = useRef<HTMLTextAreaElement>(null);
    const { registro } = valor;
    const fechar = (): void => aoMudar((r) => ({ ...r, aberto: false }));

    useEffect(() => { if (valor.aberto) limparErroCampo(campo.current!); }, [valor.aberto]);

    const confirmar = async (): Promise<void> => {
        if (salvando || bloquearSeConvidado() || !registro) return;
        const medidas = valor.medidas.trim();
        if (!medidas) {
            sinalizarErroCampo(campo.current!, t('feedback.descreva_medidas_confirmar'));
            return;
        }

        setSalvando(true);
        // The resolved record leaves its tab in green.
        marcarConcluido(registro.id);
        try {
            await resolverRegistro(registro.id, medidas);
            showToast('Registro marcado como resolvido', 'success');
        } catch (erro) {
            showToast(traduzirErro(erro, 'feedback.erro_resolver_registro'), 'error');
            return;
        } finally {
            setSalvando(false);
        }
        fechar();
    };

    return (
        <Modal id={ID} aberto={valor.aberto} aoFechar={fechar} caixaClass="modal-box--md">
            <ModalCabecalho modalId={ID} titulo={t('shell.resolver_registro')} subtitulo={t('shell.informe_as_medidas_tomadas_para_concluir')}
                icone="build" tom="success" aoFechar={fechar} />
            <div className="modal-body">
                <div className="modal-summary-panel">
                    <div className="modal-summary-person">
                        <span className="modal-summary-avatar"><Icone nome="devices" /></span>
                        <div>
                            <div className="modal-summary-title" id="controle-resolver-categoria-modelo">{registro ? `${registro.categoria} — ${registro.modelo}` : '—'}</div>
                            <div className="modal-summary-sub" id="controle-resolver-numero-problema">{registro ? `Nº ${registro.numero}` : '—'}</div>
                        </div>
                    </div>
                    <p className="controle-resolver-descricao" id="controle-resolver-descricao">{registro?.descricao}</p>
                </div>
                <div className="form-group form-group--flush">
                    <label htmlFor="controle-resolver-medidas">{t('shell.medidas_tomadas')}</label>{' '}
                    <textarea id="controle-resolver-medidas" name="controle-resolver-medidas" rows={4} maxLength={2000} ref={campo}
                        placeholder={t('shell.descreva_a_resolucao_aplicada_para_este_')} value={valor.medidas}
                        onChange={(e) => { const medidas = e.target.value; aoMudar((r) => ({ ...r, medidas })); }} />
                </div>
                <div className="modal-callout modal-callout-info">
                    <span className="icon-badge icon-badge--sm icon-badge--info"><Icone nome="info" /></span>{' '}
                    <span>
                        <strong>{t('shell.importante')}</strong>
                        {` ${traduzirTexto('Ao confirmar, o registro será marcado como resolvido e não poderá ser editado novamente.')}`}
                    </span>
                </div>
            </div>
            <div className="modal-footer">
                <button className="btn btn-neutral" id="controle-resolver-cancelar" type="button" onClick={fechar}>{t('shell.cancelar')}</button>{' '}
                <Botao className="btn btn-success" id="controle-resolver-confirmar" data-requires-auth="" carregando={salvando} onClick={() => { void confirmar(); }}>
                    <Icone nome="task_alt" />{` ${t('shell.confirmar_resolucao')}`}
                </Botao>
            </div>
        </Modal>
    );
}
