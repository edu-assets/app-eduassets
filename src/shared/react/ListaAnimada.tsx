import { Component, createRef, type HTMLAttributes, type Ref } from 'react';
import { animarMudanca, medirLista, type MedidasLista } from '../../core/ui/motion.js';

interface Props extends HTMLAttributes<HTMLDivElement> {
    /** Selector of the rows; each one needs `data-id` (and the same value as React key). */
    seletor: string;
    refLista?: Ref<HTMLDivElement>;
    /** What the list shows now, e.g. its ids. When given, only an update that changes it animates, and never one to '' (nothing to show). */
    versao?: string;
    [dado: `data-${string}`]: string | undefined;
}

/**
 * List container whose rows leave, slide and arrive animated (see animarLista). A class because measuring right
 * before the DOM changes needs getSnapshotBeforeUpdate, which hooks do not have.
 */
export class ListaAnimada extends Component<Props> {
    private readonly el = createRef<HTMLDivElement>();

    override getSnapshotBeforeUpdate(antes: Props): MedidasLista | null {
        const { versao } = this.props;
        if (versao !== undefined && (!versao || versao === antes.versao)) return null;
        return medirLista(this.el.current, this.props.seletor);
    }

    override componentDidUpdate(_antes: Props, _estado: unknown, medidas: MedidasLista | null): void {
        if (this.el.current && medidas) animarMudanca(this.el.current, this.props.seletor, medidas);
    }

    override render() {
        const { seletor: _seletor, versao: _versao, refLista, ...resto } = this.props;
        return (
            <div {...resto} ref={(no) => {
                this.el.current = no;
                if (typeof refLista === 'function') refLista(no); else if (refLista) refLista.current = no;
            }} />
        );
    }
}
