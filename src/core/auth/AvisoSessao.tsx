import { useEffect, useReducer, useRef } from 'react';
import { t } from '../state/i18nStore.js';
import { Botao } from '../../shared/react/Botao.js';
import { useAssinatura, useEvento, useIdioma } from '../../shared/react/hooks.js';
import { Icone } from '../../shared/react/Icone.js';
import { Modal } from '../../shared/react/Modal.js';
import { continuarConectado, formatarContagem, getAvisoSessao, sairAgora, subscribeAvisoSessao } from './sessionTimeout.js';

/** Session expiry warning: an alert dialog that must be answered. Escape means "stay signed in". */
export function AvisoSessao() {
    useIdioma();
    useAssinatura(subscribeAvisoSessao);
    const { aberto, expiraEm, continuando, erro } = getAvisoSessao();
    const [, contar] = useReducer((n: number) => n + 1, 0);
    const continuar = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        if (!aberto) return undefined;
        const intervalo = window.setInterval(contar, 1000);
        return () => window.clearInterval(intervalo);
    }, [aberto]);
    // On opening, and again after a failed attempt (the button was disabled meanwhile).
    useEffect(() => { if (aberto && !continuando) continuar.current?.focus(); }, [aberto, continuando]);
    // Focus stays inside even if something outside receives it (e.g. a programmatic focus).
    useEvento<FocusEvent>(document, 'focusin', (e) => {
        if (aberto && !document.getElementById('modal-sessao-expirando')?.contains(e.target as Node)) continuar.current?.focus();
    });

    return (
        <Modal id="modal-sessao-expirando" caixaClass="modal-box--md modal-box--sessao" role="alertdialog" tituloId="sessao-aviso-titulo" descricaoId="sessao-aviso-descricao"
            aberto={aberto} fechaSozinho={false} aoFechar={() => undefined}
            aoTeclar={(e) => {
                if (e.key !== 'Escape' && e.key !== 'Tab') return;
                // Never reaches the dialogs and menus underneath.
                e.stopPropagation();
                if (e.key === 'Escape') { e.preventDefault(); void continuarConectado(); }
            }}>
            <div className="modal-header">
                <span className="modal-header-icon modal-header-icon-warning"><Icone nome="timer" /></span>
                <div className="modal-header-titles">
                    <h3 id="sessao-aviso-titulo">{t('sessao.aviso_titulo')}</h3>
                    <p className="text-sm font-normal text-muted leading-cozy" id="sessao-aviso-descricao">{t('sessao.aviso_descricao')}</p>
                </div>
            </div>
            <div className="modal-body">
                <p className="sessao-aviso-contagem">
                    <span className="font-mono text-xs font-medium uppercase tracking-label text-muted">{t('sessao.aviso_tempo_restante')}</span>
                    {' '}
                    <span className="font-mono text-xl font-medium tabular-nums text-warn" id="sessao-aviso-contagem" role="timer" aria-atomic="true">{formatarContagem(expiraEm - Date.now())}</span>
                </p>
                <p className="modal-callout modal-callout-error sessao-aviso-erro" id="sessao-aviso-erro" role="alert" hidden={!erro}>{erro && t('sessao.erro_continuar')}</p>
            </div>
            <div className="modal-footer">
                <button className="btn btn-neutral" id="sessao-aviso-sair" type="button" disabled={continuando} onClick={sairAgora}>
                    <Icone nome="logout" /> <span>{t('sessao.sair_agora')}</span>
                </button>
                <Botao className="btn btn-primary" id="sessao-aviso-continuar" ref={continuar} carregando={continuando} onClick={() => { void continuarConectado(); }}>
                    <Icone nome="refresh" /> <span>{t('sessao.continuar_conectado')}</span>
                </Botao>
            </div>
        </Modal>
    );
}
