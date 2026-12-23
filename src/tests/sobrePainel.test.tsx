// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { beforeAll, afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../core/docs/docsService.js', async (original) => ({ ...await original<object>(), preloadAllDocuments: vi.fn() }));

import { getDocsRegistry } from '../core/docs/registry.js';
import { carregarIngles, definirIdioma } from '../core/state/i18nStore.js';
import { SobrePainel } from '../features/sobre/SobrePainel.js';

beforeAll(carregarIngles);

describe('Ajuda', () => {
    afterEach(() => { cleanup(); definirIdioma('pt'); });

    it('offers every registered document, and follows the language on screen', () => {
        const { container } = render(<SobrePainel />);
        for (const idioma of ['pt', 'en'] as const) {
            act(() => definirIdioma(idioma));
            const titulos = [...container.querySelectorAll('.sobre-doc-tile-nome')].map((el) => el.textContent);
            expect(titulos.sort()).toEqual(getDocsRegistry(idioma).map((d) => d.title).sort());
        }
    });
});
