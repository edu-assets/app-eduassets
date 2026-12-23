import { showToast } from '../../core/ui/index.js';
import { t, formatarDataHora } from '../../core/state/i18nStore.js';
import { getEquipamentos } from '../../core/state/equipamentoStore.js';
import { listarConferencias, type Conferencia } from '../../core/api/operacao.js';
import { limiteDiaLocal, listarTodasPaginasEmprestimos } from '../../core/api/emprestimos.js';
import { mapEmprestimo } from '../../core/state/loanMapper.js';
import { getOcorrenciasPorTipo } from '../../core/state/ocorrenciasStore.js';
import { gerarLinhasCsv, baixarArquivoCsv } from '../../core/services/csv.js';
import { gerarArquivoXlsx, baixarArquivoXlsx } from '../../core/services/excel.js';
import { gerarBaixarPdf } from '../../core/services/pdf.js';
import type { PdfTabelaSecao } from '../../core/services/pdf.js';
import type { Equipamento, LoanUI, FiltrosExportacao } from '../../types/index.js';
import { diaLocal } from '../../core/utils/diaLocal.js';
import { isAutenticado } from '../../core/state/authStore.js';
import { exportarRelatorioUso } from './relatorioUso.js';
export { filtrarPorPeriodo } from './dateFilters.js';

const FORMATOS_SUPORTADOS = ['csv', 'excel', 'pdf'];

/* ===== 1. data preparation ===== */

export function prepararDadosEquipamentos(): Equipamento[] {
    return getEquipamentos();
}

/**
 * Todos os empréstimos do período (dias locais AAAA-MM-DD; vazio = sem limite), lidos direto da API página a página
 * (`paginado=1`, limit 100) em vez da lista paginada da tela. O período vale sobre a data de retirada.
 */
export async function prepararDadosEmprestimos(dataInicial = '', dataFinal = ''): Promise<LoanUI[]> {
    const { items, completo } = await listarTodasPaginasEmprestimos({
        autenticado: isAutenticado(),
        filtros: { de: dataInicial || undefined, ate: dataFinal || undefined }
    });
    if (!completo) {
        console.warn('[eduAssets] Exportação de empréstimos truncada no limite de páginas.');
        showToast(t('feedback.exportacao_truncada'), 'warning');
    }
    return items.map(mapEmprestimo);
}

/** Stock counts of the period (local days; empty = no limit), newest first. The API pages by id, so it stops at the first older one. */
export async function prepararConferencias(dataInicial = '', dataFinal = ''): Promise<Conferencia[]> {
    const de = dataInicial ? Date.parse(limiteDiaLocal(dataInicial, false)) : -Infinity;
    const ate = dataFinal ? Date.parse(limiteDiaLocal(dataFinal, true)) : Infinity;
    const todas: Conferencia[] = [];
    let cursor: number | null = null;
    do {
        const pagina: Awaited<ReturnType<typeof listarConferencias>> = await listarConferencias(cursor);
        todas.push(...pagina.itens);
        cursor = pagina.itens.some((c) => Date.parse(c.criadoEm) < de) ? null : pagina.proximoCursor;
    } while (cursor);
    return todas.filter(({ criadoEm }) => Date.parse(criadoEm) >= de && Date.parse(criadoEm) <= ate);
}

/* ===== 2. filtering ===== */

export function filtrarEquipamentosPorIds(equipamentos: Equipamento[], idsSelecionados: string[]): Equipamento[] {
    if (!idsSelecionados.length) return equipamentos;
    const idsSet = new Set(idsSelecionados.map(String));
    return equipamentos.filter((equipamento) => idsSet.has(String(equipamento.id)));
}

/* ===== 3. formatting: main table ===== */

// Translation keys: the file comes out in the language of the screen.
const CABECALHO_EQUIPAMENTOS = ['exportar.uso_categoria', 'exportar.uso_modelo', 'exportar.uso_valor', 'dashboard.disponivel', 'dashboard.manutencao', 'dashboard.quebrado'];
const CABECALHO_EMPRESTIMOS = ['shell.numero', 'shell.solicitante', 'exportar.uso_responsavel', 'shell.retirada', 'shell.devolucao', 'shell.status',
    'exportar.coluna_agendado_para', 'exportar.coluna_devolucao_prevista'];

const STATUS_EXPORT: Record<string, string> = {
    agendado: 'shared.statusBadge.agendado',
    aberto: 'shared.statusBadge.aberto',
    devolvido: 'shared.statusBadge.devolvido',
    nao_retirado: 'shared.statusBadge.nao_retirado'
};

function textoStatus(status: string): string {
    const chave = STATUS_EXPORT[status];
    return chave ? t(chave) : status;
}

