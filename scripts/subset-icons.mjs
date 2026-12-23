/**
 * Builds the icon font the app downloads: only the Material Symbols it uses, cut from the full font in scripts/fonts.
 * Run `npm run icons` after using a new icon; src/tests/iconesFonte.test.ts fails until then.
 *
 * Icon names reach the screen through props, maps and functions, so instead of guessing where a name is an icon, every
 * quoted word in the sources that is also an icon name goes in. A few extra glyphs cost less than a missing one.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import fontverter from 'fontverter';
import * as hb from 'harfbuzzjs';
import subsetFont from 'subset-font';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
export const FONTE_COMPLETA = join(RAIZ, 'scripts/fonts/material-symbols-outlined.full.woff2');
export const FONTE_APP = join(RAIZ, 'src/assets/fonts/material-symbols-outlined.woff2');
/** Same file at the fixed address the quick guide uses (public/docs/guia-rapido/guia.css). */
export const FONTE_GUIA = join(RAIZ, 'public/assets/fonts/material-symbols-outlined.woff2');
const ORIGENS = ['src', 'index.html', 'public/docs/guia-rapido'];

function arquivos(caminho) {
    if (/\.\w+$/.test(caminho)) return /\.(tsx?|css|html|js)$/.test(caminho) ? [caminho] : [];
    return readdirSync(caminho).filter((nome) => nome !== 'tests').flatMap((nome) => arquivos(join(caminho, nome)));
}

/** Quoted words and element texts of the sources: every possible icon name. */
export function palavrasDoCodigo() {
    const palavras = new Set();
    for (const arquivo of ORIGENS.flatMap((origem) => arquivos(join(RAIZ, origem)))) {
        const fonte = readFileSync(arquivo, 'utf8');
        for (const [, palavra] of fonte.matchAll(/(?<=['"`>]\s*)([a-z0-9_]+)(?=\s*['"`<])/g)) palavras.add(palavra);
        // Numbered icons written as `counter_${n}`.
        for (const [, prefixo] of fonte.matchAll(/`([a-z0-9_]+_)\$\{\w+\}`/g)) for (let n = 0; n <= 9; n++) palavras.add(prefixo + n);
    }
    return [...palavras].sort();
}

export const lerFonte = (caminho) => readFileSync(caminho).toString('base64');

/** Reads an icon font: `codigo(nome)` is the character of the icon with that name, or null when the font has none. */
export async function abrirFonte(caminho) {
    const ttf = await fontverter.convert(readFileSync(caminho), 'truetype');
    const face = new hb.Face(new hb.Blob(Uint8Array.from(ttf).buffer));
    const font = new hb.Font(face);
    const caracteres = new Map();
    for (const codigo of face.collectUnicodes()) {
        if (codigo > 0x7f) caracteres.set(font.glyph(codigo), codigo);
    }
    return {
        codigo(nome) {
            const buffer = new hb.Buffer();
            buffer.addText(nome);
            buffer.guessSegmentProperties();
            hb.shape(font, buffer);
            const glifos = buffer.getGlyphInfos();
            return glifos.length === 1 ? caracteres.get(glifos[0].codepoint) ?? null : null;
        },
    };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const fonte = await abrirFonte(FONTE_COMPLETA);
    const icones = palavrasDoCodigo().map((nome) => [nome, fonte.codigo(nome)]).filter(([, codigo]) => codigo !== null);
    // The names are ligatures: keep their letters and the target icons. Without noLayoutClosure those letters would
    // bring every one of the 4,000+ icons back.
    const texto = `abcdefghijklmnopqrstuvwxyz0123456789_${icones.map(([, codigo]) => String.fromCodePoint(codigo)).join('')}`;
    const recorte = await subsetFont(readFileSync(FONTE_COMPLETA), texto, {
        targetFormat: 'woff2',
        noLayoutClosure: true,
        // The optical size stays variable: icons are drawn from 16 to 48 px.
        variationAxes: { wght: 400, GRAD: 0, FILL: 0 },
    });
    writeFileSync(FONTE_APP, recorte);
    writeFileSync(FONTE_GUIA, recorte);
    console.log(`${icones.length} icons, ${(recorte.length / 1024).toFixed(1)} kB (full font: ${(readFileSync(FONTE_COMPLETA).length / 1024).toFixed(0)} kB)`);
}
