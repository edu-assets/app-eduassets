import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { bloquearSeConvidado } from '../../core/auth/guestGate.js';
import { t } from '../../core/state/i18nStore.js';
import { getOcorrenciasPorTipo, subscribe as subscribeOcorrencias } from '../../core/state/ocorrenciasStore.js';
import { aoTrocarSessao } from '../../core/state/sessionChange.js';
import { propsAba, teclasDasAbas } from '../../shared/react/abas.js';
import { cx } from '../../shared/react/classes.js';
import { useAssinatura, useEstadoCarga, useEvento, useIdioma } from '../../shared/react/hooks.js';
import { Icone } from '../../shared/react/Icone.js';
import { BarraLote, useSelecaoLote } from '../../shared/react/selecaoLote.js';
import { excluirComConfirmacao, resolverEmLote } from './acoes.js';
import { ABAS, TIPOS, podeResolver, type Tipo } from './constantes.js';
import { FORMULARIO_INICIAL, formularioEdicao, formularioNovo } from './formulario.js';
import { focarPrimeiroItem, teclasDoMenu } from './menus.js';
import { RegistroModal } from './RegistroModal.js';
import { AbaRegistros, type Acao } from './Registros.js';
import { EVENTO_REGISTRAR_OCORRENCIA, type RegistrarOcorrenciaDetalhe } from './registrarOcorrencia.js';
import { RESOLUCAO_INICIAL, ResolverModal } from './ResolverModal.js';
import { filtrarOcorrencias } from './service.js';
import type { OcorrenciaUI } from '../../types/index.js';

const TIPOS_NOVOS: Tipo[] = ['observacao', 'manutencao', 'quebrado'];

