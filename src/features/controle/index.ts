import { montar } from '../../shared/react/montar.js';
import { ControlePainel } from './ControlePainel.js';
import { initMenusLegados } from './menus.js';

export function initControle(): void {
    montar('panel-controle', ControlePainel);
    initMenusLegados();
}
