import { Component, createRef, type HTMLAttributes, type Ref } from 'react';
import { animarMudanca, medirLista, type MedidasLista } from '../../core/ui/motion.js';

interface Props extends HTMLAttributes<HTMLDivElement> {
    /** Selector of the rows; each one needs `data-id` (and the same value as React key). */
    seletor: string;
    refLista?: Ref<HTMLDivElement>;
    [dado: `data-${string}`]: string | undefined;
}

/**
 * List container whose rows leave, slide and arrive animated (see animarLista). A class because measuring right
 * before the DOM changes needs getSnapshotBeforeUpdate, which hooks do not have.
 */
export class ListaAnimada extends Component<Props> {
    private readonly el = createRef<HTMLDivElement>();

    override getSnapshotBeforeUpdate(): MedidasLista | null {
        return medirLista(this.el.current, this.props.seletor);
    }

    override componentDidUpdate(_antes: Props, _estado: unknown, medidas: MedidasLista | null): void {
        if (this.el.current && medidas) animarMudanca(this.el.current, this.props.seletor, medidas);
    }

    override render() {
        const { seletor: _seletor, refLista, ...resto } = this.props;
        return (
            <div {...resto} ref={(no) => {
                this.el.current = no;
                if (typeof refLista === 'function') refLista(no); else if (refLista) refLista.current = no;
            }} />
        );
    }
}
