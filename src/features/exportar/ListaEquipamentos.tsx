import { cx } from '../../shared/react/classes.js';
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { getEquipamentos, subscribe as subscribeEquipamentos } from '../../core/state/equipamentoStore.js';
import { t } from '../../core/state/i18nStore.js';
import { limparErroCampo, mostrarErroCampo } from '../../shared/forms/fieldErrors.js';
import { useIdioma } from '../../shared/react/hooks.js';
import type { Equipamento } from '../../types/index.js';

/** Which equipment goes into the report: all checked by default. */
export function ListaEquipamentos({ equipamentos, desmarcados, aoMudar, visivel, refLista }: {
    equipamentos: Equipamento[];
    desmarcados: ReadonlySet<string>;
    aoMudar: (desmarcados: Set<string>) => void;
    visivel: boolean;
    refLista: RefObject<HTMLDivElement | null>;
}) {
    const idioma = useIdioma();
    const todos = useRef<HTMLInputElement>(null);
    const total = equipamentos.length;
    const marcados = equipamentos.filter((e) => !desmarcados.has(String(e.id))).length;

    useLayoutEffect(() => { todos.current!.indeterminate = marcados > 0 && marcados < total; });

    // Forget the unchecked ids that left the list: if they come back, they come back checked.
    const atuais = useRef({ desmarcados, aoMudar });
    useLayoutEffect(() => { atuais.current = { desmarcados, aoMudar }; });
    useEffect(() => subscribeEquipamentos(() => {
        const { desmarcados, aoMudar } = atuais.current;
        const ids = new Set(getEquipamentos().map((e) => String(e.id)));
        aoMudar(new Set([...desmarcados].filter((id) => ids.has(id))));
    }), []);

    // The inline warning is written outside React: translate it on a language switch.
    useEffect(() => {
        const lista = refLista.current!;
        if (lista.hasAttribute('aria-invalid')) mostrarErroCampo(lista, t('feedback.selecione_equipamento_exportar'));
    }, [idioma]);

    function alterar(proximos: Set<string>): void {
        limparErroCampo(refLista.current!);
        aoMudar(proximos);
    }

    function alternar(id: string): void {
        const proximos = new Set(desmarcados);
        if (!proximos.delete(id)) proximos.add(id);
        alterar(proximos);
    }

    return (
        <div className={cx('exportar-equip-wrap', !visivel && 'is-hidden')} id="exportar-equip-wrap">
            <div className="exportar-equip-header">
                <label className="exportar-equip-selecionar-todos">
                    <input type="checkbox" id="exportar-equip-todos" ref={todos} checked={total > 0 && marcados === total}
                        onChange={(e) => alterar(new Set(e.target.checked ? [] : equipamentos.map((eq) => String(eq.id))))} />
                    {' '}
                    <span>{t('shell.selecionar_todos')}</span>
                </label>
                {' '}
                <span className="exportar-equip-contagem" id="exportar-equip-contagem">
                    {t('exportar.selecionados_de_total').replace('{selecionados}', String(marcados)).replace('{total}', String(total))}
                </span>
            </div>
            <div className="exportar-equip-list" id="exportar-equip-list" ref={refLista}>
                {equipamentos.map((e) => (
                    <label key={e.id} className="exportar-equip-item">
                        <input type="checkbox" className="exportar-equip-checkbox" value={e.id}
                            checked={!desmarcados.has(String(e.id))} onChange={() => alternar(String(e.id))} />
                        {' '}
                        <span>{`${e.modelo} — ${e.categoria?.nome ?? ''}`}</span>
                    </label>
                ))}
            </div>
        </div>
    );
}
