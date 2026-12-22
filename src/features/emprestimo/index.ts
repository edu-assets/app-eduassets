import { montar } from '../../shared/react/montar.js';
import { EmprestimoPainel } from './EmprestimoPainel.js';

export function initEmprestimo(): void {
    montar('panel-emprestimo', EmprestimoPainel);
}
