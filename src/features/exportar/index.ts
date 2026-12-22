import { montar } from '../../shared/react/montar.js';
import { ExportarPainel } from './ExportarPainel.js';

export function initExportar(): void {
    montar('panel-exportar', ExportarPainel);
}
