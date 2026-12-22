import { t } from '../../core/state/i18nStore.js';
import { limparErroCampo, mostrarErroCampo } from '../../shared/forms/fieldErrors.js';

export { limparErroCampo };

export type CampoModal = HTMLSelectElement | HTMLInputElement;

// Obrigatórios conforme o schema da API (ocorrenciaCreateSchema): equipamento
// (categoria + modelo), problema e ao menos um número de identificação. Os campos vêm nesta ordem.
const ERROS = [
    'controle.erro_categoria_obrigatoria',
    'controle.erro_modelo_obrigatorio',
    'controle.erro_numero_obrigatorio',
    'controle.erro_problema_obrigatorio'
];

export function limparErrosModal(campos: CampoModal[]): void {
    campos.forEach(limparErroCampo);
}

/** Valida os campos obrigatórios; foca o primeiro inválido e retorna false se houver erro. */
export function validarModal(campos: CampoModal[]): boolean {
    let primeiro: CampoModal | null = null;
    campos.forEach((campo, i) => {
        if (campo.value.trim()) {
            limparErroCampo(campo);
            return;
        }
        mostrarErroCampo(campo, t(ERROS[i]));
        primeiro ??= campo;
    });
    (primeiro as CampoModal | null)?.focus();
    return primeiro === null;
}
