import { Component, createRef, type HTMLAttributes, type Ref } from 'react';
import { animarMudanca, medirLista, type MedidasLista } from '../../core/ui/motion.js';

interface Props extends HTMLAttributes<HTMLDivElement> {
    /** Selector of the rows; each one needs `data-id` (and the same value as React key). */
    seletor: string;
    refLista?: Ref<HTMLDivElement>;
    [dado: `data-${string}`]: string | undefined;
}

type Antes = { medidas: MedidasLista; escondida: boolean };

/**
 * List container whose rows leave, slide and arrive animated (see animarLista). A class because measuring right
 * before the DOM changes needs getSnapshotBeforeUpdate, which hooks do not have.
 */
export class ListaAnimada extends Component<Props> {
    private readonly el = createRef<HTMLDivElement>();

    override getSnapshotBeforeUpdate(): Antes | null {
        const escondida = !this.el.current?.getClientRects().length;
        const medidas = medirLista(this.el.current, this.props.seletor);
        return medidas && { medidas, escondida };
    }

    override componentDidUpdate(_antes: Props, _estado: unknown, antes: Antes | null): void {
        const el = this.el.current;
        // A list shown or hidden by this update (tab switch) has one side measured as all zeros: nothing to glide.
        if (el && antes && antes.escondida === !el.getClientRects().length) animarMudanca(el, this.props.seletor, antes.medidas);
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
