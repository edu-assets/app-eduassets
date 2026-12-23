import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { ApiError } from '../../core/api/apiClient.js';
import { listarConferencias, registrarConferencia, type Conferencia as Registro } from '../../core/api/operacao.js';
import { isAdmin } from '../../core/auth/permissions.js';
import { getUsuario } from '../../core/state/authStore.js';
import { carregarEquipamentos, getEquipamentos } from '../../core/state/equipamentoStore.js';
import { t, traduzirErro } from '../../core/state/i18nStore.js';
import { getLoadStatus } from '../../core/state/loadStatus.js';
import { confirmarExclusao, showToast } from '../../core/ui/index.js';
import { formatarQuandoRelativo } from '../../core/utils/quandoRelativo.js';
import { Botao } from '../../shared/react/Botao.js';
import { cx } from '../../shared/react/classes.js';
import { Carga, ErroCarga, Esqueleto, EstadoVazio, IconeEquipamento } from '../../shared/react/estados.js';
import { Icone } from '../../shared/react/Icone.js';
import { guardarRascunho, lerRascunho, montarLinhas, temDiferenca, type LinhaConferencia, type Rascunho } from './contagem.js';
import { contagensEstoque } from './service.js';

type Etapa = 'historico' | 'contar' | 'revisar';

const plural = (n: number, um: string, varios: string): string => t(n === 1 ? um : varios).replace('{n}', String(n));

/** "Faltam 2" / "Sobra 1"; empty when the count matches. */
function textoDiferenca(contado: number, esperado: number): string {
    const n = Math.abs(contado - esperado);
    if (!n) return '';
    return contado < esperado ? plural(n, 'conferencia.falta', 'conferencia.faltam') : plural(n, 'conferencia.sobra', 'conferencia.sobram');
}

