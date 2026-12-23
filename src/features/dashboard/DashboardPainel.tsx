import { useEffect, useRef, useState } from 'react';
import { isEquipe } from '../../core/auth/permissions.js';
import { showToast } from '../../core/ui/index.js';
import { getUsuario, isAutenticado, subscribe as subscribeAuth } from '../../core/state/authStore.js';
import { getEquipamentos, subscribe as subscribeEquipamentos } from '../../core/state/equipamentoStore.js';
import { getLoadStatus, subscribeLoadStatus } from '../../core/state/loadStatus.js';
import {
    definirFiltrosHistorico,
    getHistorico,
    limparFiltrosHistorico,
    subscribe as subscribeLoans,
    subscribeHistorico
} from '../../core/state/loanStore.js';
import { subscribe as subscribeOcorrencias } from '../../core/state/ocorrenciasStore.js';
import { aoTrocarSessao } from '../../core/state/sessionChange.js';
import { t } from '../../core/state/i18nStore.js';
import { CONTADOR_INDISPONIVEL, semDadosProntos } from '../../shared/components/loadState.js';
import { propsAba, teclasDasAbas } from '../../shared/react/abas.js';
import { cx } from '../../shared/react/classes.js';
import { Carga } from '../../shared/react/estados.js';
import { useAssinatura, useIdioma } from '../../shared/react/hooks.js';
import { Icone } from '../../shared/react/Icone.js';
import { Conferencia } from './Conferencia.js';
import { Estoque } from './Estoque.js';
import { Historico } from './Historico.js';
import { Inspetor, type Inspecao } from './Inspetor.js';
import { calcularResumo, exportarEstoqueCsv, filtrarEquipamentos, filtrarHistorico } from './service.js';

/** Atraso da busca no servidor enquanto o usuário digita (autenticado). */
const ATRASO_BUSCA_HISTORICO_MS = 300;

const ABAS = [
    { aba: 'estoque', icone: 'inventory_2', rotulo: 'inicio.resumo_estoque' },
    { aba: 'historico', icone: 'history', rotulo: 'dashboard.aba_historico' },
    { aba: 'conferencia', icone: 'fact_check', rotulo: 'conferencia.titulo' }
] as const;

const CARTOES = [
    { campo: 'total', tom: 'info', icone: 'devices', rotulo: 'shell.total_de_equipamentos' },
    { campo: 'disponivel', tom: 'success', icone: 'check_circle', rotulo: 'inicio.resumo_disponiveis' },
    { campo: 'emprestado', tom: 'warning', icone: 'schedule', rotulo: 'dashboard.emprestados' },
    { campo: 'manutencao', tom: 'secondary', icone: 'build', rotulo: 'inicio.linha_manutencao' },
    { campo: 'quebrado', tom: 'error', icone: 'warning', rotulo: 'inicio.linha_quebrados' }
] as const;

