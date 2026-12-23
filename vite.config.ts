import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// package.json is the single source of truth for the project version (see scripts/set-version.mjs).
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  publicDir: 'public',
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/auth': 'http://127.0.0.1:3000',
      '/categorias': 'http://127.0.0.1:3000',
      '/equipamentos': 'http://127.0.0.1:3000',
      '/responsaveis': 'http://127.0.0.1:3000',
      '/usuarios': 'http://127.0.0.1:3000',
      '/emprestimos': 'http://127.0.0.1:3000',
      '/ocorrencias': 'http://127.0.0.1:3000',
      '/notificacoes': 'http://127.0.0.1:3000',
      '/auditoria': 'http://127.0.0.1:3000',
      '/relatorios': 'http://127.0.0.1:3000',
      '/grade-horaria': 'http://127.0.0.1:3000',
      '/conferencias': 'http://127.0.0.1:3000',
      '/sync': 'http://127.0.0.1:3000',
      '/health': 'http://127.0.0.1:3000',
      '/ready': 'http://127.0.0.1:3000',
      '/ws': {
        target: 'ws://127.0.0.1:3000',
        ws: true,
      },
    },
  },
  build: {
    outDir: 'dist',
  },
  test: {
    environment: 'node',
    include: ['src/tests/**/*.test.{ts,tsx}'],
    setupFiles: ['src/tests/preparo.ts'],
    // The first test of a file loads a whole screen; 5 s is short when the machine is also building.
    testTimeout: 15_000,
    // Real stylesheet text for src/tests/designTokens.test.ts (Vitest blanks CSS by default).
    css: { include: [/src\/styles\/.+\.css/] },
  },
});
