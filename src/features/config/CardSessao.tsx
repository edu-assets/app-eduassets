import {
    definirPreferenciaInatividadeEditor,
    getPreferenciaInatividadeEditor,
    subscribePreferenciaInatividadeEditor
} from '../../core/auth/sessionTimeout.js';
import { getUsuario, subscribe as subscribeAuth } from '../../core/state/authStore.js';
import { t } from '../../core/state/i18nStore.js';
import { useAssinatura } from '../../shared/react/hooks.js';
import { Icone } from '../../shared/react/Icone.js';
import { Switch } from './Switch.js';

/**
 * "Sessão" card (editors only): optional client-only inactivity timeout, stored in this browser. Administrators
 * always have the 30-minute limit enforced by the API, so the card stays hidden for them.
 */
export function CardSessao() {
    useAssinatura(subscribePreferenciaInatividadeEditor, subscribeAuth);
    const pref = getPreferenciaInatividadeEditor();
    return (
        <div className="config-card" id="config-sessao-card" hidden={getUsuario()?.nivelAcesso !== 'EDITOR'}>
            <div className="flex items-start gap-3.5 pb-5 mb-5 border-b border-b-line baixa-1024:pb-3 baixa-1024:mb-3 max-640:pb-3.5 max-640:mb-3.5">
                <span className="config-icon text-brand-ink"><Icone nome="timer" /></span>
                <div>
                    <h3 className="config-card-title">{t('sessao.config_titulo')}</h3>
                    <p className="config-card-desc">{t('sessao.config_desc')}</p>
                </div>
            </div>
            <div className="config-item">
                <div className="config-item-info">
                    <span className="config-item-icon config-item-icon-neutral"><Icone nome="lock_clock" /></span>
                    <div className="config-item-text">
                        <span className="config-item-title">{t('sessao.config_switch_titulo')}</span>
                        {' '}
                        <span className="config-item-desc" id="config-sessao-switch-desc">{t('sessao.config_switch_desc')}</span>
                    </div>
                </div>
                <Switch ativo={pref.ativo} id="config-sessao-switch" data-sessao-switch="" aria-label={t('sessao.config_switch_titulo')}
                    aria-describedby="config-sessao-switch-desc"
                    onClick={() => definirPreferenciaInatividadeEditor({ ativo: !getPreferenciaInatividadeEditor().ativo })} />
            </div>
            <div className="config-item config-item--control">
                <div className="config-item-info">
                    <span className="config-item-icon config-item-icon-neutral"><Icone nome="hourglass_empty" /></span>
                    <div className="config-item-text">
                        <label className="config-item-title" htmlFor="config-sessao-duracao">{t('sessao.config_duracao_titulo')}</label>
                        {' '}
                        <span className="config-item-desc">{t('sessao.config_duracao_desc')}</span>
                    </div>
                </div>
                <select className="config-select" id="config-sessao-duracao" name="config-sessao-duracao" disabled={!pref.ativo}
                    value={String(pref.minutos)} onChange={(e) => definirPreferenciaInatividadeEditor({ minutos: Number(e.target.value) })}>
                    <option value="15">{t('sessao.minutos_15')}</option>
                    <option value="30">{t('sessao.minutos_30')}</option>
                    <option value="60">{t('sessao.minutos_60')}</option>
                </select>
            </div>
        </div>
    );
}
