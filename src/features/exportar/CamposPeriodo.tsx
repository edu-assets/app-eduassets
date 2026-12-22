import { useEffect, useRef } from 'react';
import { criarDataPicker, definirDataDesativada, type FlatpickrInstance } from '../../core/ui/datepicker.js';
import { t } from '../../core/state/i18nStore.js';
import { CampoData } from '../../shared/react/CampoData.js';
import { useIdioma } from '../../shared/react/hooks.js';
import type { Periodo } from './periodo.js';

const CAMPOS = [
    ['inicial', 'data-inicial', 'shell.data_inicial'],
    ['final', 'data-final', 'shell.data_final']
] as const;

/**
 * The two date fields, with the app-language calendar: the final date cannot come before the initial one (and the
 * reverse), and a language switch rebuilds both in the new format, keeping the chosen dates.
 */
export function CamposPeriodo({ periodo, aoMudar, desativado }: {
    periodo: Periodo;
    aoMudar: (campo: keyof Periodo, valor: string) => void;
    desativado: boolean;
}) {
    const idioma = useIdioma();
    const pickers = useRef<Partial<Record<keyof Periodo, FlatpickrInstance>>>({});

    function limitar(): void {
        const { inicial, final } = pickers.current;
        if (!inicial?.input.isConnected || !final?.input.isConnected) return;
        final.set('minDate', inicial.input.value || undefined);
        inicial.set('maxDate', final.input.value || undefined);
    }

    async function criar(campo: keyof Periodo, input: HTMLInputElement): Promise<FlatpickrInstance> {
        input.addEventListener('change', () => {
            aoMudar(campo, input.value);
            limitar();
        });
        const picker = await criarDataPicker(input);
        // A newer language switch may already have replaced this field (CampoData then destroys the picker).
        if (input.isConnected) {
            pickers.current[campo] = picker;
            limitar();
        }
        return picker;
    }

    useEffect(() => {
        for (const picker of Object.values(pickers.current)) {
            if (picker.input.isConnected) definirDataDesativada(picker.input as HTMLInputElement, desativado);
        }
    }, [desativado]);

    return (
        <>
            {CAMPOS.map(([campo, id, rotulo]) => (
                <div key={campo} className="form-group">
                    {/* criarDataPicker points this label at the visible twin (`<id>-visivel`). */}
                    <label htmlFor={id}>{t(rotulo)}</label>
                    {' '}
                    <span className="campo-data">
                        <CampoData key={idioma} id={id} name={id} defaultValue={periodo[campo]} disabled={desativado}
                            criar={(input) => criar(campo, input)} />
                    </span>
                </div>
            ))}
        </>
    );
}