export function DashboardPainel() {
    useIdioma();
    useAssinatura(subscribeAuth, subscribeEquipamentos, subscribeLoans, subscribeHistorico, subscribeOcorrencias, subscribeLoadStatus);
    const [abaEscolhida, setAba] = useState<(typeof ABAS)[number]['aba']>('estoque');
    // Counting is for staff: the tab goes away with the session that opened it.
    const equipe = isEquipe();
    const aba = abaEscolhida === 'conferencia' && !equipe ? 'estoque' : abaEscolhida;
    const [termo, setTermo] = useState('');
    const [inspecao, setInspecao] = useState<Inspecao | null>(null);
    const timerBusca = useRef<ReturnType<typeof setTimeout>>(undefined);

    const limparCampoBusca = (): void => {
        clearTimeout(timerBusca.current);
        setTermo('');
    };
    // Privacidade em PC compartilhado: a busca de quem saiu (ou do usuário anterior) não aparece para o próximo.
    useEffect(() => aoTrocarSessao(() => {
        limparCampoBusca();
        void limparFiltrosHistorico({ recarregar: false });
    }), []);

    const buscar = (valor: string): void => {
        setTermo(valor);
        clearTimeout(timerBusca.current);
        // Convidado: só guarda o termo (sem requisição) e filtra os itens carregados.
        if (!isAutenticado()) void definirFiltrosHistorico({ q: valor });
        else timerBusca.current = setTimeout(() => { void definirFiltrosHistorico({ q: valor }); }, ATRASO_BUSCA_HISTORICO_MS);
    };

    const todos = getEquipamentos();
    const equipamentos = filtrarEquipamentos(todos, termo);
    // Autenticado: a lista já vem filtrada do servidor (`q`). Convidado: a API não aceita `q`, filtra aqui.
    const { items } = getHistorico();
    const loans = isAutenticado() ? items : filtrarHistorico(items, termo);

    const ids = (inspecao?.tipo === 'historico' ? loans : equipamentos).map((registro) => String(registro.id));
    // Nothing to walk when the open record's tab is not the one on screen.
    const posicao = !inspecao || (inspecao.aberto && inspecao.tipo !== aba) ? -1 : ids.indexOf(inspecao.id);
    const vizinho = (passo: 1 | -1): string | null => (posicao < 0 ? null : ids[posicao + passo] ?? null);

    const abrir = (tipo: Inspecao['tipo'], id: string): void => setInspecao({ tipo, id, aberto: true });
    const fechar = (): void => setInspecao((atual) => (atual?.aberto ? { ...atual, aberto: false } : atual));
    const marcado = (tipo: Inspecao['tipo']): string | null => (inspecao?.aberto && inspecao.tipo === tipo ? inspecao.id : null);

    const exportar = (): void => {
        if (aba !== 'estoque') {
            document.querySelector<HTMLElement>('.nav-link[data-panel="panel-exportar"]')?.click();
            return;
        }
        exportarEstoqueCsv(todos);
        showToast('Exportação de estoque gerada com sucesso', 'success');
    };

    const estadoEquipamentos = getLoadStatus('equipamentos').status;
    const indisponivel = semDadosProntos(estadoEquipamentos);
    const resumo = calcularResumo(todos);

    return (
        <>
            <div className="dashboard-header-row">
                <div>
                    <h2 className="panel-title">
                        <span className="icon-badge icon-badge--lg icon-badge--primary"><Icone nome="dashboard" /></span>
                        {` ${t('shell.dashboard')}`}
                    </h2>
                    <p className="panel-subtitle">{t('shell.visao_geral_do_estoque_com_estatisticas_')}</p>
                </div>
                <div className="shrink-0">
                    <button className="btn btn-neutral" id="btn-dashboard-exportar" type="button" onClick={exportar}>
                        <Icone nome="download" />{` ${t('shell.exportar')}`}
                    </button>
                </div>
            </div>
            <div className="w-full max-w-page mt-6 mx-0 mb-0 flex flex-col gap-4 baixa-1024:mt-2 baixa-1024:gap-2">
                <div className="dashboard-resumo-grid">
                    {CARTOES.map(({ campo, tom, icone, rotulo }) => (
                        <div key={campo} className={`dashboard-resumo-card dashboard-resumo-card-${tom}`} aria-busy={indisponivel || undefined}>
                            <span className="dashboard-resumo-icon"><Icone nome={icone} /></span>
                            <div className="dashboard-resumo-texto">
                                <span className="dashboard-resumo-titulo">{t(rotulo)}</span>
                                {' '}
                                <span className="dashboard-resumo-numero" id={`resumo-${campo}`}>{indisponivel ? CONTADOR_INDISPONIVEL : resumo[campo]}</span>
                            </div>
                        </div>
                    ))}
                </div>
                <div className="w-full bg-surface border border-line rounded-lg p-6 box-border overflow-hidden min-w-0 max-640:py-4 max-640:px-3 max-360:py-3 max-360:px-2 baixa-1024:p-3">
                    <div className="flex flex-wrap gap-y-0 gap-x-2 mb-5 border-b border-b-line items-end max-640:gap-y-2.5 baixa-1024:mb-2.5">
                        <div className="flex gap-2 items-end flex-wrap" role="tablist" onKeyDown={teclasDasAbas}>
                            {ABAS.filter(({ aba: nome }) => nome !== 'conferencia' || equipe).map(({ aba: nome, icone, rotulo }) => (
                                <button key={nome} {...propsAba(aba === nome)} className={cx('dashboard-tab-link', aba === nome && 'active')}
                                    id={`tab-btn-${nome}`} aria-controls={`tab-${nome}`} data-tab={nome} onClick={() => { setAba(nome); fechar(); }}>
                                    <Icone nome={icone} />{t(rotulo)}
                                </button>
                            ))}
                        </div>
                        <div className="dashboard-toolbar" id="dashboard-toolbar" hidden={aba === 'conferencia'}>
                            <div className="controle-tabs-ferramentas">
                                <div className="controle-busca-wrap">
                                    <Icone nome="search" />
                                    {' '}
                                    <input type="text" placeholder={t('shell.buscar_por_informacoes')} aria-label={t('shell.buscar_por_informacoes')}
                                        id="dashboard-busca" name="dashboard-busca" autoComplete="off" aria-keyshortcuts="/"
                                        value={termo} onChange={(e) => buscar(e.target.value)} />
                                    {' '}
                                    <kbd className="atalho-dica" aria-hidden="true">/</kbd>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className={cx('dashboard-tab-content', aba === 'estoque' && 'active')} id="tab-estoque" role="tabpanel"
                        aria-labelledby="tab-btn-estoque" aria-busy={estadoEquipamentos === 'carregando' || undefined}>
                        <Carga chave="equipamentos" linhas={6}>
                            <Estoque equipamentos={equipamentos} consulta={todos.length ? termo : ''} marcado={marcado('estoque')}
                                aoAbrir={(id) => abrir('estoque', id)}
                                aoLimpar={() => { limparCampoBusca(); void definirFiltrosHistorico({ q: undefined }); }} />
                        </Carga>
                    </div>
                    <div className={cx('dashboard-tab-content', aba === 'historico' && 'active')} id="tab-historico" role="tabpanel" aria-labelledby="tab-btn-historico">
                        <Historico loans={loans} marcado={marcado('historico')} aoAbrir={(id) => abrir('historico', id)}
                            aoLimpar={() => { limparCampoBusca(); void limparFiltrosHistorico(); }} />
                    </div>
                    {equipe && (
                        <div className={cx('dashboard-tab-content', aba === 'conferencia' && 'active')} id="tab-conferencia" role="tabpanel" aria-labelledby="tab-btn-conferencia">
                            {aba === 'conferencia' && <Conferencia key={getUsuario()?.id} />}
                        </div>
                    )}
                </div>
                <Inspetor inspecao={inspecao} anterior={vizinho(-1)} proximo={vizinho(1)} aoFechar={fechar}
                    aoNavegar={(id) => { if (inspecao) abrir(inspecao.tipo, id); }} />
            </div>
        </>
    );
}
