export interface OpcaoSelecionavel {
    id: string | number;
    label: string;
    disabled?: boolean;
}

/** Options of a `<select>` whose first, hidden option is the placeholder (value ""). */
export function Opcoes({ placeholder, opcoes }: { placeholder?: string; opcoes: OpcaoSelecionavel[] }) {
    return (
        <>
            {placeholder !== undefined && <option value="" disabled hidden>{placeholder}</option>}
            {opcoes.map((o) => <option key={o.id} value={o.id} disabled={o.disabled}>{o.label}</option>)}
        </>
    );
}
