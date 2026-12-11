import { criarDataPicker, type FlatpickrInstance } from '../../core/ui/datepicker.js';
import { subscribe as subscribeI18n } from '../../core/state/i18nStore.js';
import type { ExportarEls } from './render.js';

/**
 * Período do Exportar: the two dates use the app-language calendar (criarDataPicker), the final date cannot
 * come before the initial one (and the reverse), and a language switch rebuilds both in the new format.
 */
export function ligarDatasExportar(els: ExportarEls): void {
    let pickers: FlatpickrInstance[] = [];
    let geracao = 0;

    const limitar = (): void => {
        const [inicial, final] = pickers;
        if (!inicial || !final) return;
        final.set('minDate', els.dataInicialInput.value || undefined);
        inicial.set('maxDate', els.dataFinalInput.value || undefined);
    };

    const criar = async (): Promise<void> => {
        const minha = ++geracao;
        pickers.forEach((picker) => picker.destroy());
        pickers = [];
        const criados = await Promise.all([criarDataPicker(els.dataInicialInput), criarDataPicker(els.dataFinalInput)]);
        // A newer language switch already rebuilt them: drop these.
        if (minha !== geracao) {
            criados.forEach((picker) => picker.destroy());
            return;
        }
        pickers = criados;
        limitar();
    };

    els.dataInicialInput.addEventListener('change', limitar);
    els.dataFinalInput.addEventListener('change', limitar);
    void criar();
    subscribeI18n(() => { void criar(); });
}
