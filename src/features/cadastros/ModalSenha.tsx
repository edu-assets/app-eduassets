import { useRef, useState, type FormEvent } from 'react';
import { bloquearSeNaoAdmin } from '../../core/auth/guestGate.js';
import { t } from '../../core/state/i18nStore.js';
import { sinalizarErroCampo } from '../../shared/forms/fieldErrors.js';
import { Botao } from '../../shared/react/Botao.js';
import { CampoSenha } from '../../shared/react/CampoSenha.js';
import { AvatarUsuario } from '../../shared/react/estados.js';
import { Icone } from '../../shared/react/Icone.js';
import { validarNovaSenha } from './service.js';
import type { Usuario } from '../../types/index.js';

/** Who the password or the card belongs to. `prefixo` keeps the ids of each tool. */
export function ResumoUsuario({ usuario, prefixo }: { usuario: Usuario; prefixo: 'reset-senha' | 'rfid-modal' }) {
    return (
        <div className="modal-summary-panel">
            <div className="modal-summary-person">
                <span className="modal-summary-avatar" id={`${prefixo}-avatar`}><AvatarUsuario id={usuario.id} className="avatar-img" /></span>
                <div>
                    <div className="modal-summary-title" id={`${prefixo}-nome`}>{usuario.nome}</div>
                    <div className="modal-summary-sub" id={`${prefixo}-login`}>{usuario.login}</div>
                </div>
            </div>
        </div>
    );
}

interface Props {
    usuario: Usuario;
    salvando: boolean;
    aoCancelar(): void;
    aoRedefinir(senha: string): void;
}

/** "Redefinir senha", hosted in the sheet's detail view. The passwords die with it, so nothing leaks to the next user. */
export function RedefinirSenha({ usuario, salvando, aoCancelar, aoRedefinir }: Props) {
    const [nova, setNova] = useState('');
    const [confirmar, setConfirmar] = useState('');
    const campoNova = useRef<HTMLInputElement>(null);
    const campoConfirmar = useRef<HTMLInputElement>(null);

    const enviar = (e: FormEvent): void => {
        e.preventDefault();
        if (bloquearSeNaoAdmin()) return;
        const erro = validarNovaSenha(nova, confirmar);
        if (!erro) {
            aoRedefinir(nova);
            return;
        }
        // Aviso inline no campo relacionado (sem toast), como nos demais formulários.
        const alvo = !nova || erro === 'validation.cadastros.senha_fraca' ? campoNova.current : campoConfirmar.current;
        if (alvo) sinalizarErroCampo(alvo, t(erro));
    };
    const comum = { autoComplete: 'new-password', 'data-lpignore': 'true', 'data-1p-ignore': '' };

    return (
        <>
            <div className="cadastro-detalhe-body" id="cadastro-detalhe-body">
                <form className="modal-body" id="reset-senha-form" autoComplete="off" noValidate onSubmit={enviar}>
                    <ResumoUsuario usuario={usuario} prefixo="reset-senha" />
                    <div className="modal-callout modal-callout-warning">
                        <Icone nome="warning" />
                        {' '}
                        <span>{t('cadastros.reset_senha_aviso')}</span>
                    </div>
                    <input className="is-hidden" type="text" name="fake-username" autoComplete="username" tabIndex={-1} aria-hidden="true" />
                    {' '}
                    <input className="is-hidden" type="password" name="fake-password" autoComplete="new-password" tabIndex={-1} aria-hidden="true" />
                    <div className="form-group">
                        <label htmlFor="reset-senha-nova">{t('auth.campo_nova_senha')}</label>
                        <CampoSenha {...comum} regras id="reset-senha-nova" aria-describedby="reset-senha-regras" ref={campoNova}
                            value={nova} onChange={(e) => setNova(e.target.value)} />
                    </div>
                    <div className="form-group">
                        <label htmlFor="reset-senha-confirmar">{t('auth.campo_confirmar_senha')}</label>
                        <CampoSenha {...comum} id="reset-senha-confirmar" ref={campoConfirmar} value={confirmar} onChange={(e) => setConfirmar(e.target.value)} />
                    </div>
                    <p className="cadastro-senha-regras" id="reset-senha-regras">{t('cadastros.reset_senha_regras')}</p>
                </form>
            </div>
            <div className="cadastro-detalhe-footer" id="cadastro-detalhe-footer">
                <button className="btn btn-neutral" id="reset-senha-cancelar" type="button" onClick={aoCancelar}>{t('shell.cancelar')}</button>
                <Botao className="btn btn-primary" id="reset-senha-salvar" type="submit" form="reset-senha-form" data-requires-admin="" carregando={salvando}>
                    <Icone nome="lock_reset" />{` ${t('cadastros.redefinir_senha')}`}
                </Botao>
            </div>
        </>
    );
}
