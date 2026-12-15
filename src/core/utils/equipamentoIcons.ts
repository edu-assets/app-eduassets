import { getEquipamentos } from '../state/equipamentoStore.js';

const ICONES_POR_CATEGORIA: Record<string, string> = {
    'notebook': 'laptop',
    'tablet': 'tablet',
    'fone de ouvido': 'headphones',
    'fonte de carregamento': 'bolt',
    'carregador usb': 'usb',
    'carregador': 'usb',
    'caixa de som': 'speaker',
    'mouse': 'mouse',
    'teclado': 'keyboard',
    'monitor': 'monitor'
};

/** "Caixas de Som" → "caixa de som": no accents, lower case, single spaces, each word in the singular. */
function chaveCategoria(nome: string): string {
    return nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().split(/\s+/)
        .map((palavra) => {
            if (palavra.length > 4 && /(r|z|l)es$/.test(palavra)) return palavra.slice(0, -2); // monitores, carregadores
            if (palavra.length > 3 && palavra.endsWith('s')) return palavra.slice(0, -1); // notebooks, caixas, fones
            return palavra;
        })
        .join(' ');
}

/** Longest names first, so "carregador usb" wins over "carregador". */
const CHAVES_POR_TAMANHO = Object.keys(ICONES_POR_CATEGORIA).sort((a, b) => b.length - a.length);

/**
 * Icon for a category name (the record already carries it; no store lookup). A rename to a plural or an accented
 * variant ("Notebooks", "Câmeras") keeps the icon; an unknown name falls back to the generic one.
 */
export function getIconeCategoria(nome: string | null | undefined): string {
    const chave = chaveCategoria(String(nome ?? ''));
    if (!chave) return 'devices_other';
    const exata = ICONES_POR_CATEGORIA[chave];
    if (exata) return exata;
    const contida = CHAVES_POR_TAMANHO.find((conhecida) => ` ${chave} `.includes(` ${conhecida} `));
    return contida ? ICONES_POR_CATEGORIA[contida] : 'devices_other';
}

export function getEquipamentoIcon(equipamentoId: string | number): string {
    const equipamento = getEquipamentos().find((eq) => String(eq.id) === String(equipamentoId));
    return getIconeCategoria(equipamento?.categoria?.nome);
}