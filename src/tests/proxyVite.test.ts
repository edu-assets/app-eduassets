import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('development proxy', () => {
    it('forwards every API path the client uses', () => {
        const codigo = readdirSync('src/core/api').map((nome) => readFileSync(`src/core/api/${nome}`, 'utf8')).join('\n');
        const usados = new Set([...codigo.matchAll(/['"`](\/[a-z][a-z-]+)(?=[/?'"`$])/g)].map(([, caminho]) => caminho));
        const config = readFileSync('vite.config.ts', 'utf8');
        expect(usados.size).toBeGreaterThan(8);
        expect([...usados].filter((caminho) => !config.includes(`'${caminho}':`))).toEqual([]);
    });
});
