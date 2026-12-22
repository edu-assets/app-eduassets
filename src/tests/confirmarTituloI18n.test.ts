// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => localStorage.setItem('eduassets_lang', 'pt'));
import { initI18n } from '../core/state/i18nStore.js';
import { initConfirm, confirmarAcao } from '../core/ui/confirm.js';

describe('modal de confirmação + tradução automática', () => {
    it('mantém o título e a mensagem passados, sem voltar a "Excluir registro"', async () => {
        document.body.innerHTML = '<div id="raiz-confirmacao"></div>';
        initI18n();
        initConfirm();

        void confirmarAcao({
            titulo: 'agendamento.confirmar_titulo',
            mensagem: 'Mensagem qualquer',
            rotuloConfirmar: 'emprestimo.agendar',
            variante: 'info',
            icone: 'event_available'
        });
        await new Promise((r) => setTimeout(r, 0)); // deixa o MutationObserver rodar

        expect(document.getElementById('modal-confirmar-exclusao-titulo')!.textContent).toBe('Gostaria de agendar o uso desses equipamentos?');
        expect(document.querySelector('#modal-confirmar-exclusao .modal-subtitle')!.textContent).toBe('Mensagem qualquer');
    });
});
