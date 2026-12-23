import { useRef, useState, type FormEvent } from 'react';
import { isEquipe } from '../../core/auth/permissions.js';
import { getEquipamentos, subscribe as subscribeEquipamentos } from '../../core/state/equipamentoStore.js';
import { t, traduzirErro } from '../../core/state/i18nStore.js';
import { getLoadStatus, subscribeLoadStatus, tentarNovamente, type ChaveCarga } from '../../core/state/loadStatus.js';
import { showToast } from '../../core/ui/index.js';
import { sinalizarErroCampo } from '../../shared/forms/fieldErrors.js';
import { Botao } from '../../shared/react/Botao.js';
import { cx } from '../../shared/react/classes.js';
import { useAssinatura, useIdioma } from '../../shared/react/hooks.js';
import { Icone } from '../../shared/react/Icone.js';
import { CamposPeriodo } from './CamposPeriodo.js';
import { ListaEquipamentos } from './ListaEquipamentos.js';
import { periodoPadrao, textoIntervalo } from './periodo.js';
import { periodoDoRelatorio } from './relatorioUso.js';
import { exportarDados } from './service.js';

type Tipo = 'devolucoes' | 'equipamentos' | 'conferencias' | 'uso';

const TIPOS = [
    ['devolucoes', 'swap_horiz', 'shell.emprestimos_e_devolucoes', 'shell.exportar_desc_emprestimos'],
    ['equipamentos', 'devices', 'exportar.equipamentos', 'shell.exportar_desc_equipamentos'],
    ['conferencias', 'fact_check', 'exportar.conferencias', 'exportar.conferencias_desc'],
    ['uso', 'bar_chart', 'exportar.relatorio_uso', 'exportar.relatorio_uso_desc']
] as const;

const FORMATOS = [
    { id: 'csv', icone: 'csv', nome: 'CSV', ext: '.csv' },
    { id: 'excel', icone: 'table_chart', nome: 'Excel', ext: '.xlsx' },
    { id: 'pdf', icone: 'picture_as_pdf', nome: 'PDF', ext: '.pdf' }
];

