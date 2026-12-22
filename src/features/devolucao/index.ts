import { montar } from '../../shared/react/montar.js';
import { DevolucaoPainel } from './DevolucaoPainel.js';

export function initDevolucao(): void {
    montar('panel-devolucao', DevolucaoPainel);
}
