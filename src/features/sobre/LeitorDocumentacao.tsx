import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { getAllDocuments, loadDocument, preloadAllDocuments, searchDocuments, type LoadedDocument } from '../../core/docs/docsService.js';
import { iniciarScrollSpy, scrollParaSecao } from '../../core/docs/toc.js';
import { t } from '../../core/state/i18nStore.js';
import { showToast } from '../../core/ui/index.js';
import { cx } from '../../shared/react/classes.js';
import { useAssinatura, useEvento, useIdioma } from '../../shared/react/hooks.js';
import { Icone } from '../../shared/react/Icone.js';
import { BotaoFecharModal, Modal } from '../../shared/react/Modal.js';
import { abrirAjudaDaTela, abrirDocumentacao, fecharDocumentacao, getLeitor, subscribeLeitor } from './leitor.js';

const ID = 'modal-documentacao';

function copiarCodigo(e: MouseEvent): void {
    const botao = (e.target as HTMLElement).closest('.doc-code-copy-btn');
    if (!botao) return;
    navigator.clipboard.writeText(botao.closest('pre')?.querySelector('code')?.textContent ?? '')
        .then(() => showToast(t('docs.codigo_copiado'), 'success'))
        .catch(() => showToast(t('docs.nao_foi_possivel_copiar'), 'warning'));
}

/** Documentation dialog: list of documents, search, the document itself and its table of contents. */
export function LeitorDocumentacao() {
    const idioma = useIdioma();
    useAssinatura(subscribeLeitor);
    const { aberto, docId, secao, pedido } = getLeitor();
    const [doc, setDoc] = useState<LoadedDocument | null>(null);
    const [falhou, setFalhou] = useState(false);
    const [busca, setBusca] = useState('');
    const [secaoAtiva, setSecaoAtiva] = useState('');
    const corpo = useRef<HTMLDivElement>(null);

    // "Ajuda desta tela" buttons live in other panels too.
    useEvento<Event>(document, 'click', (e) => {
        if (!(e.target as HTMLElement).closest('[data-ajuda-tela]')) return;
        e.preventDefault();
        abrirAjudaDaTela();
    });

    useEffect(() => {
        if (!aberto) return undefined;
        let atual = true;
        preloadAllDocuments();
        setDoc(null);
        setFalhou(false);
        loadDocument(docId).then(
            (carregado) => { if (atual) setDoc(carregado); },
            (erro: unknown) => {
                if (!atual) return;
                setFalhou(true);
                showToast(erro instanceof Error ? erro.message : t('sobre.erro_carregar_documento'), 'error');
            }
        );
        return () => { atual = false; };
    }, [aberto, docId, idioma, pedido]);

    useEffect(() => {
        const el = corpo.current;
        if (!doc || !el) return undefined;
        el.closest('.doc-content')?.scrollTo(0, 0);
        setSecaoAtiva('');
        const parar = iniciarScrollSpy(el, doc.headings, setSecaoAtiva);
        // Sections are numbered the same in both languages ("5. Devoluções" / "5. Returns").
        const alvo = secao ? doc.headings.find((h) => h.nivel === 2 && h.texto.trim().startsWith(`${secao}.`)) : undefined;
        if (alvo) scrollParaSecao(el, alvo.id);
        return parar;
    // `secao` arrives together with the document that uses it.
    }, [doc]);

    return (
        <Modal id={ID} aberto={aberto} aoFechar={fecharDocumentacao} caixaClass="modal-box--lg">
            <div className="doc-header">
                <div className="modal-header-titles"><h3 id={`${ID}-titulo`}>{t('shell.central_documentacao')}</h3></div>
                <BotaoFecharModal aoFechar={fecharDocumentacao} />
            </div>
            <div className="doc-layout">
                <nav className="doc-sidebar">
                    {aberto && getAllDocuments().map((item) => (
                        <button key={item.id} type="button" className={cx('doc-sidebar-item', item.id === docId && 'active')} data-doc-id={item.id}
                            onClick={() => abrirDocumentacao(item.id)}>
                            <Icone nome={item.icon} />
                            <span className="doc-sidebar-item-label">{item.title}</span>
                        </button>
                    ))}
                </nav>
                <div className="doc-main">
                    <div className="doc-search-wrap">
                        <Icone nome="search" className="doc-search-icon" />
                        <input type="text" id="doc-search-input" name="doc-search-input" autoComplete="off" placeholder={t('shell.buscar_documentacao')}
                            value={busca} onChange={(e) => setBusca(e.target.value)} />
                        <div className="doc-search-results" style={{ display: busca.trim() ? 'block' : 'none' }}>
                            {busca.trim() && <Resultados busca={busca} aoAbrir={(id) => { setBusca(''); abrirDocumentacao(id); }} />}
                        </div>
                    </div>
                    <div className="doc-body-row">
                        <article className="doc-content">
                            <h2 id="doc-content-title">{doc?.meta.title}</h2>
                            {doc
                                ? <div key={doc.meta.id} id="doc-content-body" ref={corpo} onClick={copiarCodigo} dangerouslySetInnerHTML={{ __html: doc.html }} />
                                : <div id="doc-content-body">
                                    {falhou ? <div className="doc-error">{t('docs.nao_foi_possivel_carregar')}</div> : <div className="doc-loading">Carregando documento...</div>}
                                </div>}
                        </article>
                        <aside className="doc-toc-wrap">
                            {!!doc?.headings.length && (
                                <div className="doc-toc">
                                    <span className="doc-toc-title">{t('docs.nesta_pagina')}</span>
                                    {doc.headings.map((h) => (
                                        <a key={h.id} href={`#${h.id}`} className={cx('doc-toc-item', `doc-toc-item-${h.nivel}`, h.id === secaoAtiva && 'active')}
                                            onClick={(e) => { e.preventDefault(); if (corpo.current) scrollParaSecao(corpo.current, h.id); }}>
                                            {h.texto}
                                        </a>
                                    ))}
                                </div>
                            )}
                        </aside>
                    </div>
                    <div className="doc-footer">
                        {doc && (
                            <div className="doc-footer">
                                <span><strong>{t('docs.versao')}</strong>{` ${doc.meta.version}`}</span>
                                <span><strong>{t('docs.atualizado_em')}</strong>{` ${doc.meta.updatedAt}`}</span>
                                <span><strong>{t('docs.fonte')}</strong>{` ${doc.meta.file.split('/').pop()}`}</span>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </Modal>
    );
}

function Resultados({ busca, aoAbrir }: { busca: string; aoAbrir: (id: string) => void }) {
    const resultados = searchDocuments(busca);
    if (!resultados.length) return <div className="doc-search-empty">{t('docs.nenhum_resultado')}</div>;
    return resultados.map((r) => (
        <button key={r.doc.id} type="button" className="doc-search-result" onClick={() => aoAbrir(r.doc.id)}>
            <Icone nome={r.doc.icon} />
            <span className="doc-search-result-body">
                <span className="doc-search-result-title">{r.doc.title}</span>
                <span className="doc-search-result-snippet">{r.trecho}</span>
            </span>
        </button>
    ));
}
