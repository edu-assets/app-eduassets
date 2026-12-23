import { t } from '../../core/state/i18nStore.js';
import { obterRelatorioUso, type RelatorioUso } from '../../core/api/consultas.js';
import { limiteDiaLocal } from '../../core/api/emprestimos.js';
import { gerarArquivoXlsx, baixarArquivoXlsx } from '../../core/services/excel.js';
import { gerarBaixarPdf } from '../../core/services/pdf.js';
import { diaLocal } from '../../core/utils/diaLocal.js';
import { periodoPadrao, textoIntervalo, type Periodo } from './periodo.js';
import type { FiltrosExportacao } from '../../types/index.js';

export interface TabelaUso {
    titulo: string;
    cabecalho: string[];
    linhas: Array<Array<string | number>>;
}

/** The report always needs a period: an empty field falls back to the current month. */
export function periodoDoRelatorio({ inicial, final }: Periodo): Periodo {
    const padrao = periodoPadrao();
    return { inicial: inicial || padrao.inicial, final: final || padrao.final };
}

function textoDuracao(minutos: number | null): string {
    if (minutos === null) return '—';
    const total = Math.round(minutos);
    const horas = Math.floor(total / 60);
    return horas ? `${horas} h ${total % 60} min` : `${total} min`;
}

const doisDigitos = (valor: number) => String(valor).padStart(2, '0');

export function montarTabelasUso({ totais, ocorrencias, porModelo, porResponsavel, porHora }: RelatorioUso): TabelaUso[] {
    const texto = (chave: string) => t(`exportar.uso_${chave}`);
    const tabela = (titulo: string, colunas: string[], linhas: TabelaUso['linhas']): TabelaUso =>
        ({ titulo: texto(titulo), cabecalho: colunas.map(texto), linhas });

    return [
        tabela('totais', ['indicador', 'valor'], [
            [texto('emprestimos'), totais.emprestimos],
            [texto('unidades'), totais.unidades],
            [texto('atrasos'), totais.atrasos],
            [texto('nao_retirados'), totais.naoRetirados],
            [texto('duracao_media'), textoDuracao(totais.mediaMinutos)],
            [texto('em_uso'), totais.emUso]
        ]),
        tabela('ocorrencias', ['indicador', 'valor'], [
            [texto('observacoes'), ocorrencias.observacoes],
            [texto('manutencoes'), ocorrencias.manutencoes],
            [texto('quebrados'), ocorrencias.quebrados],
            [texto('baixas'), ocorrencias.baixas]
        ]),
        tabela('por_modelo', ['modelo', 'categoria', 'emprestimos', 'unidades', 'problemas', 'baixas'],
            porModelo.map((m) => [m.modelo, m.categoria, m.emprestimos, m.unidades, m.problemas, m.baixas])),
        tabela('por_responsavel', ['responsavel', 'emprestimos', 'unidades', 'atrasos'],
            porResponsavel.map((r) => [r.nome, r.emprestimos, r.unidades, r.atrasos])),
        tabela('por_hora', ['horario', 'emprestimos'],
            porHora.map((h) => [`${doisDigitos(h.hora)}:00–${doisDigitos(h.hora)}:59`, h.emprestimos]))
    ];
}

export async function exportarRelatorioUso(filtros: FiltrosExportacao): Promise<void> {
    if (filtros.formato !== 'excel' && filtros.formato !== 'pdf') throw new Error('Formato de exportação inválido.');

    const periodo = periodoDoRelatorio({ inicial: filtros.dataInicial, final: filtros.dataFinal });
    const relatorio = await obterRelatorioUso(limiteDiaLocal(periodo.inicial, false), limiteDiaLocal(periodo.final, true));
    // A period can have occurrences without any new loan.
    if (!relatorio.totais.emprestimos && !Object.values(relatorio.ocorrencias).some(Boolean)) throw new Error('exportar.sem_registros');

    const titulo = `${t('exportar.relatorio_uso')} · ${textoIntervalo(periodo)}`;
    const nomeBase = `relatorio-uso-eduassets-${diaLocal()}`;
    const tabelas = montarTabelasUso(relatorio);
    const [totais, ...demais] = tabelas as [TabelaUso, ...TabelaUso[]];

    if (filtros.formato === 'excel') {
        const nota = filtros.observacao ? [[`${t('dashboard.observacao')}: ${filtros.observacao}`], []] : [];
        const [primeira, ...outras] = tabelas.map((tabela, i) => ({
            nome: tabela.titulo,
            matriz: [...(i === 0 ? [[titulo], [], ...nota] : []), tabela.cabecalho, ...tabela.linhas]
        }));
        const buffer = await gerarArquivoXlsx(primeira!.matriz, primeira!.nome, outras);
        baixarArquivoXlsx(buffer, `${nomeBase}.xlsx`);
        return;
    }

    await gerarBaixarPdf(titulo, totais.cabecalho, totais.linhas, `${nomeBase}.pdf`, filtros.observacao,
        demais.map((tabela) => ({ ...tabela, corRgb: [37, 99, 235], larguraAutomatica: true })));
}
