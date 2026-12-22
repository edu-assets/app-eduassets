import { useLayoutEffect, useRef, type InputHTMLAttributes, type RefObject } from 'react';
import type { FlatpickrInstance } from '../../core/ui/datepicker.js';
import { Icone } from './Icone.js';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange' | 'className'> {
    /** Creates the picker (criarDataAutoPicker, criarDataHoraPicker or criarDataPicker). Called once, on mount:
     * callbacks inside it must read the latest state (useUltimo). */
    criar: (input: HTMLInputElement) => Promise<FlatpickrInstance>;
    /** Gets the picker when it is ready, null after it is destroyed. */
    refPicker?: RefObject<FlatpickrInstance | null>;
    /** Constant: flatpickr and the "automatic" clock add and remove classes themselves. */
    classeInicial?: string;
    semIcone?: boolean;
}

/**
 * Date field: flatpickr owns the input, its value and its siblings (native input on phones, visible twin), so the
 * input is uncontrolled and keeps the `.campo-data` span to itself.
 */
export function CampoData({ criar, refPicker, classeInicial, semIcone = false, ...resto }: Props) {
    const input = useRef<HTMLInputElement>(null);
    // Layout effect: the picker must give the input back before React removes it.
    useLayoutEffect(() => {
        let montado = true;
        let picker: FlatpickrInstance | null = null;
        void criar(input.current!).then((criado) => {
            if (!montado) { criado.destroy(); return; }
            picker = criado;
            if (refPicker) refPicker.current = criado;
        });
        return () => {
            montado = false;
            picker?.destroy();
            if (refPicker) refPicker.current = null;
        };
    }, []);
    return <><input autoComplete="off" {...resto} type="text" className={classeInicial} ref={input} />{!semIcone && <Icone nome="calendar_month" className="campo-data-icone" />}</>;
}
