import { useEffect } from 'react';
import { getAllDocuments, preloadAllDocuments } from '../../core/docs/docsService.js';
import type { DocRegistryItem } from '../../core/docs/registry.js';
import { URL_SITE } from '../../core/layout/siteLink.js';
import { t } from '../../core/state/i18nStore.js';
import { APP_VERSION } from '../../core/version.js';
import { useAoAbrirPainel, useIdioma } from '../../shared/react/hooks.js';
import { Icone } from '../../shared/react/Icone.js';
import { abrirDocumentacao } from './leitor.js';

const TECNOLOGIAS: Array<[icone: string, nome: string]> = [
    ['typescript', 'TypeScript'], ['react', 'React'], ['tailwindcss', 'Tailwind CSS'], ['vite', 'Vite'], ['nodedotjs', 'Node.js'], ['express', 'Express 5'],
    ['prisma', 'Prisma'], ['zod', 'Zod'], ['postgresql', 'PostgreSQL'], ['neon', 'Neon'], ['python', 'Python'],
    ['raspberrypi', 'Raspberry Pi'], ['arduino', 'Arduino Nano'], ['cloudflarepages', 'Cloudflare Pages'], ['docker', 'Docker'], ['nginx', 'Nginx']
];

/** Help screen: documentation, keyboard shortcuts, the system and who made it. */
export function SobrePainel() {
    const idioma = useIdioma();
    useAoAbrirPainel('panel-sobre', preloadAllDocuments);
    useEffect(() => {
        // Opened straight on this screen (reload): the router may have shown it before this effect ran.
        if (document.getElementById('panel-sobre')?.classList.contains('active')) preloadAllDocuments();
    }, [idioma]);
    return (
        <>
            <h2 className="panel-title">
                <span className="icon-badge icon-badge--lg icon-badge--primary"><Icone nome="help" /></span>
                {' '}{t('shell.sobre')}
            </h2>
            <p className="panel-subtitle">{t('shell.informacoes_do_sistema_tecnologias_utili')}</p>
            <div className="w-full max-w-page mt-6 mx-0 mb-0 flex flex-col gap-6 baixa-1024:mt-3 baixa-1024:gap-3.5 max-1024:max-w-full max-1024:py-0 max-1024:px-4 max-640:mt-4 max-640:gap-4 max-440:py-0 max-440:px-2">
                <div className="flex flex-col gap-5 baixa-1024:gap-3">
                    <div className="bg-surface-white border border-line rounded-lg py-6 px-6.5 flex flex-col min-w-0 baixa-1024:py-4 baixa-1024:px-5 max-640:p-4.5 sobre-card-documentacao">
                        <div className="sobre-card-header">
                            <span className="sobre-card-icon text-brand-ink"><Icone nome="menu_book" /></span>
                            <div><h3>{t('shell.documentacao')}</h3></div>
                        </div>
                        <div className="flex flex-col gap-5.5" id="sobre-doc-grid" aria-live="polite"><Documentos /></div>
                    </div>
                    <div className="bg-surface-white border border-line rounded-lg py-6 px-6.5 flex flex-col min-w-0 baixa-1024:py-4 baixa-1024:px-5 max-640:p-4.5 sobre-card-atalhos">
                        <div className="sobre-card-header">
                            <span className="sobre-card-icon text-muted"><Icone nome="keyboard" /></span>
                            <div><h3>{t('atalhos.titulo')}</h3></div>
                        </div>
                        <dl className="sobre-atalhos">
                            <div><dt><kbd className="atalho-tecla">/</kbd></dt><dd>{t('atalhos.busca')}</dd></div>
                            <div>
                                <dt>
                                    <kbd className="atalho-tecla">Ctrl</kbd>
                                    {' '}+{' '}
                                    <kbd className="atalho-tecla">Enter</kbd>
                                </dt>
                                <dd>{t('atalhos.registrar')}</dd>
                            </div>
                            <div><dt><kbd className="atalho-tecla">Esc</kbd></dt><dd>{t('atalhos.fechar')}</dd></div>
                        </dl>
                    </div>
                    <div className="bg-surface-white border border-line rounded-lg py-6 px-6.5 flex flex-col min-w-0 baixa-1024:py-4 baixa-1024:px-5 max-640:p-4.5 sobre-card-sistema">
                        <div className="sobre-card-header">
                            <span className="sobre-card-icon text-muted"><Icone nome="info" /></span>
                            <div><h3>{t('shell.sistema')}</h3></div>
                        </div>
                        <div className="flex items-center gap-2.5 mb-2.5">
                            <span className="inline-flex items-center p-0 font-mono text-ink text-xs font-bold shrink-0 whitespace-nowrap" id="sobre-versao">{`v${APP_VERSION}`}</span>
                            {' '}
                            <span className="sobre-sistema-status">{t('shell.release_oficial')}</span>
                        </div>
                        <p className="sobre-sistema-desc">{t('shell.sistema_de_gestao_de_emprestimos_e_inven')}</p>
                        <details className="sobre-tecnologias">
                            <summary>{t('shell.tecnologias_utilizadas')}</summary>
                            <div className="sobre-tech-row" aria-label={t('shell.tecnologias_utilizadas')}>
                                {TECNOLOGIAS.map(([icone, nome]) => (
                                    <span key={icone} className="min-w-19 max-w-29 flex flex-col items-center gap-2 py-0.5 px-0 text-ink baixa-1024:min-w-17 max-640:min-w-17 max-640:max-w-22" title={nome}>
                                        <svg className="sobre-tech-icon" data-tech={icone} viewBox="0 0 24 24" aria-hidden="true"><use href={`/assets/tech-icons.svg#${icone}`} /></svg>
                                        <span className="sobre-tech-label">{nome}</span>
                                    </span>
                                ))}
                            </div>
                        </details>
                    </div>
                </div>
                <div className="sobre-hero">
                    <img src="/assets/img/eduAssets_laptop.webp" className="flex-none w-full max-w-100 h-auto baixa-1024:max-w-55 max-768:max-w-70" alt={t('shell.eduassets_2')} width="1200" height="768" />
                    <div className="sobre-textos">
                        <h3>{t('shell.gestao_de_equipamentos')}</h3>
                        <p>{t('shell.o_eduassets_nasceu_para_resolver_um_prob')}</p>
                        <p>{t('shell.o_sistema_foi_desenvolvido_para_digitali')}</p>
                    </div>
                </div>
                {/* Contacts, then the one action that leaves the app (the public website). */}
                <div className="justify-center flex self-center bg-surface-white border border-line rounded-lg py-5.5 px-6.5 w-fit flex-wrap items-center gap-3 baixa-1024:py-3 baixa-1024:px-5 max-640:w-full max-640:p-4">
                    <div className="sobre-footer-links">
                        <a href="mailto:dasilva-thiago@eduassets.tech" className="sobre-footer-link">
                            <span className="icon-badge icon-badge--sm icon-badge--neutral"><Icone nome="mail" /></span>
                            {' '}
                            <span>{t('contact.contato_geral')}</span>
                        </a>
                        {' '}
                        <a href="https://linkedin.com/in/thiagodsilva-dev" target="_blank" rel="noopener" className="sobre-footer-link">
                            <svg className="sobre-footer-svg" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.124 2.062 2.062 0 0 1 0 4.124zM7.119 20.452H3.554V9h3.565v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
                            </svg>
                            LinkedIn
                        </a>
                        {' '}
                        <a href="https://github.com/dasilva-thiago" target="_blank" rel="noopener" className="sobre-footer-link">
                            <svg className="sobre-footer-svg" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61-.546-1.387-1.333-1.756-1.333-1.756-1.089-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
                            </svg>
                            GitHub
                        </a>
                    </div>
                    <a href={URL_SITE[idioma]} className="btn btn-primary btn-sm py-2.25 px-4 rounded-md no-underline max-640:w-full max-640:justify-center" data-link-site="">
                        <Icone nome="open_in_new" />
                        {' '}
                        <span>{t('sobre.visitar_site')}</span>
                    </a>
                </div>
            </div>
        </>
    );
}

