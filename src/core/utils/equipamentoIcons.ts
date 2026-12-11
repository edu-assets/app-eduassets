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

/** Icon for a category name (the record already carries it; no store lookup). */
export function getIconeCategoria(nome: string | null | undefined): string {
    return ICONES_POR_CATEGORIA[String(nome ?? '').trim().toLowerCase()] || 'devices_other';
}

export function getEquipamentoIcon(equipamentoId: string | number): string {
    const equipamento = getEquipamentos().find((eq) => String(eq.id) === String(equipamentoId));
    const categoria = String(equipamento?.categoria?.nome ?? '').trim().toLowerCase();
    return ICONES_POR_CATEGORIA[categoria] || 'devices_other';
}