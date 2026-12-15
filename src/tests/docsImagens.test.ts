// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { renderizarMarkdown } from '../core/docs/markdownRenderer.js';

// The user manual carries screenshots under public/docs/manual/<lang>/; the in-app reader must load them from /docs/.
describe('imagens nos documentos', () => {
    it('aponta imagens relativas para /docs/ e mantém as absolutas', async () => {
        const { html } = await renderizarMarkdown('![Início](manual/pt/02-inicio.png)\n\n![Outra](./manual/en/02-inicio.png)\n\n![Raiz](/assets/x.png)');
        expect(html).toContain('src="/docs/manual/pt/02-inicio.png"');
        expect(html).toContain('src="/docs/manual/en/02-inicio.png"');
        expect(html).toContain('src="/assets/x.png"');
        expect(html).toContain('class="doc-image"');
    });
});
