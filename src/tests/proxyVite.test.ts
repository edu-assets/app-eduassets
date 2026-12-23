import { describe, expect, it } from 'vitest';
import config from '../../vite.config.ts?raw';

const API_SOURCES = import.meta.glob<string>('../core/api/*.ts', { query: '?raw', import: 'default', eager: true });

describe('development proxy', () => {
    it('forwards every API path the client uses', () => {
        const codigo = Object.values(API_SOURCES).join('\n');
        const usados = new Set([...codigo.matchAll(/['"`](\/[a-z][a-z-]+)(?=[/?'"`$])/g)].map(([, caminho]) => caminho));
        expect(usados.size).toBeGreaterThan(8);
        expect([...usados].filter((caminho) => !config.includes(`'${caminho}':`))).toEqual([]);
    });
});
