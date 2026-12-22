import { useState, type ComponentType } from 'react';
import { AvisoCookies } from '../core/analytics/AvisoCookies.js';
import { AvisoSessao } from '../core/auth/AvisoSessao.js';
import { t } from '../core/state/i18nStore.js';
import { Confirmacao } from '../core/ui/confirm.js';
import { mostrarTelaLogin } from '../features/auth/entrada.js';
import { TelaLogin } from '../features/auth/TelaLogin.js';
import { TelasLegais } from '../features/auth/TelasLegais.js';
import { CadastrosPainel } from '../features/cadastros/CadastrosPainel.js';
import { ConfigPainel } from '../features/config/ConfigPainel.js';
import { ControlePainel } from '../features/controle/ControlePainel.js';
import { DashboardPainel } from '../features/dashboard/DashboardPainel.js';
import { DevolucaoPainel } from '../features/devolucao/DevolucaoPainel.js';
import { EmprestimoPainel } from '../features/emprestimo/EmprestimoPainel.js';
import { ExportarPainel } from '../features/exportar/ExportarPainel.js';
import { InicioPainel } from '../features/inicio/InicioPainel.js';
import { BannerNotificacoes } from '../features/notificacoes/BannerNotificacoes.js';
import { ContaPainel } from '../features/perfil/ContaPainel.js';
import { LeitorDocumentacao } from '../features/sobre/LeitorDocumentacao.js';
import { NaoEncontradaPainel } from '../features/sobre/NaoEncontradaPainel.js';
import { SobrePainel } from '../features/sobre/SobrePainel.js';
import { Barreira } from '../shared/react/Barreira.js';
import { cx } from '../shared/react/classes.js';
import { useEvento, useIdioma, useSessao } from '../shared/react/hooks.js';
import { Icone } from '../shared/react/Icone.js';
import { Secao } from './Secao.js';
import { BarraInferior, Sidebar } from './Sidebar.js';

/** Every panel stays in the page and keeps its state (typed form, filters, open row); the router shows one. */
const PAINEIS: Array<[id: string, Painel: ComponentType]> = [
    ['panel-inicio', InicioPainel],
    ['panel-emprestimo', EmprestimoPainel],
    ['panel-devolucao', DevolucaoPainel],
    ['panel-dashboard', DashboardPainel],
    ['panel-controle', ControlePainel],
    ['panel-cadastros', CadastrosPainel],
    ['panel-exportar', ExportarPainel],
    ['panel-config', ConfigPainel],
    ['panel-sobre', SobrePainel],
    ['panel-conta', ContaPainel],
    ['panel-404', NaoEncontradaPainel],
];

/** In stacking order: the last one open is the one Escape closes. */
const DIALOGOS: ComponentType[] = [TelaLogin, TelasLegais, AvisoCookies, Confirmacao, AvisoSessao, LeitorDocumentacao];

/** `pronto`: the entry was resolved (session restored, signed in or guest), so the panels may read the session. */
export function App({ pronto }: { pronto: boolean }) {
    useIdioma();
    const { usuario } = useSessao();
    const [menuAberto, setMenuAberto] = useState(false);
    useEvento<KeyboardEvent>(document, 'keydown', (e) => { if (e.key === 'Escape') setMenuAberto(false); });
    return (
        <>
            <div className="app-container">
                {/* Not a hash link: the router owns the hash. navigation.ts moves focus to the open panel's heading. */}
                <button type="button" className="skip-link">{t('shell.pular_para_o_conteudo')}</button>
                <header className="hidden items-center gap-4 py-3 px-5 bg-band shrink-0 z-nav max-1024:flex max-1024:py-3.5 max-1024:px-6 max-640:py-2.5 max-640:px-4">
                    <button type="button" className="mobile-menu-btn" id="btn-mobile-menu" aria-label={t('shell.abrir_menu')} aria-expanded={menuAberto} aria-controls="sidebar"
                        onClick={() => setMenuAberto(true)}>
                        <Icone nome="menu" />
                    </button>
                    <img src="/assets/logos/eduAssets_logo-dark.svg" alt="eduAssets" className="mobile-topbar-logo" width="1806" height="256" />
                    {/* Guest on a phone: the sidebar (and its Entrar) is hidden, so sign-in sits in the top bar. */}
                    <button type="button" className="btn btn-primary ml-auto shrink-0 whitespace-nowrap min-h-9 py-1.5 px-3 text-sm" id="btn-mobile-entrar" hidden={Boolean(usuario)} onClick={mostrarTelaLogin}>
                        <Icone nome="login" />{t('shell.entrar')}
                    </button>
                </header>
                <div className={cx('sidebar-backdrop', menuAberto && 'active')} id="sidebar-backdrop" onClick={() => setMenuAberto(false)} />
                <div className="flex flex-1 min-h-0 w-full cursor-default">
                    <Sidebar aberta={menuAberto} aoFechar={() => setMenuAberto(false)} />
                    <main className="main-content">
                        <Barreira silenciosa><BannerNotificacoes /></Barreira>
                        {PAINEIS.map(([id, Painel]) => <Secao key={id} id={id}>{pronto && <Barreira><Painel /></Barreira>}</Secao>)}
                    </main>
                </div>
                <BarraInferior />
            </div>
            {DIALOGOS.map((Dialogo, i) => <Barreira key={i} silenciosa><Dialogo /></Barreira>)}
        </>
    );
}