/** Shelf count (staff): count, review the differences, save; below it, the previous counts. The panel re-renders it with the stores. */
export function Conferencia() {
    const usuarioId = getUsuario()!.id;
    const [etapa, setEtapa] = useState<Etapa>('historico');
    const [rascunho, setRascunho] = useState<Rascunho>(() => lerRascunho(usuarioId));
    const [corrigir, setCorrigir] = useState<ReadonlySet<number>>(new Set());
    const [salvando, setSalvando] = useState(false);
    /** Each save shows the newest counts. */
    const [versao, setVersao] = useState(0);
    const titulo = useRef<HTMLHeadingElement>(null);

    const linhas = montarLinhas(getEquipamentos(), contagensEstoque(), rascunho);
    const contadas = linhas.filter((linha) => linha.contado !== null);
    const diferencas = contadas.filter(temDiferenca);

    const irPara = (nova: Etapa): void => {
        flushSync(() => setEtapa(nova));
        titulo.current?.focus();
    };

    const contar = (equipamentoId: number, esperado: number, contado: number | null): void => {
        const { [equipamentoId]: _, ...resto } = rascunho;
        const novo = contado === null ? resto : { ...rascunho, [equipamentoId]: { esperado, contado } };
        setRascunho(novo);
        guardarRascunho(usuarioId, novo);
    };

    const limpar = (): void => {
        setRascunho({});
        setCorrigir(new Set());
        guardarRascunho(usuarioId, {});
    };

    const descartar = async (): Promise<void> => {
        const sim = await confirmarExclusao({ titulo: t('conferencia.descartar_titulo'), mensagem: t('conferencia.descartar_mensagem'), chaveConfirmar: 'conferencia.descartar' });
        if (!sim) return;
        limpar();
        irPara('historico');
    };

    const salvar = async (): Promise<void> => {
        setSalvando(true);
        try {
            await registrarConferencia(contadas.map(({ equipamento, contado }) => ({
                equipamentoId: equipamento.id, esperado: equipamento.quantidadeDisponivel, contado: contado!, corrigir: corrigir.has(equipamento.id),
            })));
            limpar();
            setVersao((n) => n + 1);
            showToast(t('conferencia.salva'), 'success');
            irPara('historico');
            void carregarEquipamentos().catch(() => undefined);
        } catch (erro) {
            const payload = erro instanceof ApiError ? erro.payload : null;
            const mensagem = traduzirErro(erro, 'feedback.erro_salvar_registro');
            showToast(typeof payload?.modelo === 'string' ? `${payload.modelo}: ${mensagem}` : mensagem, 'error');
            if (payload?.erro === 'backend.conferencias.estoque_mudou') {
                // With the new quantities, the models that moved ask to be counted again.
                await carregarEquipamentos().catch(() => undefined);
                irPara('contar');
            }
        } finally {
            setSalvando(false);
        }
    };

    const topo = (texto: string, sub: string) => (
        <div className="min-w-0">
            <h3 className="conferencia-titulo" ref={titulo} tabIndex={-1}>{texto}</h3>
            <p className="conferencia-sub" id="conferencia-progresso">{sub}</p>
        </div>
    );
    const progresso = t('conferencia.progresso').replace('{n}', String(contadas.length)).replace('{total}', String(linhas.length));

    if (etapa === 'contar') {
        return (
            <Carga chave="equipamentos" linhas={6}>
                <Contar linhas={linhas} topo={topo(t('conferencia.conferir'), progresso)} aoContar={contar} />
                <div className="conferencia-acoes">
                    <button type="button" className="btn btn-neutral" onClick={() => irPara('historico')}>{t('conferencia.continuar_depois')}</button>
                    {Object.keys(rascunho).length > 0 && (
                        <button type="button" className="btn btn-danger" id="btn-conferencia-descartar" onClick={() => { void descartar(); }}>
                            <Icone nome="delete" />{` ${t('conferencia.descartar')}`}
                        </button>
                    )}
                    <button type="button" className="btn btn-primary" id="btn-conferencia-revisar" disabled={!contadas.length} onClick={() => irPara('revisar')}>
                        {t('conferencia.revisar')}
                    </button>
                </div>
            </Carga>
        );
    }

    if (etapa === 'revisar') {
        const iguais = contadas.length - diferencas.length;
        return (
            <>
                <div className="conferencia-topo">{topo(t('conferencia.revisar'), plural(iguais, 'conferencia.confere_um', 'conferencia.conferem'))}</div>
                {!diferencas.length
                    ? <EstadoVazio className="estado-vazio-resultados" ilustracao="tudoCerto" pequena titulo={t('conferencia.sem_diferencas')} />
                    : (
                        <div className="cadastro-modal-list" id="conferencia-diferencas">
                            {diferencas.map((linha) => (
                                <Diferenca key={linha.equipamento.id} linha={linha} corrigir={corrigir.has(linha.equipamento.id)}
                                    aoMudar={(sim) => setCorrigir((atual) => {
                                        const novo = new Set(atual);
                                        if (sim) novo.add(linha.equipamento.id); else novo.delete(linha.equipamento.id);
                                        return novo;
                                    })} />
                            ))}
                        </div>
                    )}
                <div className="conferencia-acoes">
                    <button type="button" className="btn btn-neutral" onClick={() => irPara('contar')}><Icone nome="arrow_back" />{` ${t('conferencia.voltar')}`}</button>
                    <Botao className="btn btn-success" id="btn-conferencia-salvar" carregando={salvando} disabled={!contadas.length} onClick={() => { void salvar(); }}>
                        <Icone nome="save" />{` ${t('conferencia.salvar')}`}
                    </Botao>
                </div>
            </>
        );
    }

    const emAndamento = Object.keys(rascunho).length > 0;
    return (
        <>
            <div className="conferencia-topo">
                {topo(t('conferencia.titulo'), emAndamento ? progresso : t('conferencia.descricao'))}
                <button type="button" className="btn btn-primary" id="btn-conferir" onClick={() => irPara('contar')}>
                    <Icone nome="fact_check" />{` ${t(emAndamento ? 'conferencia.continuar' : 'conferencia.conferir')}`}
                </button>
            </div>
            <Anteriores key={versao} />
        </>
    );
}

