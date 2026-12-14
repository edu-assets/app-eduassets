/** Pedido para abrir "Registrar ocorrência" vindo de outra tela (ex.: o detalhe de um empréstimo). */
export const EVENTO_REGISTRAR_OCORRENCIA = 'eduassets:registrar-ocorrencia';

export interface RegistrarOcorrenciaDetalhe {
    tipo: string;
    /** Modelo já escolhido; null quando o empréstimo tem mais de um modelo. */
    equipamentoId: string | null;
}
