import { montar } from '../../shared/react/montar.js';
import { LeitorDocumentacao } from './LeitorDocumentacao.js';
import { NaoEncontradaPainel } from './NaoEncontradaPainel.js';
import { SobrePainel } from './SobrePainel.js';

export { abrirDocumentacao } from './leitor.js';

export function initDocumentation(): void {
    montar('panel-sobre', SobrePainel);
    montar('panel-404', NaoEncontradaPainel);
    montar('raiz-documentacao', LeitorDocumentacao);
}