function Contar({ linhas, topo, aoContar }: { linhas: LinhaConferencia[]; topo: ReactNode; aoContar: (id: number, esperado: number, contado: number | null) => void }) {
    const [categoria, setCategoria] = useState('');
    const categorias = [...new Set(linhas.map((linha) => linha.equipamento.categoria?.nome ?? ''))].filter(Boolean).sort((a, b) => a.localeCompare(b));
    const visiveis = categoria ? linhas.filter((linha) => linha.equipamento.categoria?.nome === categoria) : linhas;

    /** Enter goes to the next model, like the "next" key of a phone keyboard. */
    const proximo = (e: KeyboardEvent<HTMLInputElement>): void => {
        if (e.key !== 'Enter') return;
        const campos = [...e.currentTarget.closest('.conferencia-lista')!.querySelectorAll('input')];
        campos[campos.indexOf(e.currentTarget) + 1]?.focus();
    };

    return (
        <>
            <div className="conferencia-topo">
                {topo}
                <div className="form-group form-group--flush conferencia-categoria">
                    <label htmlFor="conferencia-categoria" className="visually-hidden">{t('cadastros.campo_categoria')}</label>
                    <select id="conferencia-categoria" value={categoria} onChange={(e) => setCategoria(e.target.value)}>
                        <option value="">{t('conferencia.todas_categorias')}</option>
                        {categorias.map((nome) => <option key={nome} value={nome}>{nome}</option>)}
                    </select>
                </div>
            </div>
            <div className="cadastro-modal-list conferencia-lista">
                {visiveis.map((linha) => {
                    const { equipamento, contado, mudou, fora } = linha;
                    const { id, modelo, quantidadeDisponivel: esperado } = equipamento;
                    const diferenca = contado === null ? '' : textoDiferenca(contado, esperado);
                    const foraTexto = [
                        fora.emprestado && plural(fora.emprestado, 'conferencia.emprestado', 'conferencia.emprestados'),
                        fora.manutencao && t('conferencia.em_manutencao').replace('{n}', String(fora.manutencao)),
                        fora.quebrado && plural(fora.quebrado, 'conferencia.quebrado', 'conferencia.quebrados'),
                    ].filter(Boolean).join(' · ');
                    return (
                        <div key={id} className="cadastro-modal-item conferencia-linha" data-equipamento-id={id}>
                            <IconeEquipamento categoria={equipamento.categoria?.nome} className="conferencia-icone" />
                            <label className="conferencia-texto" htmlFor={`conferencia-${id}`}>
                                <span className="cadastro-registro-titulo">{modelo}</span>
                                <span className="conferencia-esperado">{t('conferencia.no_sistema').replace('{n}', String(esperado))}</span>
                            </label>
                            <input type="text" inputMode="numeric" enterKeyHint="next" autoComplete="off" maxLength={6} className="conferencia-campo" id={`conferencia-${id}`}
                                value={contado ?? ''} aria-describedby={`conferencia-${id}-situacao`} onKeyDown={proximo}
                                onChange={(e) => {
                                    const digitos = e.target.value.replace(/\D/g, '');
                                    aoContar(id, esperado, digitos ? Number(digitos) : null);
                                }} />
                            <button type="button" className={cx('conferencia-confere', contado === esperado && 'active')} aria-pressed={contado === esperado}
                                aria-label={`${t('conferencia.confere')}: ${modelo}`} title={t('conferencia.confere')}
                                onClick={() => aoContar(id, esperado, contado === esperado ? null : esperado)}>
                                <Icone nome="check" />
                            </button>
                            {foraTexto && <span className="cadastro-registro-sub conferencia-fora">{foraTexto}</span>}
                            <span className="conferencia-situacao" id={`conferencia-${id}-situacao`} role="status">
                                {mudou ? <><Icone nome="warning" />{t('conferencia.mudou')}</> : diferenca && <><Icone nome="warning" />{diferenca}</>}
                            </span>
                        </div>
                    );
                })}
            </div>
        </>
    );
}

function Diferenca({ linha, corrigir, aoMudar }: { linha: LinhaConferencia; corrigir: boolean; aoMudar: (corrigir: boolean) => void }) {
    const { equipamento, contado, naoFecha, totalCerto } = linha;
    const { id, modelo, quantidadeTotal: total, quantidadeDisponivel: esperado } = equipamento;
    // Loans and occurrences tell the right total: without them there is nothing safe to offer.
    const pronto = getLoadStatus('emprestimos').status === 'pronto' && getLoadStatus('ocorrencias').status === 'pronto';
    return (
        <div className="cadastro-registro cadastro-modal-item conferencia-diferenca" data-equipamento-id={id}>
            <IconeEquipamento categoria={equipamento.categoria?.nome} className="conferencia-icone" />
            <div className="flex flex-col gap-0.75 min-w-0">
                <span className="cadastro-registro-titulo">{modelo}</span>
                <span className="conferencia-situacao">
                    <Icone nome="warning" />{textoDiferenca(contado!, esperado) || t('conferencia.nao_fecha')}
                </span>
                <span className="cadastro-registro-sub">
                    {contado === esperado && naoFecha
                        ? t('conferencia.soma').replace('{total}', String(total)).replace('{soma}', String(totalCerto))
                        : t('conferencia.esperado_contado').replace('{esperado}', String(esperado)).replace('{contado}', String(contado))}
                </span>
            </div>
            {isAdmin() && pronto && (
                <label className="conferencia-corrigir">
                    <input type="checkbox" checked={corrigir} onChange={(e) => aoMudar(e.target.checked)} />
                    <span>{total === totalCerto ? t('conferencia.corrigir_prateleira') : t('conferencia.corrigir').replace('{de}', String(total)).replace('{para}', String(totalCerto))}</span>
                </label>
            )}
        </div>
    );
}

