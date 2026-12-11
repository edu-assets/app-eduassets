import { describe, expect, it } from 'vitest';
import indexHtml from '../../index.html?raw';

/**
 * Titles that code rewrites per record must opt out of the automatic text translation; otherwise the i18n scan
 * adopts the first text as a key and puts it back (the agendamento panel kept saying "Detalhes do Empréstimo").
 */
describe('dynamic panel titles', () => {
    it.each(['devolucao-detalhe-titulo', 'dashboard-detalhe-titulo'])('%s carries data-i18n-exclude', (id) => {
        const tag = indexHtml.match(new RegExp(`<h3[^>]*id="${id}"[^>]*>`))?.[0] ?? '';
        expect(tag).toContain('data-i18n-exclude');
    });
});
