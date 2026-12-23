/** AAAA-MM-DD in local time. `toISOString()` would already be the next day after 21h in Brasília. */
export function diaLocal(data = new Date()): string {
    const doisDigitos = (n: number): string => String(n).padStart(2, '0');
    return `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}`;
}
