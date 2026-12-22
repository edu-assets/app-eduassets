import { t } from '../../core/state/i18nStore.js';
import { useIdioma } from '../../shared/react/hooks.js';
import { Icone } from '../../shared/react/Icone.js';
import { CardAparencia } from './CardAparencia.js';
import { CardNotificacoes } from './CardNotificacoes.js';
import { CardSessao } from './CardSessao.js';

export function ConfigPainel() {
    useIdioma();
    return (
        <>
            <h2 className="panel-title">
                <span className="icon-badge icon-badge--lg icon-badge--primary"><Icone nome="settings" /></span>
                {' '}{t('shell.configuracoes')}
            </h2>
            <p className="panel-subtitle">{t('shell.gerencie_suas_preferencias_e_personalize')}</p>
            <div className="config-container">
                <CardAparencia />
                <CardNotificacoes />
                <CardSessao />
            </div>
        </>
    );
}