function Tile({ doc }: { doc: DocRegistryItem }) {
    return (
        <button type="button" className="sobre-doc-tile" onClick={() => abrirDocumentacao(doc.id)}>
            <span className={`sobre-doc-tile-icon sobre-doc-tile-icon-${doc.category === 'geral' ? 'primary' : 'secondary'}`} aria-hidden="true">
                <Icone nome={doc.icon} />
            </span>
            <span className="sobre-doc-tile-nome min-w-0 wrap-break-word text-sm font-semibold text-ink">{doc.title}</span>
        </button>
    );
}

function Documentos() {
    const docs = getAllDocuments();
    const tiles = (categoria: DocRegistryItem['category']) => docs.filter((d) => d.category === categoria).map((doc) => <Tile key={doc.id} doc={doc} />);
    return (
        <>
            <section className="flex flex-col gap-2.5" aria-labelledby="sobre-doc-grupo-geral">
                <h5 id="sobre-doc-grupo-geral" className="sobre-doc-grupo-titulo">{t('docs.categoria_geral')}</h5>
                <div className="sobre-doc-grupo-grid">{tiles('geral')}</div>
            </section>
            {/* F24: the school staff sees the everyday docs; the technical guides stay one click away, folded. */}
            <details className="flex flex-col gap-2.5 sobre-doc-grupo--tecnico">
                <summary className="sobre-doc-grupo-titulo">{t('docs.categoria_tecnica')}</summary>
                <div className="sobre-doc-grupo-grid">{tiles('tecnico')}</div>
            </details>
        </>
    );
}
