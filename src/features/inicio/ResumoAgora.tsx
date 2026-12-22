import { useRef } from 'react';
import { getEquipamentos, subscribe as subscribeEquipamentos } from '../../core/state/equipamentoStore.js';
import { getLoansAbertos, getAgendamentos, subscribe as subscribeEmprestimos } from '../../core/state/loanStore.js';
import { getOcorrencias, subscribe as subscribeOcorrencias } from '../../core/state/ocorrenciasStore.js';
import { getLoadStatus, subscribeLoadStatus, type ChaveCarga } from '../../core/state/loadStatus.js';
import { hrefDoPainel } from '../../core/layout/navigation.js';
import { t } from '../../core/state/i18nStore.js';
import { cx } from '../../shared/react/classes.js';
import { useAssinatura, useIdioma } from '../../shared/react/hooks.js';
import { Icone } from '../../shared/react/Icone.js';
import { calcularResumoOperacoes, formatarHoraCurta, textosIndicadores, type EstadoIndicador, type IndicadorTexto } from './resumo.js';

type Indicador = keyof ReturnType<typeof textosIndicadores>;

const BADGE_ESTOQUE: Record<EstadoIndicador, string> = {
    neutro: 'icon-badge--neutral', info: 'icon-badge--primary', ok: 'icon-badge--success',
    alerta: 'icon-badge--warning', erro: 'icon-badge--error'
};

// `deps`: the loads each indicator waits for (skeleton/error).
const CARDS: Array<{ chave: Indicador; painel: string; rotulo: string; icone: string; badge: string; deps: ChaveCarga[] }> = [
    { chave: 'abertos', painel: 'panel-devolucao', rotulo: 'inicio.resumo_em_aberto', icone: 'assignment_return', badge: 'icon-badge--success', deps: ['emprestimos'] },
    { chave: 'disponiveis', painel: 'panel-dashboard', rotulo: 'inicio.resumo_disponiveis', icone: 'inventory_2', badge: 'icon-badge--primary', deps: ['equipamentos', 'emprestimos'] },
    { chave: 'ocorrencias', painel: 'panel-controle', rotulo: 'inicio.resumo_ocorrencias', icone: 'build', badge: 'icon-badge--warning', deps: ['ocorrencias'] },
    { chave: 'estoque', painel: 'panel-dashboard', rotulo: 'inicio.resumo_estoque', icone: 'warning', badge: 'icon-badge--neutral', deps: ['equipamentos'] }
];

function Linhas({ texto, falhou }: { texto: IndicadorTexto | null; falhou: boolean }) {
    if (!texto) return falhou ? <p className="inicio-resumo-vazio">{t('inicio.resumo_indisponivel')}</p> : null;
    if (!texto.linhas.length) return <p className="inicio-resumo-vazio">{texto.vazio}</p>;
    return texto.linhas.map((linha, i) => (
        <div key={i} className="inicio-resumo-linha">
            <dt title={linha.rotulo}>{linha.rotulo}</dt>
            <dd data-estado={linha.estado}>{linha.valor}</dd>
        </div>
    ));
}

function Card({ chave, painel, rotulo, icone, badge, texto, falhou }: Omit<typeof CARDS[number], 'deps'> & { texto: IndicadorTexto | null; falhou: boolean }) {
    // Only the stock badge follows the state, and it keeps the last color while reloading or failed.
    const classeBadge = useRef(badge);
    if (chave === 'estoque' && texto) classeBadge.current = BADGE_ESTOQUE[texto.estado];
    return (
        <a href={hrefDoPainel(painel)} className={cx('inicio-resumo-card', 'nav-link', !texto && !falhou && 'is-carregando')} data-panel={painel} data-resumo={chave}>
            <span className="flex items-center justify-between gap-3 min-w-0">
                <span className="min-w-0 overflow-hidden text-base font-semibold text-ellipsis whitespace-nowrap text-ink">{t(rotulo)}</span>
                {' '}
                <span className={cx('icon-badge', 'icon-badge--md', classeBadge.current, 'inicio-resumo-icone')}><Icone nome={icone} /></span>
            </span>
            {' '}
            <span className="flex items-baseline gap-2 min-w-0 max-640:flex-wrap max-640:gap-y-0.5">
                <span className="inicio-resumo-numero" data-resumo-numero="">{texto ? texto.numero : '—'}</span>
                {' '}
                <span className="min-w-0 overflow-hidden text-sm text-ellipsis whitespace-nowrap text-muted max-640:text-xs max-640:whitespace-normal" data-resumo-unidade="">{texto?.unidade}</span>
            </span>
            <dl className="inicio-resumo-linhas" data-resumo-linhas=""><Linhas texto={texto} falhou={falhou} /></dl>
        </a>
    );
}

/** "Operações agora": four indicators derived from the stores the app already keeps loaded. */
export function ResumoAgora() {
    useIdioma();
    useAssinatura(subscribeEquipamentos, subscribeEmprestimos, subscribeOcorrencias, subscribeLoadStatus);
    const textos = textosIndicadores(calcularResumoOperacoes(getEquipamentos(), getLoansAbertos(), getOcorrencias(), getAgendamentos()));
    const pronta = (chave: ChaveCarga) => getLoadStatus(chave).status === 'pronto';
    const todosProntos = CARDS.every((card) => card.deps.every(pronta));

    return (
        <section className="inicio-resumo" aria-labelledby="inicio-resumo-titulo" aria-busy={todosProntos ? undefined : true}>
            <div className="flex items-baseline justify-between gap-4 mb-3">
                <h3 className="m-0 font-sans text-md font-semibold text-ink" id="inicio-resumo-titulo">{t('inicio.resumo_titulo')}</h3>
                <span className="inicio-resumo-atualizado" id="inicio-resumo-atualizado" hidden={!todosProntos}>
                    {todosProntos && t('inicio.resumo_atualizado').replace('{hora}', formatarHoraCurta(new Date()))}
                </span>
            </div>
            <div className="inicio-resumo-grid">
                {CARDS.flatMap(({ deps, ...card }, i) => [
                    i > 0 && ' ',
                    <Card key={card.chave} {...card} texto={deps.every(pronta) ? textos[card.chave] : null}
                        falhou={deps.some((d) => getLoadStatus(d).status === 'erro')} />
                ])}
            </div>
        </section>
    );
}
