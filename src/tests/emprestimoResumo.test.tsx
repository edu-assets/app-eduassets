// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ListaResumo, ResumoItens } from '../features/emprestimo/Resumo.js';
import { t } from '../core/state/i18nStore.js';

const itens = (qtd: number) => Array.from({ length: qtd }, (_, i) => ({ id: i + 1, nome: `Item ${i + 1}`, quantidade: 1 }));
const linhas = () => [...document.querySelectorAll('.emprestimo-resumo-itens-linha')].map((el) => el.textContent);
const botao = () => document.querySelector<HTMLButtonElement>('.emprestimo-resumo-mais');

describe('Resumo do empréstimo: itens', () => {
    afterEach(cleanup);

    it('no items yet: the summary flags it as missing (F11)', () => {
        const { rerender } = render(<ResumoItens itens={[]} />);
        const dd = document.getElementById('emprestimo-resumo-itens')!;
        expect(dd.classList.contains('is-falta')).toBe(true);
        expect(dd.textContent).toContain(t('emprestimo.resumo_falta_itens'));
        rerender(<ResumoItens itens={itens(1)} />);
        expect(dd.classList.contains('is-falta')).toBe(false);
        expect(dd.textContent).toBe('1x Item 1');
    });

    it('up to three kinds of item: every one listed, no toggle', () => {
        render(<ResumoItens itens={itens(3)} />);
        expect(linhas()).toEqual(['1x Item 1', '1x Item 2', '1x Item 3']);
        expect(botao()).toBeNull();
    });

    it('past three: "…" opens the full list and closes it again', () => {
        const { rerender } = render(<ResumoItens itens={itens(5)} />);
        expect(linhas()).toHaveLength(3);
        expect(botao()!.textContent).toContain('…');
        expect(botao()!.getAttribute('aria-expanded')).toBe('false');

        fireEvent.click(botao()!);
        expect(linhas()).toEqual(['1x Item 1', '1x Item 2', '1x Item 3', '1x Item 4', '1x Item 5']);
        expect(botao()!.getAttribute('aria-expanded')).toBe('true');
        expect(document.activeElement).toBe(botao());

        rerender(<ResumoItens itens={itens(5)} />);
        expect(linhas()).toHaveLength(5);

        fireEvent.click(botao()!);
        expect(linhas()).toHaveLength(3);
    });

    it('back to three or fewer: the open state is forgotten', () => {
        const { rerender } = render(<ResumoItens itens={itens(4)} />);
        fireEvent.click(botao()!);
        rerender(<ResumoItens itens={itens(3)} />);
        expect(botao()).toBeNull();
        rerender(<ResumoItens itens={itens(4)} />);
        expect(linhas()).toHaveLength(3);
    });

    it('empty required fields read as missing, filled ones show the value (F11)', () => {
        const { rerender } = render(<ListaResumo responsavel="" solicitante="  " itens={[]} data="" prazo={null} />);
        const campos = ['responsavel', 'solicitante', 'itens', 'data', 'prazo'].map((c) => document.getElementById(`emprestimo-resumo-${c}`)!);
        campos.forEach((dd) => {
            expect(dd.classList.contains('is-falta')).toBe(true);
            expect(dd.querySelector('.material-symbols-outlined')?.textContent).toBe('error');
        });
        rerender(<ListaResumo responsavel="Ana" solicitante=" Beto " itens={itens(1)} data="22/12/2026, 09:00" prazo={new Date(2026, 11, 22, 10, 20)} />);
        campos.forEach((dd) => expect(dd.classList.contains('is-falta')).toBe(false));
        expect(campos[1].textContent).toBe('Beto');
    });
});
