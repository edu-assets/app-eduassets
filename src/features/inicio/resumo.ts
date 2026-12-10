import { getEquipamentos, subscribe as subscribeEquipamentos } from '../../core/state/equipamentoStore.js';
import { getLoansAbertos, getAgendamentos, subscribe as subscribeEmprestimos } from '../../core/state/loanStore.js';
import { getOcorrencias, subscribe as subscribeOcorrencias } from '../../core/state/ocorrenciasStore.js';
import { agora } from '../../core/time/serverClock.js';
import { getLoadStatus, subscribeLoadStatus, type ChaveCarga } from '../../core/state/loadStatus.js';
import { getLocale, subscribe as subscribeI18n, t } from '../../core/state/i18nStore.js';
import { getUsuario, subscribe as subscribeAuth } from '../../core/state/authStore.js';
import { navegarPara } from '../../core/layout/navigation.js';
import { serializarRota } from '../../core/layout/appRoutes.js';
import { html, raw } from '../../core/utils/html.js';
import { getEquipamentoIcon } from '../../core/utils/equipamentoIcons.js';
import { renderPessoaProtegida } from '../../shared/components/restrictedPerson.js';
import { renderIlustracao } from '../../shared/components/kitVisual.js';
import { statusEstoqueEquipamento } from '../dashboard/templates.js';
import type { Equipamento, LoanUI, OcorrenciaUI } from '../../types/index.js';

/**
 * Painel do dia (Início): a faixa com saudação, ações e três números, e as listas "Em aberto",
 * "Retiradas de hoje" e "Precisa de atenção". Tudo sai dos stores que o app já mantém carregados e
 * sincronizados (nenhuma consulta nova à API). Os números seguem as regras do Dashboard.
 */

export interface ResumoOperacoes {
    /** `agendadosHoje`: agendamentos (AGENDADO) cujo início cai no dia local de hoje; não entram em `total`. */
    abertos: { total: number; maisAntigo: Date | null; agendadosHoje: number };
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
    const agendadosHoje = agendamentos.filter((loan) => {
        const inicio = new Date(loan.dataAgendada ?? loan.data);
        return !Number.isNaN(inicio.getTime()) && inicio.toDateString() === referencia.toDateString();
    }).length;
    let maisAntigo: Date | null = null;
    let emprestado = 0;
    loansAbertos.forEach((loan) => {
        const criado = loan.createdAt instanceof Date ? loan.createdAt : new Date(loan.createdAt);
        if (!Number.isNaN(criado.getTime()) && (!maisAntigo || criado < maisAntigo)) maisAntigo = criado;
        loan.itens.forEach((item) => { emprestado += Number(item.quantidade) || 0; });
    });

    const abertas = ocorrencias.filter((o) => o.status === 'aberto');
    const contarTipo = (tipo: string): number => abertas.filter((o) => o.tipo === tipo).length;

    const esgotados: Equipamento[] = [];
    const baixos: Equipamento[] = [];
    let disponivel = 0;
    let total = 0;
    equipamentos.forEach((eq) => {
        disponivel += Number(eq.quantidadeDisponivel) || 0;
        total += Number(eq.quantidadeTotal) || 0;
        const status = statusEstoqueEquipamento(eq);
        if (status === 'esgotado') esgotados.push(eq);
        else if (status === 'estoque-baixo') baixos.push(eq);
    });

