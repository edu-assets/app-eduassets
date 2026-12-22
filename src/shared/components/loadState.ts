import type { ChaveCarga, EstadoCarga } from '../../core/state/loadStatus.js';

/** Valor de contador enquanto os dados ainda não chegaram (ou falharam): "—" em vez de "0". */
export const CONTADOR_INDISPONIVEL = '—';

export function semDadosProntos(estado: EstadoCarga): boolean {
    return estado === 'carregando' || estado === 'erro';
}
