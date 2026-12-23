import { getEquipamentos } from '../../core/state/equipamentoStore.js';
import { getLoansAbertos } from '../../core/state/loanStore.js';
import { getOcorrenciasPorTipo } from '../../core/state/ocorrenciasStore.js';
import { gerarLinhasCsv, baixarArquivoCsv } from '../../core/services/csv.js';
import { contarEmprestadoPorEquipamento, contarManutencaoPorEquipamento } from '../../core/utils/estoque.js';
import { diaLocal } from '../../core/utils/diaLocal.js';
import { t } from '../../core/state/i18nStore.js';
import type { Equipamento, LoanUI, OcorrenciaUI, ResumoDashboard } from '../../types/index.js';

/* ===== Data processing: calculations, data transformations ===== */

export function calcularResumo(equipamentos: Equipamento[]): ResumoDashboard {
    const emprestadoPorEquipamento = contarEmprestadoPorEquipamento(getLoansAbertos());
    const manutencaoPorEquipamento = contarManutencaoPorEquipamento(getOcorrenciasPorTipo('manutencao'));

    let totalGeral = 0;
    let dispGeral = 0;
    let quebGeral = 0;
    let emprestGeral = 0;
    let manutGeral = 0;

    equipamentos.forEach((equipamento) => {
        // Rule 3 (14/12): inactive equipment leaves the totals.
        if (equipamento.ativo === false) return;
        const id = String(equipamento.id);
        totalGeral += Number(equipamento.quantidadeTotal) || 0;
        dispGeral += Number(equipamento.quantidadeDisponivel) || 0;
        quebGeral += Number(equipamento.quantidadeQuebrada) || 0;
        emprestGeral += emprestadoPorEquipamento.get(id) ?? 0;
        manutGeral += manutencaoPorEquipamento.get(id) ?? 0;
    });

    return {
        total: totalGeral,
        disponivel: dispGeral,
        emprestado: emprestGeral,
        manutencao: manutGeral,
        quebrado: quebGeral
    };
}

/** Units on loan and in open maintenance per equipment id, for the Estoque columns. */
export function contagensEstoque(): { emprestado: Map<string, number>; manutencao: Map<string, number> } {
    return {
        emprestado: contarEmprestadoPorEquipamento(getLoansAbertos()),
        manutencao: contarManutencaoPorEquipamento(getOcorrenciasPorTipo('manutencao'))
    };
}

export function calcularEmprestado(equipamento: Equipamento, loansAbertos: LoanUI[] = getLoansAbertos()): number {
    return contarEmprestadoPorEquipamento(loansAbertos).get(String(equipamento.id)) ?? 0;
}

export function calcularManutencao(
    equipamento: Equipamento,
    ocorrenciasManutencao: OcorrenciaUI[] = getOcorrenciasPorTipo('manutencao')
): number {
    return contarManutencaoPorEquipamento(ocorrenciasManutencao).get(String(equipamento.id)) ?? 0;
}

export function buscarEquipamentoPorId(
    id: string | number,
    equipamentos: Equipamento[] = getEquipamentos()
): Equipamento | null {
    return equipamentos.find((equipamento) => String(equipamento.id) === String(id)) ?? null;
}

export function gerarCsvEstoque(equipamentos: Equipamento[]): string {
    const manutencaoPorEquipamento = contarManutencaoPorEquipamento(getOcorrenciasPorTipo('manutencao'));

    const linhas = equipamentos.map((equipamento) => [
        equipamento.modelo,
        equipamento.categoria?.nome ?? '',
        equipamento.quantidadeTotal,
        equipamento.quantidadeDisponivel,
        manutencaoPorEquipamento.get(String(equipamento.id)) ?? 0,
        equipamento.quantidadeQuebrada
    ]);

    return gerarLinhasCsv([['exportar.uso_modelo', 'exportar.uso_categoria', 'exportar.uso_valor', 'dashboard.disponivel', 'dashboard.manutencao', 'dashboard.quebrado'].map(t), ...linhas]);
}

/* ===== Actions ===== */

export function exportarEstoqueCsv(equipamentos: Equipamento[]): void {
    const csv = gerarCsvEstoque(equipamentos);
    const nomeArquivo = `estoque-eduassets-${diaLocal()}.csv`;
    baixarArquivoCsv(csv, nomeArquivo);
}

/* ===== Filtering ===== */

export function filtrarEquipamentos(equipamentos: Equipamento[], termo: string): Equipamento[] {
    if (!termo.trim()) return equipamentos;
    const termoMin = termo.toLowerCase();
    
    return equipamentos.filter((eq) =>
        (eq.modelo || '').toLowerCase().includes(termoMin) ||
        (eq.categoria?.nome || '').toLowerCase().includes(termoMin)
    );
}

export function filtrarHistorico(loans: LoanUI[], termo: string): LoanUI[] {
    if (!termo.trim()) return loans;
    const termoMin = termo.toLowerCase();
    
    return loans.filter((loan) => 
        String(loan.numero).includes(termoMin) ||
        (loan.aluno || '').toLowerCase().includes(termoMin) ||
        (loan.responsavel || '').toLowerCase().includes(termoMin)
    );
}