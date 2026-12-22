import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { mostrarTelaLogin } from '../features/auth/entrada.js';
import { sairExplicitamente } from '../features/auth/sair.js';
import { abrirAjudaDaTela } from '../features/sobre/leitor.js';
import { getPainelAtivo, hrefDoPainel, subscribePainelAtivo } from '../core/layout/navigation.js';
import { isProfessor } from '../core/auth/permissions.js';
import { t } from '../core/state/i18nStore.js';
import { AVATAR_CONVIDADO } from '../shared/components/kitVisual.js';
import { cx } from '../shared/react/classes.js';
import { AvatarUsuario } from '../shared/react/estados.js';
import { useAssinatura, useEvento, useIdioma, useSessao } from '../shared/react/hooks.js';
import { Icone } from '../shared/react/Icone.js';
import { LegendaTrilho } from './LegendaTrilho.js';

const SECOES: Array<{ titulo: string; links: Array<{ painel: string; icone: string; nome: string; admin?: boolean }> }> = [
    { titulo: 'shell.diario', links: [
        { painel: 'panel-inicio', icone: 'home', nome: 'shell.inicio' },
        { painel: 'panel-emprestimo', icone: 'open_in_new', nome: 'shell.emprestar' },
        { painel: 'panel-devolucao', icone: 'assignment_return', nome: 'shell.devolucoes' },
        { painel: 'panel-dashboard', icone: 'dashboard', nome: 'shell.dashboard' },
    ] },
    { titulo: 'shell.gestao', links: [
        { painel: 'panel-controle', icone: 'inventory', nome: 'shell.controle' },
        { painel: 'panel-cadastros', icone: 'list_alt', nome: 'shell.cadastros', admin: true },
        { painel: 'panel-exportar', icone: 'download', nome: 'shell.exportar' },
    ] },
    { titulo: 'shell.sistema', links: [
        { painel: 'panel-config', icone: 'settings', nome: 'shell.configuracoes' },
        { painel: 'panel-sobre', icone: 'help', nome: 'shell.sobre' },
    ] },
];

/** Desktop only: the sidebar folds into a narrow rail. Visible by default; the choice persists per browser. */
const CHAVE_RECOLHIDA = 'eduassets_sidebar_oculta';

function lerPreferencia(): boolean {
    try {
        return localStorage.getItem(CHAVE_RECOLHIDA) === '1';
    } catch {
        return false;
    }
}

function salvarPreferencia(recolhida: boolean): void {
    try {
        if (recolhida) localStorage.setItem(CHAVE_RECOLHIDA, '1');
        else localStorage.removeItem(CHAVE_RECOLHIDA);
    } catch {
        /* storage blocked: the choice lasts for this visit only */
    }
}

