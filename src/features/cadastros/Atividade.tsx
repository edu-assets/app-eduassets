import { useEffect, useRef, useState } from 'react';
import { listarAuditoria, type EntidadeAuditoria, type RegistroAuditoria } from '../../core/api/consultas.js';
import { listarUsuarios } from '../../core/api/usuarios.js';
import { t, traduzirErro } from '../../core/state/i18nStore.js';
import { formatarQuandoRelativo } from '../../core/utils/quandoRelativo.js';
import { showToast } from '../../core/ui/index.js';
import { Botao } from '../../shared/react/Botao.js';
import { ErroCarga, Esqueleto, SemResultados } from '../../shared/react/estados.js';
import { Icone } from '../../shared/react/Icone.js';
import { intervaloDoPeriodo, PERIODO_CHIPS, type PeriodoHistorico } from '../dashboard/filtros.js';
import { descreverAtividade, ENTIDADES, type NomesAtividade } from './descreverAtividade.js';
import type { Usuario } from '../../types/index.js';

interface Pagina {
    itens: RegistroAuditoria[];
    nomes: NomesAtividade;
    proximo: number | null;
}

/** Local day limits of the period chips, as the instants the API filters by. */
function limites(periodo: PeriodoHistorico): { de?: string; ate?: string } {
    const { de, ate } = intervaloDoPeriodo(periodo);
    return { de: de && new Date(`${de}T00:00:00`).toISOString(), ate: ate && new Date(`${ate}T23:59:59.999`).toISOString() };
}

const juntarNomes = (a: NomesAtividade, b: NomesAtividade): NomesAtividade =>
    Object.fromEntries(ENTIDADES.map(({ valor }) => [valor, { ...a[valor], ...b[valor] }])) as NomesAtividade;

/** Who did what and when, newest first (administrators). */
export function Atividade() {
    const [entidade, setEntidade] = useState<EntidadeAuditoria | ''>('');
    const [ator, setAtor] = useState('');
    const [periodo, setPeriodo] = useState<PeriodoHistorico>('tudo');
    const [pessoas, setPessoas] = useState<Usuario[]>([]);
    const [pagina, setPagina] = useState<Pagina | null>(null);
    const [erro, setErro] = useState(false);
    const [mais, setMais] = useState(false);
    const [tentativa, setTentativa] = useState(0);
    /** The latest filter load: an answer to an older one is dropped. */
    const pedido = useRef(0);

    const buscar = (cursor: number | null) =>
        listarAuditoria({ entidade: entidade || undefined, ator: ator ? Number(ator) : undefined, ...limites(periodo) }, cursor);

    // The person filter is optional: without the list, the other filters still work.
    useEffect(() => { listarUsuarios().then(setPessoas).catch(() => undefined); }, []);

    useEffect(() => {
        const atual = ++pedido.current;
        setErro(false);
        setMais(false);
        setPagina(null);
        buscar(null)
            .then((r) => { if (pedido.current === atual) setPagina({ itens: r.itens, nomes: r.nomes, proximo: r.proximoCursor }); })
            .catch(() => { if (pedido.current === atual) setErro(true); });
        return () => { pedido.current++; };
    }, [entidade, ator, periodo, tentativa]);

    const carregarMais = async (): Promise<void> => {
        if (!pagina?.proximo || mais) return;
        const atual = pedido.current;
        setMais(true);
        try {
            const r = await buscar(pagina.proximo);
            if (pedido.current === atual) setPagina({ itens: [...pagina.itens, ...r.itens], nomes: juntarNomes(pagina.nomes, r.nomes), proximo: r.proximoCursor });
        } catch (e) {
            if (pedido.current === atual) showToast(traduzirErro(e, 'cadastros.erro_carregar_registros'), 'error');
        } finally {
            if (pedido.current === atual) setMais(false);
        }
    };

    const limpar = (): void => { setEntidade(''); setAtor(''); setPeriodo('tudo'); };

    return (
        <>
            <div className="modal-fields atividade-filtros" role="group" aria-label={t('atividade.filtros')}>
                <div className="form-group">
                    <label htmlFor="atividade-tipo">{t('controle.tipo')}</label>
                    <select id="atividade-tipo" value={entidade} onChange={(e) => setEntidade(e.target.value as EntidadeAuditoria | '')}>
                        <option value="">{t('atividade.todos_os_tipos')}</option>
                        {ENTIDADES.map(({ valor, rotulo }) => <option key={valor} value={valor}>{t(rotulo)}</option>)}
                    </select>
                </div>
                <div className="form-group">
                    <label htmlFor="atividade-pessoa">{t('atividade.quem')}</label>
                    <select id="atividade-pessoa" value={ator} onChange={(e) => setAtor(e.target.value)}>
                        <option value="">{t('dashboard.filtro_todos')}</option>
                        {pessoas.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                    </select>
                </div>
                <div className="form-group">
                    <label htmlFor="atividade-periodo">{t('shell.periodo')}</label>
                    <select id="atividade-periodo" value={periodo} onChange={(e) => setPeriodo(e.target.value as PeriodoHistorico)}>
                        {[...PERIODO_CHIPS].reverse().map(({ valor, chave }) => <option key={valor} value={valor}>{t(chave)}</option>)}
                    </select>
                </div>
            </div>
            <div className="cadastro-modal-list" id="atividade-lista" aria-busy={(!pagina && !erro) || undefined}>
                {erro ? <ErroCarga aoTentar={() => setTentativa((n) => n + 1)} />
                    : !pagina ? <Esqueleto linhas={5} />
                    : pagina.itens.length ? pagina.itens.map((r) => <Linha key={r.id} registro={r} nomes={pagina.nomes} />)
                    : entidade || ator || periodo !== 'tudo' ? <SemResultados className="cadastro-modal-empty" limpar="filtros" aoLimpar={limpar} />
                    : <div className="cadastro-modal-empty">{t('atividade.vazio')}</div>}
            </div>
            {pagina?.proximo && (
                <Botao className="btn btn-neutral btn-sm atividade-mais" id="btn-atividade-mais" carregando={mais} onClick={() => { void carregarMais(); }}>
                    {t('dashboard.historico_carregar_mais')}
                </Botao>
            )}
        </>
    );
}

function Linha({ registro, nomes }: { registro: RegistroAuditoria; nomes: NomesAtividade }) {
    const { titulo, nome, linhas } = descreverAtividade(registro, nomes);
    return (
        <div className="cadastro-registro cadastro-modal-item atividade-linha" data-atividade-id={registro.id}>
            <span className="cadastro-registro-midia icon-badge icon-badge--md icon-badge--neutral">
                <Icone nome={ENTIDADES.find((e) => e.valor === registro.entidade)?.icone ?? 'history'} />
            </span>
            <div className="flex flex-col gap-0.75 min-w-0">
                <span className="cadastro-registro-titulo">{titulo}</span>
                {nome && <span className="cadastro-registro-sub">{nome}</span>}
                {linhas.map((linha) => <span key={linha} className="cadastro-registro-sub text-muted">{linha}</span>)}
            </div>
            <span className="atividade-autor">
                <span className="atividade-autor-nome">{registro.ator.nome}</span>
                <time dateTime={registro.criadoEm}>{formatarQuandoRelativo(registro.criadoEm)}</time>
            </span>
        </div>
    );
}
