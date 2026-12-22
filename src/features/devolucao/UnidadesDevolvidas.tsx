import { textoDevolvidos } from './quantidades.js';
import type { LoanItemUI } from '../../types/index.js';

/** "27 de 28 devolvidos" under an item that came back in part; nothing otherwise. */
export function UnidadesDevolvidas({ item }: { item: LoanItemUI }) {
    const texto = textoDevolvidos(item);
    return texto ? <span className="detalhe-item-devolvidos shrink-0 text-sm text-muted tabular-nums">{texto}</span> : null;
}
