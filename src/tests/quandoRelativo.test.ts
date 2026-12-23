// @vitest-environment jsdom
import { beforeAll, describe, it, expect, beforeEach, vi } from 'vitest';

vi.hoisted(() => {
const store: Record<string, string> = {};
vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } });
});
import { carregarIngles, definirIdioma } from '../core/state/i18nStore.js';
import { formatarQuandoRelativo } from '../core/utils/quandoRelativo.js';

beforeAll(carregarIngles);

describe('formatarQuandoRelativo: a time never hides its day', () => {
  const ref = new Date(2026, 11, 14, 10, 0);
  beforeEach(() => definirIdioma('pt'));

  it('today and yesterday by name, other days as dd/mm', () => {
    expect(formatarQuandoRelativo(new Date(2026, 11, 14, 7, 40), ref)).toBe('Hoje 07:40');
    expect(formatarQuandoRelativo(new Date(2026, 11, 13, 16, 10), ref)).toBe('Ontem 16:10');
    expect(formatarQuandoRelativo(new Date(2026, 11, 12, 9, 0), ref)).toBe('12/12 09:00');
  });

  it('adds the year only for another year, and follows the language', () => {
    expect(formatarQuandoRelativo(new Date(2025, 11, 30, 9, 0), ref)).toBe('30/12/25 09:00');
    definirIdioma('en');
    expect(formatarQuandoRelativo(new Date(2026, 11, 13, 16, 10), ref)).toBe('Yesterday 04:10 PM');
  });

  it('empty or invalid values give an empty string', () => {
    expect(formatarQuandoRelativo(null, ref)).toBe('');
    expect(formatarQuandoRelativo('x', ref)).toBe('');
  });
});
