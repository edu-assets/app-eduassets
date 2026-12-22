import { expect, it } from 'vitest';
import indexHtml from '../../index.html?raw';
import headers from '../../public/_headers?raw';

// Changing the inline script of index.html without its hash makes the browser block it, in production only.
it('the CSP allows every inline script of index.html by its hash', async () => {
    const scriptSrc = headers.match(/script-src ([^;]+)/)![1];
    const scripts = [...indexHtml.replace(/\r\n/g, '\n').matchAll(/<script>([\s\S]*?)<\/script>/g)];
    expect(scripts.length).toBeGreaterThan(0);
    for (const [, corpo] of scripts) {
        const resumo = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(corpo)));
        expect(scriptSrc).toContain(`'sha256-${btoa(String.fromCharCode(...resumo))}'`);
    }
});
