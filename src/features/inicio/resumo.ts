import { estadoAgendamento } from '../devolucao/agendamento.js';
import { getEquipamentos, subscribe as subscribeEquipamentos } from '../../core/state/equipamentoStore.js';
import { getLoansAbertos, getAgendamentos, subscribe as subscribeEmprestimos } from '../../core/state/loanStore.js';
import { getOcorrencias, subscribe as subscribeOcorrencias } from '../../core/state/ocorrenciasStore.js';
import { agora } from '../../core/time/serverClock.js';
import { getLoadStatus, subscribeLoadStatus, type ChaveCarga } from '../../core/state/loadStatus.js';
import { getLocale, subscribe as subscribeI18n, t } from '../../core/state/i18nStore.js';
import { formatarQuandoRelativo } from '../../core/utils/quandoRelativo.js';
import { unidadesPendentes } from '../../core/utils/estoque.js';
import { statusEstoqueEquipamento } from '../dashboard/templates.js';
import type { Equipamento, LoanUI, OcorrenciaUI } from '../../types/index.js';

/**
 * Resumo "Operações agora" do Início: quatro indicadores calculados no cliente a partir dos stores que o app
 * já mantém carregados e sincronizados (nenhuma consulta nova à API/banco). Os números seguem as mesmas
 * regras do Dashboard (estoque esgotado/baixo, itens emprestados).
 */

export type EstadoIndicador = 'neutro' | 'info' | 'ok' | 'alerta' | 'erro';

export interface ResumoOperacoes {
    /** `agendadosHoje`: agendamentos (AGENDADO) cujo início cai no dia local de hoje; não entram em `total`. */
    abertos: { total: number; maisAntigo: Date | null; agendadosHoje: number; expirados: number };
    estoque: { disponivel: number; total: number; emprestado: number };
    ocorrencias: { abertas: number; manutencao: number; quebrado: number; observacao: number };
    alertas: { esgotados: Equipamento[]; baixos: Equipamento[] };
}

export function calcularResumoOperacoes(
    equipamentos: Equipamento[],
    loansAbertos: LoanUI[],
    ocorrencias: OcorrenciaUI[],
    agendamentos: LoanUI[] = [],
    referencia: Date = agora()
): ResumoOperacoes {
    // Expired schedules wait for a person to resolve them (Devoluções › Agendamentos): a pending item here,
    // counted on their own line and not again under "Agendados hoje".
    const expirou = (loan: LoanUI) => estadoAgendamento(loan, referencia).situacao === 'expirado';
    const expirados = agendamentos.filter(expirou).length;
    const agendadosHoje = agendamentos.filter((loan) => {
        const inicio = new Date(loan.dataAgendada ?? loan.data);
        return !Number.isNaN(inicio.getTime()) && inicio.toDateString() === referencia.toDateString() && !expirou(loan);
    }).length;
    let maisAntigo: Date | null = null;
    let emprestado = 0;
    loansAbertos.forEach((loan) => {
        const criado = loan.createdAt instanceof Date ? loan.createdAt : new Date(loan.createdAt);
        if (!Number.isNaN(criado.getTime()) && (!maisAntigo || criado < maisAntigo)) maisAntigo = criado;
        loan.itens.forEach((item) => { emprestado += unidadesPendentes(item); });
    });

    const abertas = ocorrencias.filter((o) => o.status === 'aberto');
    const contarTipo = (tipo: string): number => abertas.filter((o) => o.tipo === tipo).length;

    const esgotados: Equipamento[] = [];
    const baixos: Equipamento[] = [];
    let disponivel = 0;
    let total = 0;
    equipamentos.forEach((eq) => {
        // Rule 3 (14/12): inactive equipment stays in history but leaves every total and alert.
        if (eq.ativo === false) return;
        disponivel += Number(eq.quantidadeDisponivel) || 0;
        total += Number(eq.quantidadeTotal) || 0;
        const status = statusEstoqueEquipamento(eq);
        if (status === 'esgotado') esgotados.push(eq);
        else if (status === 'estoque-baixo') baixos.push(eq);
    });

    return {
        abertos: { total: loansAbertos.length, maisAntigo, agendadosHoje, expirados },
        estoque: { disponivel, total, emprestado },
        ocorrencias: {
            abertas: abertas.length,
            manutencao: contarTipo('manutencao'),
            quebrado: contarTipo('quebrado'),
            observacao: contarTipo('observacao')
        },
        alertas: { esgotados, baixos }
    };
}

/** Uma linha "rótulo … valor" do card; `estado` colore só o valor (problema real), nunca o rótulo. */
export interface LinhaIndicador {
    rotulo: string;
    valor: string;
    estado?: 'erro' | 'alerta';
}

