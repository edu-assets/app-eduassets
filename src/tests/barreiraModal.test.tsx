// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { useEffect, useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Barreira } from '../shared/react/Barreira.js';
import { Modal } from '../shared/react/Modal.js';

afterEach(cleanup);

describe('Barreira', () => {
    it('keeps a render error inside its panel, and trying again brings the panel back', () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        let quebrado = true;
        const Painel = () => { if (quebrado) throw new Error('registro inválido'); return <p>ok</p>; };
        render(<><nav>menu</nav><Barreira><Painel /></Barreira></>);
        expect(document.querySelector('nav')).not.toBeNull();
        quebrado = false;
        fireEvent.click(document.querySelector('[data-load-retry]')!);
        expect(document.querySelector('p')!.textContent).toBe('ok');
    });
});

describe('Modal', () => {
    it('gives the focus back even when the content focused its own field on opening', () => {
        const Conteudo = ({ aberto }: { aberto: boolean }) => {
            const campo = useRef<HTMLInputElement>(null);
            useEffect(() => { if (aberto) campo.current!.focus(); }, [aberto]);
            return <input ref={campo} />;
        };
        const tela = (aberto: boolean) => <><button type="button">abrir</button><Modal id="m" aberto={aberto} aoFechar={() => undefined}><Conteudo aberto={aberto} /></Modal></>;
        const { rerender } = render(tela(false));
        const botao = document.querySelector('button')!;
        botao.focus();
        rerender(tela(true));
        expect(document.activeElement).toBe(document.querySelector('input'));
        rerender(tela(false));
        expect(document.activeElement).toBe(botao);
    });
});