/** Previous counts, newest first. */
function Anteriores() {
    const [pagina, setPagina] = useState<{ itens: Registro[]; proximo: number | null } | null>(null);
    const [erro, setErro] = useState(false);
    const [mais, setMais] = useState(false);
    const montado = useRef(true);

    const carregar = async (cursor: number | null): Promise<void> => {
        setErro(false);
        setMais(cursor !== null);
        try {
            const { itens, proximoCursor } = await listarConferencias(cursor);
            if (montado.current) setPagina((p) => ({ itens: [...(cursor ? p?.itens ?? [] : []), ...itens], proximo: proximoCursor }));
        } catch (e) {
            if (!montado.current) return;
            if (cursor) showToast(traduzirErro(e, 'cadastros.erro_carregar_registros'), 'error');
            else setErro(true);
        } finally {
            if (montado.current) setMais(false);
        }
    };
    useEffect(() => {
        montado.current = true;
        void carregar(null);
        return () => { montado.current = false; };
    }, []);

    if (erro) return <ErroCarga aoTentar={() => { void carregar(null); }} />;
    if (!pagina) return <Esqueleto linhas={4} />;
    if (!pagina.itens.length) return <EstadoVazio className="estado-vazio-resultados" ilustracao="semEquipamentos" pequena titulo={t('conferencia.vazio')} />;
    return (
        <>
            <div className="cadastro-modal-list" id="conferencias-anteriores">
                {pagina.itens.map(({ id, criadoEm, criadoPor, itens }) => {
                    const diferentes = itens.filter((item) => item.contado !== item.esperado || item.totalAntes !== item.totalDepois);
                    return (
                        <div key={id} className="cadastro-registro cadastro-modal-item atividade-linha" data-conferencia-id={id}>
                            <span className={cx('cadastro-registro-midia icon-badge icon-badge--md', diferentes.length ? 'icon-badge--warning' : 'icon-badge--success')}>
                                <Icone nome={diferentes.length ? 'warning' : 'check_circle'} />
                            </span>
                            <div className="flex flex-col gap-0.75 min-w-0">
                                <span className="cadastro-registro-titulo">
                                    {diferentes.length ? plural(diferentes.length, 'conferencia.diferenca', 'conferencia.diferencas') : t('conferencia.sem_diferencas')}
                                </span>
                                <span className="cadastro-registro-sub">{plural(itens.length, 'conferencia.modelo', 'conferencia.modelos')}</span>
                                {diferentes.map((item) => (
                                    <span key={item.equipamentoId} className="cadastro-registro-sub">
                                        {`${item.modelo}: ${[
                                            t('conferencia.esperado_contado').replace('{esperado}', String(item.esperado)).replace('{contado}', String(item.contado)),
                                            item.totalDepois !== null && item.totalDepois !== item.totalAntes
                                                && t('conferencia.total_corrigido').replace('{de}', String(item.totalAntes)).replace('{para}', String(item.totalDepois)),
                                        ].filter(Boolean).join(' · ')}`}
                                    </span>
                                ))}
                            </div>
                            <span className="atividade-autor">
                                <span className="atividade-autor-nome">{criadoPor?.nome ?? '—'}</span>
                                <time dateTime={criadoEm}>{formatarQuandoRelativo(criadoEm)}</time>
                            </span>
                        </div>
                    );
                })}
            </div>
            {pagina.proximo && (
                <Botao className="btn btn-neutral btn-sm atividade-mais" id="btn-conferencias-mais" carregando={mais} onClick={() => { void carregar(pagina.proximo); }}>
                    {t('dashboard.historico_carregar_mais')}
                </Botao>
            )}
        </>
    );
}
