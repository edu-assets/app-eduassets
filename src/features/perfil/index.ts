import { montar } from '../../shared/react/montar.js';
import { ContaPainel } from './ContaPainel.js';

export function initPerfil(): void {
    montar('panel-conta', ContaPainel);
}
