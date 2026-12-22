import { describe, expect, it } from 'vitest';
import indexHtml from '../../index.html?raw';

/**
 * Design-system guard (see the local DESIGN.md): colors come only from the palette and roles,
 * layers only from the --z-* names, radii only on the 4/6/10/16 scale, and no pill radius. The palette files are the only ones allowed raw values.
 * Components may use only the utilities of base/tema.css: no arbitrary values, no Tailwind palette, no inline style.
 * PENDING lists the files not yet moved to the roles; it may only shrink, and it must be empty when the
 * redesign is done. EXCEPTIONS are owner-approved, counted per file.
 */
const STYLE_SOURCES = import.meta.glob<string>('../styles/**/*.css', { query: '?raw', import: 'default', eager: true });

const COMPONENT_SOURCES = import.meta.glob<string>(['../**/*.tsx', '!./**'], { query: '?raw', import: 'default', eager: true });

const PALETTE_FILES = new Set(['base/variables.css', 'base/semantic.css']);

const PENDING = new Set<string>([]);

const EXCEPTIONS: Record<string, Partial<Record<RuleName, number>>> = {
    // 2026-12-09: outlined "back to the site" link next to the logo on the login brand panel.
    // 2026-12-10: language switch identical to the site's LanguageSwitch (rounded-full), login and Configurações.
    'components/login-entry.css': { pill: 3 },
    'panels/config.css': { pill: 2 },
};

type RuleName = 'raw color' | 'numeric z-index' | 'pill' | 'off-scale radius' | 'inline style' | 'arbitrary value' | 'Tailwind palette';

const CSS_RULES: [RuleName, RegExp][] = [
    ['raw color', /#[0-9a-fA-F]{3,8}\b(?![\w-])|\b(?:rgba?|hsla?|oklch)\(/],
    ['numeric z-index', /z-index:\s*-?\d/],
    ['pill', /border-radius:\s*(?:999|9999|50)px/],
    // Pill sizes are left to the pill rule; any other px radius must be 4, 6, 10 or 16 (prefer the --radius-* names).
    ['off-scale radius', /border-radius:[^;]*?(?<![\d.])(?!(?:0|4|6|10|16|50|999|9999)px)\d+(?:\.\d+)?px/],
];

const COMPONENT_RULES: [RuleName, RegExp][] = [
    ['inline style', /\sstyle=/],
    ['arbitrary value', /(?:^|[\s"'`])!?-?[a-z][\w:-]*-\[[^\]]+\]/],
    ['Tailwind palette', /\b(?:bg|text|border|outline|shadow|fill|stroke|decoration)-(?:[a-z]+-\d{2,3}|white|black)\b/],
    ['numeric z-index', /(?:^|[\s"'`:])z-\d/],
];

function stripComments(css: string): string {
    return css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
}

function violationsIn(text: string, rules: [RuleName, RegExp][]): { rule: RuleName; line: number; text: string }[] {
    const found: { rule: RuleName; line: number; text: string }[] = [];
    text.split('\n').forEach((line, i) => {
        for (const [rule, pattern] of rules) {
            if (pattern.test(line)) found.push({ rule, line: i + 1, text: line.trim() });
        }
    });
    return found;
}

function scan(): { byFile: Map<string, string[]>; unusedExceptions: string[] } {
    const byFile = new Map<string, string[]>();
    const unusedExceptions: string[] = [];
    const add = (file: string, list: { rule: RuleName; line: number; text: string }[]) => {
        const allowed = { ...(EXCEPTIONS[file] ?? {}) };
        const kept = list.filter((v) => {
            const left = allowed[v.rule] ?? 0;
            if (left > 0) {
                allowed[v.rule] = left - 1;
                return false;
            }
            return true;
        });
        if (kept.length) byFile.set(file, kept.map((v) => `${file}:${v.line} ${v.rule}: ${v.text}`));
        for (const [rule, left] of Object.entries(allowed)) {
            if (left) unusedExceptions.push(`${file} ${rule}: ${left} unused`);
        }
    };

    for (const [path, css] of Object.entries(STYLE_SOURCES)) {
        const file = path.replace('../styles/', '');
        if (PALETTE_FILES.has(file)) continue;
        add(file, violationsIn(stripComments(css), CSS_RULES));
    }
    for (const [path, tsx] of Object.entries(COMPONENT_SOURCES)) add(path.replace('../', ''), violationsIn(stripComments(tsx), COMPONENT_RULES));
    add('index.html', violationsIn(indexHtml, [['inline style', /\sstyle="/]]));
    return { byFile, unusedExceptions };
}

describe('design tokens', () => {
    const { byFile: found, unusedExceptions } = scan();

    it('uses only design-system values outside the pending files', () => {
        const outside = [...found].filter(([file]) => !PENDING.has(file)).flatMap(([, lines]) => lines);
        expect(outside).toEqual([]);
    });

    it('keeps the pending list honest: a clean file leaves it', () => {
        const clean = [...PENDING].filter((file) => !found.has(file));
        expect(clean).toEqual([]);
    });

    it('uses every exception, so a removed one cannot cover a new violation', () => {
        expect(unusedExceptions).toEqual([]);
    });

    it('reads every stylesheet and component', () => {
        expect(Object.keys(STYLE_SOURCES).length).toBeGreaterThan(30);
        expect(Object.keys(COMPONENT_SOURCES).length).toBeGreaterThan(30);
        expect(Object.keys(COMPONENT_SOURCES).some((path) => path.includes('test'))).toBe(false);
    });

    it('rules catch known bad samples', () => {
        const rule = (name: RuleName, rules = CSS_RULES): RegExp => rules.find(([n]) => n === name)![1];
        expect(rule('raw color').test('color: #1f2d3d;')).toBe(true);
        expect(rule('raw color').test('background: rgba(0, 0, 0, 0.5);')).toBe(true);
        expect(rule('raw color').test('color: var(--ink);')).toBe(false);
        expect(rule('numeric z-index').test('z-index: 99999;')).toBe(true);
        expect(rule('numeric z-index').test('z-index: var(--z-modal);')).toBe(false);
        expect(rule('pill').test('border-radius: 999px;')).toBe(true);
        expect(rule('pill').test('border-radius: var(--radius-sm);')).toBe(false);
        expect(rule('off-scale radius').test('border-radius: 8px;')).toBe(true);
        expect(rule('off-scale radius').test('border-radius: 6px 6px 0 2px;')).toBe(true);
        expect(rule('off-scale radius').test('border-radius: 10px 10px 0 0;')).toBe(false);
        expect(rule('off-scale radius').test('border-radius: var(--radius-md);')).toBe(false);
        expect(rule('arbitrary value', COMPONENT_RULES).test('className="p-[13px]"')).toBe(true);
        expect(rule('arbitrary value', COMPONENT_RULES).test('className="max-640:p-3.5"')).toBe(false);
        expect(rule('Tailwind palette', COMPONENT_RULES).test('className="text-red-500"')).toBe(true);
        expect(rule('Tailwind palette', COMPONENT_RULES).test('className="bg-neutral-bg"')).toBe(false);
        expect(rule('numeric z-index', COMPONENT_RULES).test('className="z-50"')).toBe(true);
    });
});
