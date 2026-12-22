import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { bloquearSeConvidado } from '../../core/auth/guestGate.js';
import { isAdmin } from '../../core/auth/permissions.js';
import { t, traduzirErro } from '../../core/state/i18nStore.js';
import { showToast } from '../../core/ui/index.js';
import { marcarConcluido } from '../../core/ui/motion.js';
import { sinalizarErroCampo } from '../../shared/forms/fieldErrors.js';
import { Botao } from '../../shared/react/Botao.js';
import { cx } from '../../shared/react/classes.js';
import { Icone } from '../../shared/react/Icone.js';
import { Modal, ModalCabecalho } from '../../shared/react/Modal.js';
import { resolverRegistro } from './service.js';
import { limparErroCampo } from './validacao.js';
import type { DesfechoOcorrencia, OcorrenciaUI } from '../../types/index.js';

const ID = 'modal-controle-resolver';

export interface Resolucao {
    aberto: boolean;
    /** The record as it was when the dialog opened; kept while it fades out. */
    registro: OcorrenciaUI | null;
    medidas: string;
    desfecho: DesfechoOcorrencia;
}

export const RESOLUCAO_INICIAL: Resolucao = { aberto: false, registro: null, medidas: '', desfecho: 'CONSERTADO' };

// Writing a unit off changes the school's total: administrators only.
const DESFECHOS: Array<{ valor: DesfechoOcorrencia; icone: string; titulo: string; descricao: string }> = [
    { valor: 'CONSERTADO', icone: 'build_circle', titulo: 'controle.consertado', descricao: 'controle.consertado_desc' },
    { valor: 'BAIXA', icone: 'delete_forever', titulo: 'controle.dar_baixa', descricao: 'controle.dar_baixa_desc' }
];

export function ResolverModal({ valor, aoMudar }: { valor: Resolucao; aoMudar: Dispatch<SetStateAction<Resolucao>> }) {
    const [salvando, setSalvando] = useState(false);
    const campo = useRef<HTMLTextAreaElement>(null);
    const { registro } = valor;
    const admin = isAdmin();
    const desfecho = admin ? valor.desfecho : 'CONSERTADO';
    const baixa = desfecho === 'BAIXA';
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
            await resolverRegistro(registro.id, medidas, desfecho);
            showToast(baixa ? t('feedback.baixa_registrada') : 'Registro marcado como resolvido', 'success');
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
                {admin && (
                    <div className="resolver-expirado-opcoes" role="group" aria-label={t('devolucao.resolver_o_que_houve')}>
                        {DESFECHOS.map(({ valor: opcao, icone, titulo, descricao }) => (
                            <button key={opcao} type="button" className={cx('exportar-tipo-card', desfecho === opcao && 'active')} data-desfecho={opcao}
                                aria-pressed={desfecho === opcao} onClick={() => aoMudar((r) => ({ ...r, desfecho: opcao }))}>
                                <span className="exportar-tipo-icon"><Icone nome={icone} /></span>
                                <span className="flex flex-col gap-0.5 min-w-0 wrap-anywhere">
                                    <span className="exportar-tipo-titulo">{t(titulo)}</span>
                                    <span className="exportar-tipo-desc">{t(descricao)}</span>
                                </span>
                                <Icone nome="check_circle" className="exportar-tipo-check" />
                            </button>
                        ))}
                    </div>
                )}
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
                        {` ${t('controle.resolver_callout_texto')}`}
                    </span>
                </div>
            </div>
            <div className="modal-footer">
                <button className="btn btn-neutral" id="controle-resolver-cancelar" type="button" onClick={fechar}>{t('shell.cancelar')}</button>{' '}
                <Botao className={cx('btn', baixa ? 'btn-danger' : 'btn-success')} id="controle-resolver-confirmar" data-requires-auth="" carregando={salvando} onClick={() => { void confirmar(); }}>
                    <Icone nome={baixa ? 'delete_forever' : 'task_alt'} />{` ${t(baixa ? 'controle.dar_baixa' : 'shell.confirmar_resolucao')}`}
                </Botao>
            </div>
        </Modal>
    );
}
