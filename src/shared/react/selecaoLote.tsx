import { useState } from 'react';
import { t } from '../../core/state/i18nStore.js';
import { Icone } from './Icone.js';

export interface SelecaoLote {
    ids: string[];
    tem: (id: string | number) => boolean;
    alternar: (id: string | number) => void;
    limpar: () => void;
}

/** Rows picked for a bulk action. `presentes`: ids on the list now; the ones that left are dropped (with `esquecer`, for good:
 * they do not come back picked when a search or a tab brings the row back). */
export function useSelecaoLote(presentes: Array<string | number>, esquecer = false): SelecaoLote {
    const [marcados, setMarcados] = useState<ReadonlySet<string>>(new Set());
    const naLista = new Set(presentes.map(String));
    const ids = [...marcados].filter((id) => naLista.has(id));
    if (esquecer && ids.length < marcados.size) setMarcados(new Set(ids));
    return {
        ids,
        tem: (id) => marcados.has(String(id)) && naLista.has(String(id)),
        alternar: (id) => setMarcados(() => {
            const novo = new Set(ids);
            if (!novo.delete(String(id))) novo.add(String(id));
            return novo;
        }),
        limpar: () => setMarcados(new Set()),
    };
}

interface BarraProps {
    selecao: SelecaoLote;
    /** i18n key and icon of the bulk action. */
    rotulo: string;
    icone: string;
    /** The selection is cleared when it resolves true. */
    aoExecutar: (ids: string[]) => Promise<boolean>;
}

/** Bar at the bottom of the list, only while something is selected (guests never see it: CSS on body.guest-mode). */
export function BarraLote({ selecao, rotulo, icone, aoExecutar }: BarraProps) {
    const [ocupada, setOcupada] = useState(false);
    const executar = async (): Promise<void> => {
        setOcupada(true);
        try {
            if (await aoExecutar(selecao.ids)) selecao.limpar();
        } finally {
            setOcupada(false);
        }
    };
    return (
        <div className="lote-barra" role="region" aria-label={t(rotulo)} hidden={!selecao.ids.length}>
            <span className="lote-contagem" aria-live="polite">{t('lote.n_selecionados').replace('{n}', String(selecao.ids.length))}</span>
            <button type="button" className="btn btn-neutral btn-sm lote-limpar" onClick={selecao.limpar}>{t('lote.limpar')}</button>
            <button type="button" className="btn btn-primary btn-sm lote-acao" disabled={ocupada} onClick={() => { void executar(); }}>
                <Icone nome={icone} />{t(rotulo)}
            </button>
        </div>
    );
}
