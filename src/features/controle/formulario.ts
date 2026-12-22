import { PROBLEMAS, type Tipo } from './constantes.js';
import { categoriaDoEquipamento, listarCategoriasDisponiveis, listarEquipamentosPorCategoria } from './service.js';
import type { OcorrenciaUI } from '../../types/index.js';

/** The "new / edit record" dialog. */
export interface Formulario {
    aberto: boolean;
    /** Grows on every opening: old errors are cleared then. */
    pedido: number;
    /** Opened with the model already chosen: the number is what is left to type. */
    focarNumero: boolean;
    /** Type of the last record opened; it is the one suggested by the "Registrar ocorrência" menu. */
    tipo: Tipo | null;
    idEditando: number | null;
    categoria: string;
    modelo: string;
    numero: string;
    problema: string;
    descricao: string;
    /** Model whose known numbers are suggested in "Número". */
    sugestoesDe: string;
}

export const FORMULARIO_INICIAL: Formulario = {
    aberto: false, pedido: 0, focarNumero: false, tipo: null, idEditando: null,
    categoria: '', modelo: '', numero: '', problema: '', descricao: '', sugestoesDe: ''
};

const temModelo = (categoria: string, id: string): boolean =>
    listarEquipamentosPorCategoria(categoria || null).some((eq) => String(eq.id) === id);

/** A category change keeps the chosen model only when it belongs to it. */
export function escolherCategoria(f: Formulario, categoria: string): Formulario {
    const modelo = temModelo(categoria, f.modelo) ? f.modelo : '';
    return { ...f, categoria, modelo, sugestoesDe: modelo };
}

/** O modelo escolhido define a categoria e as sugestões de número. */
export function escolherModelo(f: Formulario, modelo: string): Formulario {
    return { ...f, modelo, categoria: (modelo && categoriaDoEquipamento(modelo)) || f.categoria, sugestoesDe: modelo };
}

export function formularioNovo(anterior: Formulario, tipo: Tipo, equipamentoId: string | null = null): Formulario {
    const limpo = { ...FORMULARIO_INICIAL, aberto: true, pedido: anterior.pedido + 1, tipo };
    if (!equipamentoId || !temModelo('', equipamentoId)) return limpo;
    return { ...escolherModelo(limpo, equipamentoId), focarNumero: true };
}

export function formularioEdicao(anterior: Formulario, tipo: Tipo, registro: OcorrenciaUI): Formulario {
    const id = String(registro.equipamentoId);
    return {
        aberto: true,
        pedido: anterior.pedido + 1,
        focarNumero: false,
        tipo,
        idEditando: registro.id,
        categoria: listarCategoriasDisponiveis().includes(registro.categoria) ? registro.categoria : '',
        modelo: temModelo(registro.categoria, id) ? id : '',
        numero: registro.numero,
        problema: registro.problema in PROBLEMAS ? registro.problema : '',
        descricao: registro.descricao,
        sugestoesDe: anterior.sugestoesDe
    };
}
