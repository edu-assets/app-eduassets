import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { App } from './app/App.js';
import { initAnalyticsConsent } from './core/analytics/analyticsConsent.js';
import { initOutrasAbas } from './core/auth/outrasAbas.js';
import { initSessionTimeout } from './core/auth/sessionTimeout.js';
import { initNavigation } from './core/layout/index.js';
import { initFaixaCabecalho } from './core/layout/faixaCabecalho.js';
import { initNotificacoes } from './core/notifications/index.js';
import { capturarPainelDaUrlInicial } from './core/notifications/notificationRouting.js';
import { initRfidListener } from './core/rfid/rfidListener.js';
import { initAuthDataSync } from './core/state/authDataSync.js';
import { initI18n } from './core/state/i18nStore.js';
import { initTheme } from './core/state/themeStore.js';
import { initAtalhos } from './core/ui/atalhos.js';
import { initNovaVersao } from './core/ui/novaVersao.js';
import { initAuth } from './features/auth/index.js';
import { consumirTokenRecuperacaoDaUrl } from './features/auth/recuperacao.js';
import { instalarValidacaoTematica } from './shared/forms/fieldErrors.js';

async function iniciar(): Promise<void> {
    initTheme();
    initNovaVersao();
    await initI18n();
    // Avisos de formulário do tema no lugar do balão nativo do navegador (todos os formulários).
    instalarValidacaoTematica();
    // A notification click can open the app at "/#panel-...": remember the panel before the entry route rewrites the hash.
    capturarPainelDaUrlInicial();
    // Out of the URL before Analytics (only after consent) can see it.
    consumirTokenRecuperacaoDaUrl();
    initAnalyticsConsent();

    const raiz = createRoot(document.getElementById('app')!);
    flushSync(() => raiz.render(<App pronto={false} />));
    await initAuth();
    flushSync(() => raiz.render(<App pronto />));
    // Not awaited: the menu and the URL answer at once, and each screen shows its own loading state.
    void initAuthDataSync();

    // initNavigation runs last: every feature listens before the route in the URL (reload) opens its panel.
    for (const init of [initSessionTimeout, initOutrasAbas, initRfidListener, initNotificacoes, initFaixaCabecalho, initAtalhos, initNavigation]) {
        try {
            init();
        } catch (erro) {
            console.error(`[eduAssets] Fail to initialize "${init.name}":`, erro);
        }
    }
}

void iniciar();
