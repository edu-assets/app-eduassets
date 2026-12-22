import { montar } from '../../shared/react/montar.js';
import { CadastrosPainel } from './CadastrosPainel.js';

export function initCadastros(): void {
    montar('panel-cadastros', CadastrosPainel);
}
