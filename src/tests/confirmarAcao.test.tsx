// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => localStorage.setItem('eduassets_lang', 'pt'));
import { cleanup, render } from '@testing-library/react';
import { Confirmacao, confirmarAcao, confirmarExclusao } from '../core/ui/confirm.js';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const icone = (): HTMLElement => document.querySelector<HTMLElement>('#modal-confirmar-exclusao .modal-header-icon')!;
const aberto = (): boolean => $('modal-confirmar-exclusao').classList.contains('active');

beforeEach(() => {
    cleanup();
    render(<Confirmacao />);
});

describe('confirmarExclusao (atalho)', () => {
    it('abre com a variante de erro, resolve true ao confirmar e fecha', async () => {
        const promessa = confirmarExclusao({ titulo: 'Excluir ocorrência', mensagem: 'Esta ação não pode ser desfeita.', detalhes: <b id="d">x</b>, textoAtencao: 'Cuidado' });
        expect(aberto()).toBe(true);
        expect($('modal-confirmar-exclusao-titulo').textContent).toBe('Excluir ocorrência');
        expect(icone().classList.contains('modal-header-icon-error')).toBe(true);
        expect($('confirmar-exclusao-btn').classList.contains('btn-danger')).toBe(true);
        expect($('confirmar-exclusao-btn').textContent).toContain('Excluir ocorrência');
        expect($('confirmar-exclusao-detalhes').innerHTML).toContain('id="d"');
        expect($('confirmar-exclusao-callout').textContent).toContain('Cuidado');
        $('confirmar-exclusao-btn').click();
        await expect(promessa).resolves.toBe(true);
        expect(aberto()).toBe(false);
    });

    it('cancelar, fundo, Esc e o X do cabeçalho resolvem false', async () => {
        for (const fechar of [
            () => $('confirmar-exclusao-cancelar').click(),
            () => { const f = $('modal-confirmar-exclusao'); f.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); f.click(); },
            () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })),
            () => document.querySelector<HTMLElement>('#modal-confirmar-exclusao .modal-close-btn')!.click()
        ]) {
            const promessa = confirmarExclusao();
            fechar();
            await expect(promessa).resolves.toBe(false);
            expect(aberto()).toBe(false);
        }
    });
});

describe('confirmarAcao', () => {
    it.each([
        ['info', 'modal-header-icon-info', 'btn-primary', 'modal-callout-info'],
        ['warning', 'modal-header-icon-warning', 'btn-warning', 'modal-callout-warning'],
        ['error', 'modal-header-icon-error', 'btn-danger', 'modal-callout-error']
    ] as const)('variante %s troca ícone, botão e callout', async (variante, classe, botao, callout) => {
        const promessa = confirmarAcao({ titulo: 'T', mensagem: 'M', rotuloConfirmar: 'agendamento.sim', rotuloCancelar: 'agendamento.nao', variante, icone: 'event', textoAtencao: 'Atenção' });
        expect(icone().className).toContain(classe);
        expect(icone().className).not.toMatch(variante === 'info' ? /error|warning/ : variante === 'warning' ? /error|info/ : /warning|info/);
        expect($('confirmar-exclusao-btn').classList.contains(botao)).toBe(true);
        expect($('confirmar-exclusao-btn').classList.length).toBe(2);
        expect($('confirmar-exclusao-callout').classList.contains(callout)).toBe(true);
        expect(icone().textContent).toBe('event');
        expect($('confirmar-exclusao-btn').textContent).toContain('Sim');
        expect($('confirmar-exclusao-cancelar').textContent).toContain('Não');
        $('confirmar-exclusao-cancelar').click();
        await expect(promessa).resolves.toBe(false);
    });

    it('depois de uma ação com variante, confirmarExclusao volta ao visual de exclusão', async () => {
        const a = confirmarAcao({ titulo: 'T', mensagem: 'M', rotuloConfirmar: 'agendamento.sim', variante: 'info', icone: 'event', conteudo: { elemento: <input id="x" /> } });
        $('confirmar-exclusao-btn').click();
        await a;
        const e = confirmarExclusao();
        expect($('confirmar-exclusao-btn').classList.contains('btn-danger')).toBe(true);
        expect($('confirmar-exclusao-btn').classList.contains('btn-primary')).toBe(false);
        expect($('confirmar-exclusao-conteudo')).toBeNull();
        expect($('confirmar-exclusao-cancelar').textContent).toContain('Cancelar');
        $('confirmar-exclusao-cancelar').click();
        await e;
    });

    it('conteudo: valida antes de fechar, devolve os valores coletados e limpa ao fechar', async () => {
        const limpeza = vi.fn();
        const promessa = confirmarAcao({
            titulo: 'T', mensagem: 'M', rotuloConfirmar: 'agendamento.sim', variante: 'warning', icone: 'event_busy',
            conteudo: {
                elemento: <input id="campo" />,
                aoAbrir: () => limpeza,
                validar: (c) => c.querySelector<HTMLInputElement>('#campo')!.value !== '',
                coletar: (c) => ({ valor: c.querySelector<HTMLInputElement>('#campo')!.value })
            }
        });
        expect($('confirmar-exclusao-conteudo')).not.toBeNull();

        $('confirmar-exclusao-btn').click(); // inválido: continua aberto
        expect(aberto()).toBe(true);

        $<HTMLInputElement>('campo').value = 'ok';
        $('confirmar-exclusao-btn').click();
        await expect(promessa).resolves.toEqual({ valor: 'ok' });
        expect(aberto()).toBe(false);
        expect(limpeza).toHaveBeenCalledTimes(1);
        expect($('confirmar-exclusao-conteudo')).toBeNull();
    });

    it('Tab depois que o botão focado sumiu volta para a janela', async () => {
        void confirmarAcao({ titulo: 'T', mensagem: 'M', rotuloConfirmar: 'agendamento.sim', variante: 'info', icone: 'event' });
        (document.activeElement as HTMLElement | null)?.blur();
        const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
        document.body.dispatchEvent(tab);
        expect(tab.defaultPrevented).toBe(true);
        expect(document.activeElement!.closest('.modal-box')).not.toBeNull();
    });

    it('com coletar, cancelar resolve null', async () => {
        const promessa = confirmarAcao({
            titulo: 'T', mensagem: 'M', rotuloConfirmar: 'agendamento.sim', variante: 'info', icone: 'event',
            conteudo: { elemento: null, coletar: () => 1 }
        });
        $('confirmar-exclusao-cancelar').click();
        await expect(promessa).resolves.toBeNull();
    });

    it('uma nova confirmação cancela a pendente', async () => {
        const primeira = confirmarAcao({ titulo: 'A', mensagem: 'a', rotuloConfirmar: 'agendamento.sim', variante: 'info', icone: 'event' });
        const segunda = confirmarAcao({ titulo: 'B', mensagem: 'b', rotuloConfirmar: 'agendamento.sim', variante: 'info', icone: 'event' });
        await expect(primeira).resolves.toBe(false);
        expect(aberto()).toBe(true);
        $('confirmar-exclusao-btn').click();
        await expect(segunda).resolves.toBe(true);
    });
});
