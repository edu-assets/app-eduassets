import { Component, type ReactNode } from 'react';
import { ErroCarga } from './estados.js';

/** A render error stays in its own panel (error with retry) or dialog (`silenciosa`: nothing) instead of blanking the app. */
export class Barreira extends Component<{ children: ReactNode; silenciosa?: boolean }, { falhou: boolean }> {
    state = { falhou: false };

    static getDerivedStateFromError(): { falhou: boolean } {
        return { falhou: true };
    }

    render(): ReactNode {
        if (!this.state.falhou) return this.props.children;
        return this.props.silenciosa ? null : <ErroCarga aoTentar={() => this.setState({ falhou: false })} />;
    }
}
