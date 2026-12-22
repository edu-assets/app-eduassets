import { t } from '../../core/state/i18nStore.js';
import { Botao } from '../../shared/react/Botao.js';
import { Icone } from '../../shared/react/Icone.js';
import { ResumoUsuario } from './ModalSenha.js';
import type { Usuario } from '../../types/index.js';

export type EstadoRfid = 'vazio' | 'gravacao' | 'vinculado';
export type OperacaoRfid = 'gerar' | 'regerar' | 'revogar';

interface Props {
    usuario: Usuario;
    estado: EstadoRfid;
    /** Requests running. */
    ocupado: OperacaoRfid[];
    aoGerar(botao: 'gerar' | 'regerar'): void;
    aoRevogar(): void;
}

/** "Cartão RFID", hosted in the sheet's detail view. */
export function CartaoRfid({ usuario, estado, ocupado, aoGerar, aoRevogar }: Props) {
    const exibir = (deste: EstadoRfid) => ({ display: estado === deste ? 'flex' : 'none' });
    const gerando = ocupado.includes('gerar') || ocupado.includes('regerar');
    return (
        <>
            <div className="cadastro-detalhe-body" id="cadastro-detalhe-body">
                <div className="modal-body">
                    <ResumoUsuario usuario={usuario} prefixo="rfid-modal" />
                    <div id="rfid-estado-vazio" className="cadastro-rfid-estado" style={exibir('vazio')}>
                        <div className="modal-callout modal-callout-info">
                            <Icone nome="info" />
                            {' '}
                            <span>{t('shell.nenhum_cartao_vinculado_a_este_usuario_a')}</span>
                        </div>
                        <Botao className="btn btn-primary btn-block" id="btn-rfid-gerar" data-requires-admin="" carregando={ocupado.includes('gerar')}
                            disabled={gerando} onClick={() => aoGerar('gerar')}>
                            <Icone nome="add_card" />{` ${t('shell.rfid_gerar_vincular')}`}
                        </Botao>
                    </div>
                    <div id="rfid-estado-gravacao" className="cadastro-rfid-gravacao" style={exibir('gravacao')}>
                        <Icone nome="contactless" />
                        {/* 1.10 shows the second line twice (the DOM translator kept one key per element). */}
                        <p>{t('shell.rfid_aproxime_cartao')}<br />{t('shell.rfid_aproxime_cartao')}</p>
                    </div>
                    <div id="rfid-estado-vinculado" className="cadastro-rfid-estado" style={exibir('vinculado')}>
                        <div className="modal-callout modal-callout-success">
                            <Icone nome="verified" />
                            {' '}
                            <span>{t('shell.cartao_vinculado_o_login_automatico_ja_e')}</span>
                        </div>
                        <Botao className="btn btn-neutral btn-block" id="btn-rfid-regerar" data-requires-admin="" carregando={ocupado.includes('regerar')}
                            disabled={gerando} onClick={() => aoGerar('regerar')}>
                            <Icone nome="autorenew" />{` ${t('shell.rfid_gerar_novo_token')}`}
                        </Botao>
                        {' '}
                        <Botao className="btn btn-danger btn-block" id="btn-rfid-revogar" data-requires-admin="" carregando={ocupado.includes('revogar')}
                            onClick={aoRevogar}>
                            <Icone nome="link_off" />{` ${t('shell.revogar_cartao')}`}
                        </Botao>
                    </div>
                </div>
            </div>
            <div className="cadastro-detalhe-footer" id="cadastro-detalhe-footer" hidden />
        </>
    );
}