export function ControlePainel() {
    useIdioma();
    useAssinatura(subscribeOcorrencias);
    const carga = useEstadoCarga('ocorrencias');
    const [aba, setAba] = useState<Tipo>('observacao');
    const [busca, setBusca] = useState('');
    const [selecionada, setSelecionada] = useState<number | null>(null);
    const [menuNovo, setMenuNovo] = useState(false);
    const [menuLinha, setMenuLinha] = useState<number | null>(null);
    const [formulario, setFormulario] = useState(FORMULARIO_INICIAL);
    const [resolucao, setResolucao] = useState(RESOLUCAO_INICIAL);
    const container = useRef<HTMLDivElement>(null);
    const btnNovo = useRef<HTMLButtonElement>(null);
    const listaNovo = useRef<HTMLDivElement>(null);

    const semDados = carga === 'carregando' || carga === 'erro';
    // A busca filtra as quatro listas no cliente.
    const listas = Object.fromEntries(TIPOS.map((tipo) => [tipo, semDados ? [] : filtrarOcorrencias(getOcorrenciasPorTipo(tipo), busca)])) as Record<Tipo, OcorrenciaUI[]>;
    const visivel = (id: number): boolean => TIPOS.some((tipo) => listas[tipo].some((o) => o.id === id));
    // A row that left the lists loses its selection and its menu.
    if (selecionada !== null && !visivel(selecionada)) setSelecionada(null);
    if (menuLinha !== null && !visivel(menuLinha)) setMenuLinha(null);
    const lote = useSelecaoLote(TIPOS.filter(podeResolver).flatMap((tipo) => listas[tipo].map((o) => o.id)));
    const total = listas[aba].length;

    // Some ao trocar de sessão (PC compartilhado).
    useEffect(() => aoTrocarSessao(() => setBusca('')), []);

    // F47: the type of the last record is the likely choice: it is marked and takes the focus.
    useEffect(() => {
        if (!menuNovo) return;
        const sugerida = listaNovo.current!.querySelector<HTMLElement>('.is-sugerida');
        if (sugerida) sugerida.focus();
        else focarPrimeiroItem(listaNovo.current!);
    }, [menuNovo]);

    useEvento<KeyboardEvent>(document, 'keydown', (e) => {
        const menu = container.current?.querySelector<HTMLElement>('.novo-registro-menu.active, .registros-row-menu.active');
        if (menu) teclasDoMenu(e, menu, () => flushSync(() => (menu === listaNovo.current ? setMenuNovo(false) : setMenuLinha(null))));
    });

    useEvento<MouseEvent>(document, 'click', (e) => {
        const alvo = e.target as Node;
        if (!listaNovo.current?.contains(alvo) && alvo !== btnNovo.current) setMenuNovo(false);
        setMenuLinha(null);
    });

    useEvento<CustomEvent<RegistrarOcorrenciaDetalhe>>(document, EVENTO_REGISTRAR_OCORRENCIA, (e) => {
        const { tipo, equipamentoId } = e.detail;
        // Open before the dispatch returns, so the caller finds the dialog on screen.
        flushSync(() => setFormulario((f) => formularioNovo(f, tipo as Tipo, equipamentoId)));
    });

    const abrirAba = (tipo: Tipo): void => {
        setAba(tipo);
        setSelecionada(null);
        setMenuLinha(null);
    };

    const escolher = (acao: Acao, registro: OcorrenciaUI): void => {
        setMenuLinha(null);
        if (acao === 'excluir') {
            void excluirComConfirmacao(registro, () => setSelecionada((id) => (id === registro.id ? null : id)));
            return;
        }
        if (bloquearSeConvidado()) return;
        setSelecionada(registro.id);
        if (acao === 'resolver') setResolucao({ aberto: true, registro, medidas: '' });
        else setFormulario((f) => formularioEdicao(f, registro.tipo as Tipo, registro));
    };

    return (
        <>
            <h2 className="panel-title">
                <span className="icon-badge icon-badge--lg icon-badge--primary"><Icone nome="inventory" /></span>
                {` ${t('inicio.resumo_ocorrencias')}`}
            </h2>
            <p className="panel-subtitle">{t('shell.gerenciamento_e_registro_de_aparelhos_el')}</p>
            <RegistroModal valor={formulario} aoMudar={setFormulario} />
            <ResolverModal valor={resolucao} aoMudar={setResolucao} />
            <div className="w-full max-w-page mt-6 mx-0 mb-0 flex flex-col gap-6 baixa-1024:mt-1 baixa-1024:gap-2">
                <div className="w-full flex flex-col border border-line bg-surface rounded-lg p-6 baixa-1024:py-3 baixa-1024:px-4 max-640:py-4 max-640:px-3.5" ref={container}>
                    <div className="controle-registros-header-row">
                        <div className="controle-registros-toolbar">
                            <div className="relative">
                                <button className="btn btn-primary btn-sm" id="btn-novo-registro" data-requires-auth="" type="button" ref={btnNovo}
                                    aria-haspopup="menu" aria-expanded={menuNovo} aria-controls="novo-registro-menu"
                                    onClick={(e) => { e.stopPropagation(); if (!bloquearSeConvidado()) setMenuNovo(!menuNovo); }}>
                                    <Icone nome="add" />
                                    {` ${t('controle.registrar_ocorrencia')} `}
                                    <Icone nome="expand_more" className="novo-registro-seta" />
                                </button>
                                <div className={cx('novo-registro-menu', menuNovo && 'active')} id="novo-registro-menu" role="menu" ref={listaNovo}>
                                    {TIPOS_NOVOS.map((tipo) => (
                                        <button key={tipo} type="button" role="menuitem" data-tipo={tipo}
                                            className={cx('novo-registro-opcao', formulario.tipo === tipo && 'is-sugerida')}
                                            onClick={() => { setMenuNovo(false); setFormulario((f) => formularioNovo(f, tipo)); }}>
                                            {t(ABAS[tipo].rotulo)}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="controle-tabs-row">
                        <div className="controle-tabs" role="tablist" onKeyDown={teclasDasAbas}>
                            {TIPOS.map((tipo) => (
                                <button key={tipo} {...propsAba(aba === tipo)} className={cx('controle-tab-link', aba === tipo && 'active')} id={`controle-tab-btn-${tipo}`}
                                    aria-controls={`tab-${tipo}`} data-controle-tab={tipo} onClick={() => abrirAba(tipo)}>
                                    <Icone nome={ABAS[tipo].icone} />
                                    {tipo === 'resolvidos' ? t(ABAS[tipo].rotulo) : `${t(ABAS[tipo].rotulo)} `}
                                    {tipo !== 'resolvidos' && (
                                        <span className="controle-tab-contagem">(<span id={`contagem-${tipo}`}>{semDados ? '—' : listas[tipo].length}</span>)</span>
                                    )}
                                </button>
                            ))}
                        </div>
                        <div className="controle-tabs-ferramentas">
                            <div className="controle-busca-wrap">
                                <Icone nome="search" />
                                {' '}
                                <input type="text" placeholder={t('shell.buscar_registros')} aria-label={t('shell.buscar_registros')} id="controle-busca" name="controle-busca"
                                    autoComplete="off" aria-keyshortcuts="/" value={busca} onChange={(e) => setBusca(e.target.value)} />
                                {' '}
                                <kbd className="atalho-dica" aria-hidden="true">/</kbd>
                            </div>
                        </div>
                    </div>
                    {TIPOS.map((tipo) => (
                        <AbaRegistros key={tipo} tipo={tipo} ativa={aba === tipo} registros={listas[tipo]} selecionada={selecionada} menuAberto={menuLinha} lote={lote}
                            aoAlternarMenu={(id) => setMenuLinha((aberto) => (aberto === id ? null : id))} aoEscolher={escolher} />
                    ))}
                    {/* With no rows the empty state already says so; the count line stays blank instead of repeating it. */}
                    <div className="flex items-center justify-between mt-4 baixa-1024:mt-2">
                        <span className="controle-paginacao-texto" id="controle-paginacao-texto">
                            {total > 0 && t('controle.mostrando_registros').replace(/\{total\}/g, String(total))}
                        </span>
                    </div>
                    <BarraLote selecao={lote} rotulo="lote.resolver" icone="task_alt" aoExecutar={resolverEmLote} />
                </div>
            </div>
        </>
    );
}