export function Sidebar({ aberta, aoFechar }: { aberta: boolean; aoFechar: () => void }) {
    useAssinatura(subscribePainelAtivo);
    const ativo = getPainelAtivo();
    const [recolhida, setRecolhida] = useState(lerPreferencia);
    const [animando, setAnimando] = useState(false);
    const sidebar = useRef<HTMLElement>(null);
    const fimAnimacao = useRef(0);
    const rotulo = t(recolhida ? 'shell.mostrar_menu' : 'shell.ocultar_menu');

    const alternar = (): void => {
        setRecolhida(!recolhida);
        salvarPreferencia(!recolhida);
        setAnimando(true);
        // Reduced motion has no transition, so no transitionend arrives.
        window.clearTimeout(fimAnimacao.current);
        fimAnimacao.current = window.setTimeout(() => setAnimando(false), 400);
    };

    // React has no onTransitionCancel; both ends are listened to here.
    useLayoutEffect(() => {
        const el = sidebar.current!;
        const fim = (e: TransitionEvent): void => { if (e.target === el && e.propertyName === 'width') setAnimando(false); };
        el.addEventListener('transitionend', fim);
        el.addEventListener('transitioncancel', fim);
        return () => {
            el.removeEventListener('transitionend', fim);
            el.removeEventListener('transitioncancel', fim);
        };
    }, []);

    return (
        <>
            <aside ref={sidebar} id="sidebar" className={cx('sidebar', recolhida && 'is-recolhida', animando && 'is-animando', aberta && 'open')}
                onClick={(e) => { if (aberta && (e.target as HTMLElement).closest('.nav-link')) aoFechar(); }}>
                <div className="brand-section">
                    <div className="brand-logo">
                        <a href="index.html"><img src="/assets/logos/eduAssets_logo-dark.svg" alt="eduAssets" width="1806" height="256" /></a>
                    </div>
                    {/* Rail: the label shows the action; expanded: the browser tooltip. */}
                    <button type="button" className="sidebar-recolher-btn" id="btn-sidebar-recolher" aria-controls="sidebar" aria-expanded={!recolhida}
                        aria-label={rotulo} title={recolhida ? undefined : rotulo} data-legenda={recolhida ? rotulo : undefined} onClick={alternar}>
                        <Icone nome={recolhida ? 'left_panel_open' : 'left_panel_close'} />
                    </button>
                    <button type="button" className="sidebar-close-btn" id="btn-sidebar-fechar" aria-label={t('shell.fechar_menu')} onClick={aoFechar}>
                        <Icone nome="close" />
                    </button>
                </div>
                <nav className="sidebar-nav">
                    {SECOES.map(({ titulo, links }) => (
                        <div key={titulo} className="nav-section">
                            <span className="nav-section-title">{t(titulo)}</span>
                            <ul className="list-none flex flex-col">
                                {links.map(({ painel, icone, nome, admin }) => (
                                    <li key={painel}>
                                        <a href={hrefDoPainel(painel)} className={cx('nav-link', ativo === painel && 'active')} data-panel={painel}
                                            data-requires-admin={admin ? '' : undefined} data-legenda={recolhida ? t(nome) : undefined}
                                            aria-current={ativo === painel ? 'page' : undefined}>
                                            <Icone nome={icone} /> <span>{t(nome)}</span>
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))}
                </nav>
                <Rodape recolhida={recolhida} ativo={ativo} />
            </aside>
            <LegendaTrilho sidebar={sidebar} />
        </>
    );
}

/** F27: on a phone the four daily screens sit under the thumb; the hamburger keeps the rest. */
export function BarraInferior() {
    useIdioma();
    useAssinatura(subscribePainelAtivo);
    const ativo = getPainelAtivo();
    return (
        <nav className="barra-inferior" aria-label={t('shell.navegacao_rapida')}>
            {SECOES[0]!.links.map(({ painel, icone, nome }) => (
                <a key={painel} href={hrefDoPainel(painel)} className={cx('nav-link barra-inferior-item', ativo === painel && 'active')} data-panel={painel}
                    aria-current={ativo === painel ? 'page' : undefined}>
                    <Icone nome={icone} /><span>{t(nome)}</span>
                </a>
            ))}
        </nav>
    );
}

/** The signed-in person's menu, or the guest notice with "Entrar". */
function Rodape({ recolhida, ativo }: { recolhida: boolean; ativo: string }) {
    const { usuario } = useSessao();
    const [aberto, setAberto] = useState(false);
    const rodape = useRef<HTMLDivElement>(null);
    const fechar = (): void => setAberto(false);
    useEvento<MouseEvent>(document, 'click', (e) => { if (!rodape.current?.contains(e.target as Node)) fechar(); });
    useEvento<KeyboardEvent>(document, 'keydown', (e) => { if (e.key === 'Escape') fechar(); });
    useEffect(fechar, [usuario]);

    if (!usuario) {
        return (
            <div className="sidebar-footer" id="sidebar-footer">
                <img src={AVATAR_CONVIDADO} alt="" className="user-menu-avatar block bg-transparent object-cover" width="40" height="40" />
                <span className="user-menu-info">
                    <span className="user-menu-name">{t('auth.modo_convidado')}</span>
                    <span className="user-menu-role">{t('convidado.somente_leitura')}</span>
                </span>
                <button type="button" className="auth-status-action" id="btn-auth-toggle" data-legenda={recolhida ? t('shell.entrar') : undefined} onClick={mostrarTelaLogin}>
                    <Icone nome="login" />{` ${t('shell.entrar')}`}
                </button>
            </div>
        );
    }
    return (
        <div className="sidebar-footer user-menu" id="sidebar-footer" ref={rodape}>
            {/* Minha conta has no nav link: this button is its entry, so it carries the active state (F10). */}
            <button type="button" className="user-menu-trigger" id="user-menu-trigger" aria-expanded={aberto} aria-haspopup="true" aria-controls="user-menu-dropdown"
                aria-current={ativo === 'panel-conta' ? 'page' : undefined} data-legenda={recolhida ? usuario.nome : undefined} onClick={() => setAberto(!aberto)}>
                <AvatarUsuario id={usuario.id} className="user-menu-avatar block bg-transparent object-cover" />
                <span className="user-menu-info">
                    <span className="user-menu-name">{usuario.nome}</span>
                    <span className="user-menu-role">{t(isProfessor() ? 'cadastros.professor' : usuario.nivelAcesso === 'ADMINISTRADOR' ? 'cadastros.administrador' : 'cadastros.editor')}</span>
                </span>
                <Icone nome="expand_more" className="user-menu-chevron" />
            </button>
            <div className={cx('user-menu-dropdown', aberto && 'active')} id="user-menu-dropdown">
                <a href={hrefDoPainel('panel-conta')} className={cx('user-menu-item nav-link', ativo === 'panel-conta' && 'active')} data-panel="panel-conta"
                    aria-current={ativo === 'panel-conta' ? 'page' : undefined} onClick={fechar}>
                    <span className="icon-badge icon-badge--sm icon-badge--neutral"><Icone nome="account_circle" /></span>{` ${t('conta.titulo')}`}
                </a>
                <button type="button" className="user-menu-item" id="btn-user-menu-ajuda" onClick={() => { fechar(); abrirAjudaDaTela(); }}>
                    <span className="icon-badge icon-badge--sm icon-badge--neutral"><Icone nome="help" /></span>{` ${t('conta.ajuda_desta_tela')}`}
                </button>
                <button type="button" className="user-menu-item text-bad border-t border-t-line hover:bg-bad-bg" id="btn-user-menu-sair" onClick={() => { fechar(); void sairExplicitamente(); }}>
                    <span className="icon-badge icon-badge--sm icon-badge--error"><Icone nome="logout" /></span>{` ${t('auth.sair')}`}
                </button>
            </div>
        </div>
    );
}