export function ExportarPainel() {
    useIdioma();
    useAssinatura(subscribeEquipamentos, subscribeLoadStatus);
    const [tipoEscolhido, setTipo] = useState<Tipo>('devolucoes');
    const [formato, setFormato] = useState('csv');
    const [periodo, setPeriodo] = useState(periodoPadrao);
    const [desmarcados, setDesmarcados] = useState<ReadonlySet<string>>(new Set<string>());
    const [observacao, setObservacao] = useState('');
    const [gerando, setGerando] = useState(false);
    const lista = useRef<HTMLDivElement>(null);

    const equipamentos = getEquipamentos();
    const selecionados = equipamentos.map((e) => String(e.id)).filter((id) => !desmarcados.has(id));
    // Staff only: the API refuses guests and teachers. A choice left by someone who signed out falls back to the first type.
    const tipos = isEquipe() ? TIPOS : TIPOS.filter(([id]) => id !== 'uso' && id !== 'conferencias');
    const tipo = tipos.some(([id]) => id === tipoEscolhido) ? tipoEscolhido : 'devolucoes';
    const ehEquipamentos = tipo === 'equipamentos';
    const ehUso = tipo === 'uso';
    // The inventory file is made from these two lists: without them it would leave incomplete.
    const cargas: ChaveCarga[] = ehEquipamentos ? ['equipamentos', 'ocorrencias'] : [];
    const carregando = cargas.some((chave) => ['idle', 'carregando'].includes(getLoadStatus(chave).status));
    // The usage report has no CSV; the choice comes back with the other types.
    const formatos = ehUso ? FORMATOS.filter((f) => f.id !== 'csv') : FORMATOS;
    const formatoAtual = ehUso && formato === 'csv' ? 'pdf' : formato;
    const escolhido = FORMATOS.find((f) => f.id === formatoAtual)!;

    async function exportar(e: FormEvent): Promise<void> {
        e.preventDefault();
        const falhas = cargas.filter((chave) => getLoadStatus(chave).status === 'erro');
        if (falhas.length) {
            showToast(t('feedback.erro_exportar_dados'), 'error');
            falhas.forEach((chave) => { void tentarNovamente(chave); });
            return;
        }
        if (ehEquipamentos && !selecionados.length) {
            // Inline warning below the list (no toast); it goes away when the selection changes.
            sinalizarErroCampo(lista.current!, t('feedback.selecione_equipamento_exportar'), false);
            lista.current!.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
            return;
        }
        setGerando(true);
        try {
            await exportarDados({
                tipoDados: tipo,
                dataInicial: ehEquipamentos ? '' : periodo.inicial,
                dataFinal: ehEquipamentos ? '' : periodo.final,
                formato: formatoAtual,
                equipamentoIds: ehEquipamentos ? selecionados : [],
                observacao: observacao.trim()
            });
            showToast('Exportação gerada com sucesso', 'success');
        } catch (erro) {
            showToast(traduzirErro(erro, 'feedback.erro_exportar_dados'), 'error');
        } finally {
            setGerando(false);
        }
    }

    return (
        <>
            <h2 className="panel-title">
                <span className="icon-badge icon-badge--lg icon-badge--primary"><Icone nome="download" /></span>
                {` ${t('shell.exportar')}`}
            </h2>
            <p className="panel-subtitle">{t('shell.exportar_subtitulo')}</p>
            <div className="w-full max-w-page mt-6 mx-0 mb-0 min-w-0 box-border">
                <form id="form-exportar" className="exportar-layout" onSubmit={(e) => { void exportar(e); }}>
                    <div className="min-w-0 border border-line rounded-lg bg-surface">
                        <section className="exportar-passo" aria-labelledby="exportar-passo-dados">
                            <header className="exportar-passo-header">
                                <span className="font-mono text-sm text-brand-ink" aria-hidden="true">01</span>
                                <h3 className="m-0 text-base font-semibold text-ink" id="exportar-passo-dados">{t('shell.tipo_de_dados')}</h3>
                            </header>
                            <div className="grid grid-cols-2 gap-3 max-640:grid-cols-1">
                                {tipos.map(([id, icone, titulo, desc]) => (
                                    <button key={id} type="button" className={cx('exportar-tipo-card', tipo === id && 'active')}
                                        data-tipo={id} aria-pressed={tipo === id} onClick={() => setTipo(id)}>
                                        <span className="exportar-tipo-icon"><Icone nome={icone} /></span>
                                        <div className="flex flex-col gap-0.5 min-w-0 wrap-anywhere">
                                            <span className="exportar-tipo-titulo">{t(titulo)}</span>
                                            {' '}
                                            <span className="exportar-tipo-desc">{t(desc)}</span>
                                        </div>
                                        <Icone nome="check_circle" className="exportar-tipo-check" />
                                    </button>
                                ))}
                            </div>
                            <input type="hidden" id="tipo-dados" name="tipo-dados" value={tipo} readOnly />
                            <ListaEquipamentos equipamentos={equipamentos} desmarcados={desmarcados} aoMudar={setDesmarcados}
                                visivel={ehEquipamentos} refLista={lista} />
                        </section>
                        <section className="exportar-passo exportar-card-periodo" aria-labelledby="exportar-passo-periodo">
                            <header className="exportar-passo-header">
                                <span className="font-mono text-sm text-brand-ink" aria-hidden="true">02</span>
                                <h3 className="m-0 text-base font-semibold text-ink" id="exportar-passo-periodo">{t('shell.periodo')}</h3>
                                <p className="exportar-passo-desc" id="exportar-periodo-desc">
                                    {t(ehEquipamentos ? 'exportar.estado_atual_do_inventario' : 'shell.mes_atual_selecionado_por_padrao_ajuste_')}
                                </p>
                            </header>
                            {/* Equipamentos leaves in its current state: no date fields that filter nothing. */}
                            <div className={cx('form-row exportar-periodo-wrap', ehEquipamentos && 'hidden')} id="exportar-periodo-wrap">
                                <CamposPeriodo periodo={periodo} desativado={ehEquipamentos}
                                    aoMudar={(campo, valor) => setPeriodo((atual) => ({ ...atual, [campo]: valor }))} />
                            </div>
                        </section>
                        <section className="exportar-passo exportar-card-formato" aria-labelledby="exportar-passo-formato">
                            <header className="exportar-passo-header">
                                <span className="font-mono text-sm text-brand-ink" aria-hidden="true">03</span>
                                <h3 className="m-0 text-base font-semibold text-ink" id="exportar-passo-formato">{t('shell.formato_de_exportacao')}</h3>
                            </header>
                            <div className={cx('exportar-formato-opcoes', ehUso && 'exportar-formato-opcoes--dois')}>
                                {formatos.map(({ id, icone, nome, ext }) => (
                                    <button key={id} type="button" className={cx('exportar-formato-btn', formatoAtual === id && 'active')}
                                        data-formato={id} aria-pressed={formatoAtual === id} onClick={() => setFormato(id)}>
                                        <Icone nome={icone} />
                                        {' '}
                                        <span className="exportar-formato-nome">{nome}</span>
                                        {' '}
                                        <span className="exportar-formato-ext">{ext}</span>
                                    </button>
                                ))}
                            </div>
                            <input type="hidden" id="exportar-formato" name="exportar-formato" value={formatoAtual} readOnly />
                        </section>
                        <section className="exportar-passo exportar-card-observacao" aria-labelledby="exportar-passo-obs">
                            <header className="exportar-passo-header">
                                <span className="font-mono text-sm text-brand-ink" aria-hidden="true">04</span>
                                <h3 className="m-0 text-base font-semibold text-ink" id="exportar-passo-obs">
                                    {`${t('devolucao.resolver_nota')} `}
                                    <span className="form-label-optional">{t('shell.opcional')}</span>
                                </h3>
                                <p className="exportar-passo-desc">{t('shell.exportar_observacao_desc')}</p>
                            </header>
                            <div className="form-group form-group--flush">
                                <label htmlFor="exportar-observacao" className="visually-hidden">{t('devolucao.resolver_nota')}</label>
                                {' '}
                                <textarea id="exportar-observacao" name="exportar-observacao" rows={3}
                                    placeholder={t('shell.ex_relatorio_gerado_para_auditoria_trime')}
                                    value={observacao} onChange={(e) => setObservacao(e.target.value)} />
                            </div>
                        </section>
                    </div>
                    {/* The band panel is the focal point: the summary and the one action. */}
                    <aside className="sticky top-6 flex flex-col gap-4 min-w-0 p-6 border border-band-line rounded-lg bg-band text-band-text max-1100:static exportar-card-resumo" aria-labelledby="exportar-resumo-titulo">
                        <h3 className="m-0 text-lg font-semibold text-band-text" id="exportar-resumo-titulo">{t('shell.resumo_da_exportacao')}</h3>
                        <p className="-mt-3 mx-0 mb-0 text-sm text-band-muted">{t('shell.confira_antes_baixar')}</p>
                        <dl className="flex flex-col m-0">
                            <div className="exportar-resumo-item">
                                <dt>{t('shell.tipo_de_dados')}</dt>
                                <dd id="resumo-tipo">
                                    {ehEquipamentos
                                        ? `${t('exportar.equipamentos')} (${selecionados.length}/${equipamentos.length})`
                                        : t(ehUso ? 'exportar.relatorio_uso' : tipo === 'conferencias' ? 'exportar.conferencias' : 'exportar.emprestimos_e_devolucoes')}
                                </dd>
                            </div>
                            <div className="exportar-resumo-item">
                                <dt>{t('shell.periodo')}</dt>
                                {/* The inventory always goes out in its current state: dates do not filter equipment. */}
                                <dd id="resumo-periodo">{ehEquipamentos ? t('exportar.estado_atual_do_sistema') : textoIntervalo(ehUso ? periodoDoRelatorio(periodo) : periodo)}</dd>
                            </div>
                            <div className="exportar-resumo-item">
                                <dt>{t('shell.formato')}</dt>
                                <dd id="resumo-formato">{`${escolhido.nome} (${escolhido.ext})`}</dd>
                            </div>
                        </dl>
                        <Botao className="btn btn-primary exportar-resumo-btn" type="submit" carregando={gerando || carregando}>
                            <Icone nome="download" />
                            {` ${t('shell.exportar_dados')}`}
                        </Botao>
                    </aside>
                </form>
            </div>
        </>
    );
}