export interface IndicadorTexto {
    numero: string;
    unidade: string;
    /** Detalhe em linhas curtas; vazio usa `vazio` (frase única, sem número). */
    linhas: LinhaIndicador[];
    vazio: string;
    estado: EstadoIndicador;
}

const plural = (n: number, singular: string, pluralKey: string): string => t(n === 1 ? singular : pluralKey);
const comN = (chave: string, n: number): string => t(chave).replace('{n}', String(n));

/** Estoque em alerta: até duas linhas por modelo; o resto vira uma linha "Outros em alerta". */
const LIMITE_MODELOS = 2;

function formatarHoraCurta(data: Date): string {
    return data.toLocaleTimeString(getLocale(), { hour: '2-digit', minute: '2-digit' });
}

/** Textos de cada indicador no idioma atual (separado do DOM para teste). */
export function textosIndicadores(r: ResumoOperacoes): Record<'abertos' | 'disponiveis' | 'ocorrencias' | 'estoque', IndicadorTexto> {
    const { abertos, estoque, ocorrencias, alertas } = r;

    const linhasOcorrencias: LinhaIndicador[] = [];
    if (ocorrencias.quebrado) linhasOcorrencias.push({ rotulo: t('inicio.linha_quebrados'), valor: String(ocorrencias.quebrado), estado: 'erro' });
    if (ocorrencias.manutencao) linhasOcorrencias.push({ rotulo: t('inicio.linha_manutencao'), valor: String(ocorrencias.manutencao), estado: 'alerta' });
    if (ocorrencias.observacao) linhasOcorrencias.push({ rotulo: t('inicio.linha_observacoes'), valor: String(ocorrencias.observacao) });

    const modelos: LinhaIndicador[] = [
        ...alertas.esgotados.map((eq) => ({ rotulo: eq.modelo, valor: t('inicio.linha_esgotado'), estado: 'erro' as const })),
        ...alertas.baixos.map((eq) => {
            const n = Number(eq.quantidadeDisponivel) || 0;
            return { rotulo: eq.modelo, valor: comN(n === 1 ? 'inicio.linha_n_disponivel' : 'inicio.linha_n_disponiveis', n), estado: 'alerta' as const };
        })
    ];
    const emAlerta = modelos.length;
    const linhasEstoque = emAlerta > LIMITE_MODELOS + 1
        ? [...modelos.slice(0, LIMITE_MODELOS), { rotulo: t('inicio.linha_outros_alerta'), valor: String(emAlerta - LIMITE_MODELOS) }]
        : modelos;

    return {
        abertos: {
            numero: String(abertos.total),
            unidade: plural(abertos.total, 'inicio.resumo_emprestimo', 'inicio.resumo_emprestimos'),
            linhas: abertos.total > 0 || abertos.agendadosHoje > 0 || abertos.expirados > 0
                ? [
                    ...(abertos.total > 0 && abertos.maisAntigo
                        ? [{ rotulo: t('inicio.linha_mais_antigo'), valor: formatarQuandoRelativo(abertos.maisAntigo) }] : []),
                    { rotulo: t('inicio.linha_agendados_hoje'), valor: String(abertos.agendadosHoje) },
                    ...(abertos.expirados > 0
                        ? [{ rotulo: t('inicio.linha_expirados'), valor: String(abertos.expirados), estado: 'alerta' as const }] : [])
                ]
                : [],
            vazio: t('inicio.resumo_nenhum_aberto'),
            estado: abertos.total > 0 ? 'neutro' : 'ok'
        },
        disponiveis: {
            numero: String(estoque.disponivel),
            unidade: t('inicio.resumo_de_total').replace('{total}', String(estoque.total)),
            linhas: estoque.total > 0 ? [{ rotulo: t('inicio.linha_emprestadas'), valor: String(estoque.emprestado) }] : [],
            vazio: t('inicio.resumo_sem_equipamentos'),
            estado: 'info'
        },
        ocorrencias: {
            numero: String(ocorrencias.abertas),
            unidade: plural(ocorrencias.abertas, 'inicio.resumo_aberta', 'inicio.resumo_abertas'),
            linhas: linhasOcorrencias,
            vazio: t('inicio.resumo_nenhuma_ocorrencia'),
            estado: ocorrencias.abertas > 0 ? 'alerta' : 'ok'
        },
        estoque: {
            numero: String(emAlerta),
            unidade: plural(emAlerta, 'inicio.resumo_modelo_alerta', 'inicio.resumo_modelos_alerta'),
            linhas: linhasEstoque,
            vazio: t('inicio.resumo_tudo_certo'),
            estado: alertas.esgotados.length ? 'erro' : alertas.baixos.length ? 'alerta' : 'ok'
        }
    };
}