function linhasEquipamentos(equipamentos: Equipamento[]): Array<Array<string | number>> {
    const manutencaoPorEquipamento = contarManutencaoPorEquipamentoLocal();

    return equipamentos.map((equipamento) => [
        equipamento.categoria?.nome ?? '',
        equipamento.modelo,
        equipamento.quantidadeTotal,
        equipamento.quantidadeDisponivel,
        manutencaoPorEquipamento.get(String(equipamento.id)) ?? 0,
        equipamento.quantidadeQuebrada
    ]);
}

function contarManutencaoPorEquipamentoLocal(): Map<string, number> {
    const mapa = new Map<string, number>();
    getOcorrenciasPorTipo('manutencao').forEach((ocorrencia) => {
        const id = String(ocorrencia.equipamentoId);
        mapa.set(id, (mapa.get(id) ?? 0) + 1);
    });
    return mapa;
}

function nomeAutor(autor: { nome: string } | null | undefined): string {
    return autor?.nome ?? '—';
}

function linhasEmprestimos(emprestimos: LoanUI[], comAutoria = false): Array<Array<string | number>> {
    return emprestimos.map((loan) => [
        loan.numero,
        loan.aluno,
        loan.responsavel,
        formatarDataHora(loan.data),
        formatarDataHora(loan.dataDevolucao),
        textoStatus(loan.status),
        formatarDataHora(loan.dataAgendada),
        formatarDataHora(loan.dataPrevistaDevolucao),
        ...(comAutoria ? [nomeAutor(loan.criadoPor), loan.status === 'devolvido' ? nomeAutor(loan.devolvidoPor) : ''] : [])
    ]);
}

function linhasConferencias(conferencias: Conferencia[]): Array<Array<string | number>> {
    return conferencias.flatMap(({ criadoEm, criadoPor, itens }) => itens.map((item) => [
        formatarDataHora(criadoEm), nomeAutor(criadoPor), item.categoria, item.modelo, item.esperado, item.contado, item.contado - item.esperado,
        item.totalAntes ?? '', item.totalDepois ?? ''
    ]));
}

/* ===== 4. formatting: detailed occurrence sections (Manutenção / Quebrado / Observação abertas) ===== */

interface OcorrenciaExportLinha {
    categoria: string;
    modelo: string;
    numero: string;
    problema: string;
    descricao: string;
    registradoEm: string;
    criadaPor?: string;
}

interface SecaoOcorrenciasExport {
    titulo: string;
    corRgb: [number, number, number];
    linhas: OcorrenciaExportLinha[];
}

const PROBLEMAS = new Set(['tela', 'audio', 'bateria', 'cabo', 'touch', 'teclado', 'botao', 'carcaca', 'outro']);

const SECOES_OCORRENCIAS_CONFIG: Array<{ tipo: string; titulo: string; corRgb: [number, number, number] }> = [
    { tipo: 'manutencao', titulo: 'shell.em_manutencao', corRgb: [216, 67, 21] },
    { tipo: 'quebrado', titulo: 'dashboard.quebrados', corRgb: [198, 40, 40] },
    { tipo: 'observacao', titulo: 'shell.observacoes', corRgb: [2, 119, 189] }
];

const CABECALHO_OCORRENCIAS = ['exportar.uso_categoria', 'exportar.uso_modelo', 'shell.numero', 'atividade.campo_problema', 'shell.descricao', 'shell.registrado_em'];

function montarSecoesOcorrencias(equipamentoIds: string[], comAutoria = false): SecaoOcorrenciasExport[] {
    const idsSet = equipamentoIds.length ? new Set(equipamentoIds.map(String)) : null;

    return SECOES_OCORRENCIAS_CONFIG
        .map(({ tipo, titulo, corRgb }) => {
            const registros = getOcorrenciasPorTipo(tipo).filter(
                (ocorrencia) => !idsSet || idsSet.has(String(ocorrencia.equipamentoId))
            );

            const linhas: OcorrenciaExportLinha[] = registros.map((ocorrencia) => ({
                categoria: ocorrencia.categoria,
                modelo: ocorrencia.modelo,
                numero: ocorrencia.numero,
                problema: PROBLEMAS.has(ocorrencia.problema) ? t(`controle.${ocorrencia.problema}`) : ocorrencia.problema,
                descricao: ocorrencia.descricao,
                registradoEm: formatarDataHora(ocorrencia.registradoEm),
                ...(comAutoria ? { criadaPor: nomeAutor(ocorrencia.criadoPor) } : {})
            }));

            return { titulo: t(titulo), corRgb, linhas };
        })
        .filter((secao) => secao.linhas.length > 0);
}

function linhasSecaoParaMatriz(secao: SecaoOcorrenciasExport, comAutoria = false): Array<Array<string | number>> {
    return secao.linhas.map((l) => [
        l.categoria, l.modelo, l.numero, l.problema, l.descricao, l.registradoEm,
        ...(comAutoria ? [l.criadaPor ?? '—'] : [])
    ]);
}