    return {
        abertos: { total: loansAbertos.length, maisAntigo, agendadosHoje },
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

const LIMITE_ABERTOS = 5;

const comN = (chave: string, n: number): string => t(chave).replace('{n}', String(n));

function formatarHora(data: Date): string {
    return data.toLocaleTimeString(getLocale(), { hour: '2-digit', minute: '2-digit' });
}

function formatarDiaCurto(data: Date): string {
    return data.toLocaleDateString(getLocale(), { day: '2-digit', month: '2-digit' });
}

function dataValida(valor: string | Date | null | undefined): Date | null {
    if (!valor) return null;
    const data = valor instanceof Date ? valor : new Date(valor);
    return Number.isNaN(data.getTime()) ? null : data;
}

/** "Bom dia" até 12h, "Boa tarde" até 18h, depois "Boa noite"; com o primeiro nome de quem entrou. */
export function textoSaudacao(referencia: Date, nome: string | null | undefined): string {
    const hora = referencia.getHours();
    const chave = hora < 12 ? 'inicio.saudacao_manha' : hora < 18 ? 'inicio.saudacao_tarde' : 'inicio.saudacao_noite';
    const primeiro = String(nome ?? '').trim().split(/\s+/)[0];
    return primeiro ? `${t(chave)}, ${primeiro}` : t(chave);
}

export interface NumeroTexto { valor: string; rotulo: string }

/** Os três números da faixa, no idioma atual. */
export function textosNumeros(r: ResumoOperacoes): Record<'abertos' | 'disponiveis' | 'hoje', NumeroTexto> {
    return {
        abertos: {
            valor: String(r.abertos.total),
            rotulo: t(r.abertos.total === 1 ? 'inicio.num_aberto' : 'inicio.num_abertos')
        },
        disponiveis: {
            valor: String(r.estoque.disponivel),
            rotulo: t('inicio.num_disponiveis').replace('{total}', String(r.estoque.total))
        },
        hoje: {
            valor: String(r.abertos.agendadosHoje),
            rotulo: t(r.abertos.agendadosHoje === 1 ? 'inicio.num_retirada_hoje' : 'inicio.num_retiradas_hoje')
        }
    };
}

function itensTexto(loan: LoanUI): string {
    return loan.itens.map((item) => `${item.quantidade}x ${item.nome}`).join(' · ');
}

function iconeItens(loan: LoanUI): string {
    return loan.itens[0] ? getEquipamentoIcon(loan.itens[0].id) : 'devices_other';
}

/** Linha de empréstimo: responsável à frente, quem pediu embaixo, itens e o horário à direita. */
function linhaEmprestimo(loan: LoanUI, quando: string, alvo: 'aberto' | 'agendado', marcaTempo = ''): string {
    const itens = itensTexto(loan);
    return html`
        <a class="inicio-linha" href="${serializarRota({ slug: 'devolucoes' })}" data-inicio-alvo="${alvo}" data-inicio-id="${loan.id}">
            <span class="inicio-linha-icone material-symbols-outlined" aria-hidden="true">${iconeItens(loan)}</span>
            <span class="inicio-linha-corpo">
                <span class="inicio-linha-titulo">${raw(renderPessoaProtegida(loan.responsavel))}</span>
                <span class="inicio-linha-sub">${raw(renderPessoaProtegida(loan.aluno))}</span>
                <span class="inicio-linha-itens" title="${itens}">${itens}</span>
            </span>
            <span class="inicio-linha-tempo">${quando}${raw(marcaTempo)}</span>
        </a>`;
}

export function htmlAbertos(loans: LoanUI[], referencia: Date): string {
    if (!loans.length) {
        return html`<div class="inicio-vazio">${raw(renderIlustracao('tudoDevolvido', true))}<p>${t('inicio.resumo_nenhum_aberto')}</p></div>`;
    }
    const ordenados = [...loans].sort((a, b) =>
        (dataValida(a.createdAt)?.getTime() ?? 0) - (dataValida(b.createdAt)?.getTime() ?? 0));
    const linhas = ordenados.slice(0, LIMITE_ABERTOS).map((loan) => {
        const criado = dataValida(loan.createdAt);
        if (!criado) return linhaEmprestimo(loan, '', 'aberto');
        const mesmoDia = criado.toDateString() === referencia.toDateString();
        // Empréstimo de outro dia: a data aparece para chamar a atenção de quem ainda não devolveu.
        const quando = mesmoDia ? formatarHora(criado) : t('inicio.desde').replace('{data}', formatarDiaCurto(criado));
        return linhaEmprestimo(loan, quando, 'aberto');
    });
    const resto = ordenados.length - LIMITE_ABERTOS;
    const mais = resto > 0
        ? html`<a class="inicio-mais nav-link" href="${serializarRota({ slug: 'devolucoes' })}" data-panel="panel-devolucao">${comN('inicio.mais_n', resto)}</a>`
        : '';
    return linhas.join('') + mais;
}

export function htmlHoje(agendamentos: LoanUI[], referencia: Date): string {
    const deHoje = agendamentos
        .map((loan) => ({ loan, inicio: dataValida(loan.dataAgendada ?? loan.data) }))
        .filter((x): x is { loan: LoanUI; inicio: Date } => !!x.inicio && x.inicio.toDateString() === referencia.toDateString())
        .sort((a, b) => a.inicio.getTime() - b.inicio.getTime());
    if (!deHoje.length) return html`<p class="inicio-vazio inicio-vazio--texto">${t('inicio.hoje_vazio')}</p>`;
    return deHoje.map(({ loan, inicio }) => {
        const fim = dataValida(loan.dataPrevistaDevolucao);
        const janela = fim ? `${formatarHora(inicio)}–${formatarHora(fim)}` : formatarHora(inicio);
        return linhaEmprestimo(loan, janela, 'agendado');
    }).join('');
}

interface LinhaAtencao { icone: string; estado: 'bad' | 'warn' | 'info'; titulo: string; detalhe: string; alvo: string }

export function htmlAtencao(r: ResumoOperacoes): string {
    const linhas: LinhaAtencao[] = [
        ...r.alertas.esgotados.map((eq) => ({
            icone: 'block', estado: 'bad' as const, titulo: eq.modelo, detalhe: t('inicio.esgotado'), alvo: 'estoque'
        })),
        ...r.alertas.baixos.map((eq) => {
            const n = Number(eq.quantidadeDisponivel) || 0;
            return { icone: 'warning', estado: 'warn' as const, titulo: eq.modelo,
                detalhe: comN(n === 1 ? 'inicio.n_disponivel' : 'inicio.n_disponiveis', n), alvo: 'estoque' };
        })
    ];
    const { quebrado, manutencao, observacao } = r.ocorrencias;
    if (quebrado) linhas.push({ icone: 'heart_broken', estado: 'bad', titulo: t('dashboard.quebrados'), detalhe: String(quebrado), alvo: 'quebrado' });
    if (manutencao) linhas.push({ icone: 'build', estado: 'warn', titulo: t('dashboard.manutencao'), detalhe: String(manutencao), alvo: 'manutencao' });
    if (observacao) linhas.push({ icone: 'chat_bubble', estado: 'info', titulo: t('shell.observacoes'), detalhe: String(observacao), alvo: 'observacao' });

    if (!linhas.length) {
        return html`<div class="inicio-vazio">${raw(renderIlustracao('tudoCerto', true))}<p>${t('inicio.atencao_vazio')}</p></div>`;
    }
    return linhas.map((l) => {
        const slug = l.alvo === 'estoque' ? 'dashboard' : 'controle';
        return html`
            <a class="inicio-linha inicio-linha--atencao" href="${serializarRota({ slug })}" data-inicio-alvo="${l.alvo}">
                <span class="inicio-linha-icone material-symbols-outlined" data-estado="${l.estado}" aria-hidden="true">${l.icone}</span>
                <span class="inicio-linha-corpo">
                    <span class="inicio-linha-titulo">${l.titulo}</span>
                </span>
                <span class="inicio-linha-estado" data-estado="${l.estado}">${l.detalhe}</span>
            </a>`;
    }).join('');
}

const DEPENDENCIAS: Record<'abertos' | 'hoje' | 'atencao' | 'numeros', ChaveCarga[]> = {
    abertos: ['emprestimos'],
    hoje: ['emprestimos'],
    atencao: ['equipamentos', 'ocorrencias'],
    numeros: ['equipamentos', 'emprestimos']
};

function situacao(deps: ChaveCarga[]): 'pronto' | 'carregando' | 'erro' {
    const estados = deps.map((chave) => getLoadStatus(chave).status);
    if (estados.includes('erro')) return 'erro';
    return estados.every((e) => e === 'pronto') ? 'pronto' : 'carregando';
}

function preencherLista(lista: HTMLElement | null, deps: ChaveCarga[], conteudo: () => string): void {
    if (!lista) return;
    const estado = situacao(deps);
    if (estado === 'pronto') {
        lista.innerHTML = conteudo();
        lista.removeAttribute('aria-busy');
        return;
    }
    lista.setAttribute('aria-busy', 'true');
    lista.innerHTML = estado === 'erro'
        ? html`<p class="inicio-vazio inicio-vazio--texto">${t('inicio.resumo_indisponivel')}</p>`
        : '<span class="skeleton-bloco inicio-esqueleto"></span><span class="skeleton-bloco skeleton-bloco--medio inicio-esqueleto"></span>';
}

export function renderResumoOperacoes(raiz: ParentNode = document): void {
    const referencia = agora();
    const resumo = calcularResumoOperacoes(getEquipamentos(), getLoansAbertos(), getOcorrencias(), getAgendamentos(), referencia);

    const saudacao = raiz.querySelector<HTMLElement>('#inicio-saudacao');
    if (saudacao) saudacao.textContent = textoSaudacao(referencia, getUsuario()?.nome);
    const data = raiz.querySelector<HTMLElement>('#inicio-data');
    if (data) data.textContent = referencia.toLocaleDateString(getLocale(), { weekday: 'long', day: 'numeric', month: 'long' });

    const numeros = raiz.querySelector<HTMLElement>('.inicio-numeros');
    if (numeros) {
        const pronto = situacao(DEPENDENCIAS.numeros) === 'pronto';
        const textos = textosNumeros(resumo);
        numeros.querySelectorAll<HTMLElement>('[data-numero]').forEach((bloco) => {
            const texto = textos[bloco.dataset.numero as keyof typeof textos];
            const valor = bloco.querySelector<HTMLElement>('.inicio-numero-valor');
            const rotulo = bloco.querySelector<HTMLElement>('.inicio-numero-rotulo');
            if (!texto || !valor || !rotulo) return;
            valor.textContent = pronto ? texto.valor : '—';
            rotulo.textContent = texto.rotulo;
        });
        if (pronto) numeros.removeAttribute('aria-busy');
        else numeros.setAttribute('aria-busy', 'true');
    }

    preencherLista(raiz.querySelector('#inicio-lista-abertos'), DEPENDENCIAS.abertos, () => htmlAbertos(getLoansAbertos(), referencia));
    preencherLista(raiz.querySelector('#inicio-lista-hoje'), DEPENDENCIAS.hoje, () => htmlHoje(getAgendamentos(), referencia));
    preencherLista(raiz.querySelector('#inicio-lista-atencao'), DEPENDENCIAS.atencao, () => htmlAtencao(resumo));
}

/** Depois de abrir a tela de destino, leva a pessoa ao ponto certo (empréstimo, aba ou estoque). */
function abrirDestino(alvo: string, id: string | undefined): void {
    const clicar = (seletor: string) => document.querySelector<HTMLElement>(seletor)?.click();
    if (alvo === 'aberto' || alvo === 'agendado') {
        navegarPara('devolucoes');
        clicar(alvo === 'aberto' ? '#devolucao-tab-andamento' : '#devolucao-tab-agendamentos');
        if (id) clicar(`#panel-devolucao .devolucao-item[data-id="${CSS.escape(id)}"]`);
        return;
    }
    if (alvo === 'estoque') {
        navegarPara('dashboard');
        clicar('#panel-dashboard .dashboard-tab-link[data-tab="estoque"]');
        return;
    }
    navegarPara('controle');
    clicar(`#controle-tab-btn-${CSS.escape(alvo)}`);
}

function aoClicar(event: MouseEvent): void {
    const linha = (event.target as HTMLElement).closest<HTMLElement>('[data-inicio-alvo]');
    if (!linha || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    abrirDestino(linha.dataset.inicioAlvo ?? '', linha.dataset.inicioId);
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
    const painel = document.getElementById('panel-inicio');
    if (!painel) return;
    painel.addEventListener('click', aoClicar);
    subscribeEquipamentos(agendarRender);
    subscribeEmprestimos(agendarRender);
    subscribeOcorrencias(agendarRender);
    subscribeLoadStatus(agendarRender);
    subscribeI18n(agendarRender);
    subscribeAuth(agendarRender);
    renderResumoOperacoes();
}