/** De quais cargas cada indicador depende (para esqueleto/erro). */
const DEPENDENCIAS: Record<keyof ReturnType<typeof textosIndicadores>, ChaveCarga[]> = {
    abertos: ['emprestimos'],
    disponiveis: ['equipamentos', 'emprestimos'],
    ocorrencias: ['ocorrencias'],
    estoque: ['equipamentos']
};

const BADGE_ESTOQUE: Record<EstadoIndicador, string> = {
    neutro: 'icon-badge--neutral', info: 'icon-badge--primary', ok: 'icon-badge--success',
    alerta: 'icon-badge--warning', erro: 'icon-badge--error'
};

function preencherLinhas(lista: HTMLElement, texto: IndicadorTexto | null, falhou: boolean): void {
    lista.replaceChildren();
    const frase = (conteudo: string) => {
        const p = document.createElement('p');
        p.className = 'inicio-resumo-vazio';
        p.textContent = conteudo;
        lista.append(p);
    };
    if (!texto) {
        if (falhou) frase(t('inicio.resumo_indisponivel'));
        return;
    }
    if (!texto.linhas.length) {
        frase(texto.vazio);
        return;
    }
    texto.linhas.forEach((linha) => {
        const item = document.createElement('div');
        item.className = 'inicio-resumo-linha';
        const dt = document.createElement('dt');
        dt.textContent = linha.rotulo;
        dt.title = linha.rotulo;
        const dd = document.createElement('dd');
        dd.textContent = linha.valor;
        if (linha.estado) dd.dataset.estado = linha.estado;
        item.append(dt, dd);
        lista.append(item);
    });
}

function preencherCard(card: HTMLElement, texto: IndicadorTexto | null, falhou: boolean): void {
    const numero = card.querySelector<HTMLElement>('[data-resumo-numero]');
    const unidade = card.querySelector<HTMLElement>('[data-resumo-unidade]');
    const linhas = card.querySelector<HTMLElement>('[data-resumo-linhas]');
    if (!numero || !unidade || !linhas) return;

    card.classList.toggle('is-carregando', !texto && !falhou);
    numero.textContent = texto ? texto.numero : '—';
    unidade.textContent = texto ? texto.unidade : '';
    preencherLinhas(linhas, texto, falhou);

    if (texto && card.dataset.resumo === 'estoque') {
        const badge = card.querySelector<HTMLElement>('.inicio-resumo-icone');
        if (badge) {
            Object.values(BADGE_ESTOQUE).forEach((classe) => badge.classList.remove(classe));
            badge.classList.add(BADGE_ESTOQUE[texto.estado]);
        }
    }
}

export function renderResumoOperacoes(raiz: ParentNode = document): void {
    const secao = raiz.querySelector<HTMLElement>('.inicio-resumo');
    if (!secao) return;

    const estadoCarga = (chave: ChaveCarga) => getLoadStatus(chave).status;
    const textos = textosIndicadores(calcularResumoOperacoes(getEquipamentos(), getLoansAbertos(), getOcorrencias(), getAgendamentos()));

    let todosProntos = true;
    secao.querySelectorAll<HTMLElement>('.inicio-resumo-card[data-resumo]').forEach((card) => {
        const chave = card.dataset.resumo as keyof typeof DEPENDENCIAS;
        const deps = DEPENDENCIAS[chave];
        if (!deps) return;
        const estados = deps.map(estadoCarga);
        const pronto = estados.every((e) => e === 'pronto');
        if (!pronto) todosProntos = false;
        preencherCard(card, pronto ? textos[chave] : null, estados.includes('erro'));
    });

    if (todosProntos) secao.removeAttribute('aria-busy');
    else secao.setAttribute('aria-busy', 'true');

    const atualizado = raiz.querySelector<HTMLElement>('#inicio-resumo-atualizado');
    if (atualizado) {
        atualizado.hidden = !todosProntos;
        if (todosProntos) atualizado.textContent = t('inicio.resumo_atualizado').replace('{hora}', formatarHoraCurta(new Date()));
    }
}

let agendado = false;

/** Várias notificações na mesma rodada (stores + status de carga) viram uma só renderização. */
function agendarRender(): void {
    if (agendado) return;
    agendado = true;
    queueMicrotask(() => {
        agendado = false;
        renderResumoOperacoes();
    });
}

export function initResumoOperacoes(): void {
    if (!document.querySelector('.inicio-resumo')) return;
    subscribeEquipamentos(agendarRender);
    subscribeEmprestimos(agendarRender);
    subscribeOcorrencias(agendarRender);
    subscribeLoadStatus(agendarRender);
    subscribeI18n(agendarRender);
    renderResumoOperacoes();
}