const CABECALHO_AUTORIA_EMPRESTIMOS = ['autoria.registrado_por', 'autoria.devolvido_por'];
const CABECALHO_AUTORIA_OCORRENCIAS = ['autoria.criada_por'];

function cabecalhoOcorrencias(comAutoria: boolean): string[] {
    return [...CABECALHO_OCORRENCIAS, ...(comAutoria ? CABECALHO_AUTORIA_OCORRENCIAS : [])].map(t);
}

function montarMatrizCompleta(
    cabecalho: string[],
    linhas: Array<Array<string | number>>,
    secoes: SecaoOcorrenciasExport[],
    observacaoGeral: string,
    comAutoria = false
): Array<Array<string | number>> {
    const matriz: Array<Array<string | number>> = [];

    if (observacaoGeral) {
        matriz.push([`${t('dashboard.observacao')}: ${observacaoGeral}`], []);
    }

    matriz.push(cabecalho, ...linhas);

    secoes.forEach((secao) => {
        matriz.push([], [`${secao.titulo} (${secao.linhas.length})`], cabecalhoOcorrencias(comAutoria), ...linhasSecaoParaMatriz(secao, comAutoria));
    });

    return matriz;
}

/* ===== 5. orchestration ===== */

export async function exportarDados(filtros: FiltrosExportacao): Promise<void> {
    if (!FORMATOS_SUPORTADOS.includes(filtros.formato)) {
        throw new Error('Formato de exportação inválido.');
    }

    if (filtros.tipoDados === 'uso') return exportarRelatorioUso(filtros);

    let cabecalho: string[];
    let linhas: Array<Array<string | number>>;
    let prefixoArquivo: string;
    let titulo: string;
    let secoes: SecaoOcorrenciasExport[] = [];
    // Autoria só existe nos dados de usuários autenticados; convidados mantêm as colunas originais.
    const comAutoria = isAutenticado();

    if (filtros.tipoDados === 'equipamentos') {
        const equipamentosFiltrados = filtrarEquipamentosPorIds(prepararDadosEquipamentos(), filtros.equipamentoIds);
        cabecalho = CABECALHO_EQUIPAMENTOS.map(t);
        linhas = linhasEquipamentos(equipamentosFiltrados);
        prefixoArquivo = 'equipamentos';
        titulo = t('exportar.relatorio_equipamentos');
        secoes = montarSecoesOcorrencias(filtros.equipamentoIds, comAutoria);
    } else if (filtros.tipoDados === 'devolucoes') {
        const emprestimosFiltrados = await prepararDadosEmprestimos(filtros.dataInicial, filtros.dataFinal);
        cabecalho = [...CABECALHO_EMPRESTIMOS, ...(comAutoria ? CABECALHO_AUTORIA_EMPRESTIMOS : [])].map(t);
        linhas = linhasEmprestimos(emprestimosFiltrados, comAutoria);
        prefixoArquivo = 'emprestimos';
        titulo = t('exportar.relatorio_emprestimos');
    } else if (filtros.tipoDados === 'conferencias') {
        cabecalho = ['data', 'conferido_por', 'categoria', 'modelo', 'esperado', 'contado', 'diferenca', 'total_antes', 'total_depois'].map((c) => t(`exportar.conferencia_${c}`));
        linhas = linhasConferencias(await prepararConferencias(filtros.dataInicial, filtros.dataFinal));
        prefixoArquivo = 'conferencias';
        titulo = t('exportar.conferencias');
    } else {
        throw new Error('Tipo de dados inválido para exportação.');
    }

    if (!linhas.length) {
        throw new Error('exportar.sem_registros');
    }

    const nomeBase = `${prefixoArquivo}-eduassets-${diaLocal()}`;

    if (filtros.formato === 'csv') {
        const matriz = montarMatrizCompleta(cabecalho, linhas, secoes, filtros.observacao, comAutoria);
        baixarArquivoCsv(gerarLinhasCsv(matriz), `${nomeBase}.csv`);
        return;
    }

    if (filtros.formato === 'excel') {
        const matriz = montarMatrizCompleta(cabecalho, linhas, secoes, filtros.observacao, comAutoria);
        const buffer = await gerarArquivoXlsx(matriz, 'Dados');
        baixarArquivoXlsx(buffer, `${nomeBase}.xlsx`);
        return;
    }

    const secoesPdf: PdfTabelaSecao[] = secoes.map((secao) => ({
        titulo: `${secao.titulo} (${secao.linhas.length})`,
        corRgb: secao.corRgb,
        cabecalho: cabecalhoOcorrencias(comAutoria),
        linhas: linhasSecaoParaMatriz(secao, comAutoria)
    }));

    await gerarBaixarPdf(titulo, cabecalho, linhas, `${nomeBase}.pdf`, filtros.observacao, secoesPdf);
}