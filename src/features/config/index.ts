import { montar } from '../../shared/react/montar.js';
import { ConfigPainel } from './ConfigPainel.js';

export function initConfig(): void {
    montar('panel-config', ConfigPainel);
}
