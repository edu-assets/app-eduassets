import { montar } from '../../shared/react/montar.js';
import { InicioPainel } from './InicioPainel.js';

export function initInicio(): void {
    montar('panel-inicio', InicioPainel);
}
