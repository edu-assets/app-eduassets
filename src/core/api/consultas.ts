import { http } from './apiClient.js';

export type EntidadeAuditoria = 'Emprestimo' | 'Ocorrencia' | 'Equipamento' | 'Categoria' | 'Responsavel' | 'Usuario' | 'Conferencia' | 'GradeHoraria';

/** Ids, quantities, dates, status and flags before and after a change; never names or free text. */
export interface DetalhesAuditoria {
    antes?: Record<string, unknown>;
    depois?: Record<string, unknown>;
}

export interface RegistroAuditoria {
    id: number;
    criadoEm: string;
    ator: { id: number; nome: string };
    acao: string;
    entidade: EntidadeAuditoria;
    entidadeId: number;
    campos: string[];
    detalhes: DetalhesAuditoria | null;
}

export interface PaginaAuditoria {
    itens: RegistroAuditoria[];
    proximoCursor: number | null;
    /** Current name of each record on the page, by entity and id. A deleted record has none. */
    nomes: Record<EntidadeAuditoria, Record<number, string>>;
}

export interface FiltrosAuditoria {
    entidade?: EntidadeAuditoria;
    ator?: number;
    /** ISO date and time with offset. */
    de?: string;
    ate?: string;
}

const consulta = (parametros: object): string => {
    const query = new URLSearchParams();
    Object.entries(parametros).forEach(([chave, valor]) => { if (valor !== undefined && valor !== null && valor !== '') query.set(chave, String(valor)); });
    return query.toString();
};

/** Administrators only. Newest first; pass `proximoCursor` for the next page. */
export function listarAuditoria(filtros: FiltrosAuditoria, cursor: number | null = null, limit = 30): Promise<PaginaAuditoria> {
    return http.get<PaginaAuditoria>(`/auditoria?${consulta({ ...filtros, cursor, limit })}`);
}

export interface RelatorioUso {
    de: string;
    ate: string;
    totais: {
        emprestimos: number;
        unidades: number;
        emUso: number;
        /** Returned (or still out) more than 10 minutes after the expected return. */
        atrasos: number;
        naoRetirados: number;
        mediaMinutos: number | null;
    };
    ocorrencias: { observacoes: number; manutencoes: number; quebrados: number; baixas: number };
    porModelo: Array<{ equipamentoId: number; modelo: string; categoria: string; emprestimos: number; unidades: number; problemas: number; baixas: number }>;
    porResponsavel: Array<{ responsavelId: number; nome: string; emprestimos: number; unidades: number; atrasos: number }>;
    /** Pickups by hour of the day, school time; hours without pickups are absent. */
    porHora: Array<{ hora: number; emprestimos: number }>;
}

/** Staff only (a teacher gets 403). ISO dates with offset, at most 367 days apart. */
export function obterRelatorioUso(de: string, ate: string): Promise<RelatorioUso> {
    return http.get<RelatorioUso>(`/relatorios/uso?${consulta({ de, ate })}`);
}
