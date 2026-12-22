/** Joins class names, skipping the falsy ones: cx('btn', ativo && 'active'). */
export function cx(...partes: Array<string | false | null | undefined>): string {
    return partes.filter(Boolean).join(' ');
}
