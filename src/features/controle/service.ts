import { getEquipamentos } from '../../core/state/equipamentoStore.js';
import { addOcorrencia, updateOcorrencia, deleteOcorrencia, resolveOcorrencia, getOcorrencias } from '../../core/state/ocorrenciasStore.js';
import type { DesfechoOcorrencia, TipoOcorrencia, ControleRegistroDados, OcorrenciaUpdatePayload, OcorrenciaUI, AgendamentoAfetado } from '../../types/index.js';

const TIPO_API_MAP: Record<string, TipoOcorrencia> = {
    observacao: 'OBSERVACAO',
    manutencao: 'MANUTENCAO',
    quebrado: 'QUEBRADO'
};

export function mapTipoApi(tipo: string): TipoOcorrencia {
    return TIPO_API_MAP[tipo] || 'OBSERVACAO';
}

export interface EquipamentoOpcao {
    id: number;
    modelo: string;
}

/** Sem categoria escolhida, lista todos os modelos (a categoria vem do modelo); com ela, só os da categoria. */
export function listarEquipamentosPorCategoria(categoriaNome: string | null): EquipamentoOpcao[] {
    return getEquipamentos()
        .filter((item) => !categoriaNome || item.categoria?.nome === categoriaNome)
        .map((item) => ({ id: item.id, modelo: item.modelo }))
        .sort((a, b) => a.modelo.localeCompare(b.modelo));
}

export function categoriaDoEquipamento(equipamentoId: string | number): string {
    return getEquipamentos().find((item) => String(item.id) === String(equipamentoId))?.categoria?.nome ?? '';
}

/** Números já registrados para o modelo, para sugerir no campo Número. */
export function numerosConhecidos(equipamentoId: string | number): string[] {
    const numeros = getOcorrencias()
        .filter((o) => String(o.equipamentoId) === String(equipamentoId) && o.numero)
        .map((o) => o.numero.trim());
    return [...new Set(numeros)].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

/** Devolve os agendamentos que a nova ocorrência deixou sem unidades suficientes (vazio na maioria dos casos). */
export async function adicionarRegistro(tipo: string, dados: ControleRegistroDados): Promise<AgendamentoAfetado[]> {
    const equipamentoId = Number(dados.equipamentoId);
    if (!equipamentoId) {
        throw new Error('controle.selecione_equipamento_valido');
    }

    return addOcorrencia({
        equipamentoId,
        tipo: mapTipoApi(tipo),
        problema: dados.problema,
        descricao: dados.descricao,
        numeros: [dados.numero]
    });
}

export async function editarRegistro(id: string | number, tipo: string, dados: ControleRegistroDados): Promise<AgendamentoAfetado[]> {
    const payload: OcorrenciaUpdatePayload = {
        ...(tipo === 'resolvidos' ? {} : { tipo: mapTipoApi(tipo) }),
        problema: dados.problema,
        descricao: dados.descricao,
        numero: dados.numero
    };

    if (tipo === 'resolvidos' && dados.medidas !== undefined) {
        payload.medidasTomadas = dados.medidas;
    }

    return updateOcorrencia(Number(id), payload);
}

export async function removerRegistro(id: string | number): Promise<void> {
    await deleteOcorrencia(Number(id));
}

export async function resolverRegistro(id: string | number, medidasTomadas: string, desfecho?: DesfechoOcorrencia): Promise<void> {
    await resolveOcorrencia(Number(id), medidasTomadas, desfecho);
}

export function listarCategoriasDisponiveis(): string[] {
    const categoriasUnicas = new Map<string, boolean>();
    getEquipamentos().forEach((equipamento) => {
        const nome = equipamento.categoria?.nome;
        if (nome && !categoriasUnicas.has(nome)) categoriasUnicas.set(nome, true);
    });
    return [...categoriasUnicas.keys()].sort();
}

/* ===== Filtering ===== */

export function filtrarOcorrencias(ocorrencias: OcorrenciaUI[], termo: string): OcorrenciaUI[] {
    if (!termo.trim()) return ocorrencias;
    const termoMin = termo.toLowerCase();

    return ocorrencias.filter((o) =>
        (o.categoria || '').toLowerCase().includes(termoMin) ||
        (o.modelo || '').toLowerCase().includes(termoMin) ||
        String(o.numero).toLowerCase().includes(termoMin) ||
        (o.descricao || '').toLowerCase().includes(termoMin) ||
        (o.problema || '').toLowerCase().includes(termoMin)
    );
}