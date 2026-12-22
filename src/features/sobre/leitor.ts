/** What the documentation reader shows; `aberto` false keeps the last document while the dialog closes. */
export interface EstadoLeitor {
    aberto: boolean;
    docId: string;
    /** Manual section to scroll to ("5" for "5. Devoluções"). */
    secao?: number;
    /** Changes on every request, so asking for the same section again scrolls to it again. */
    pedido: number;
}

let estado: EstadoLeitor = { aberto: false, docId: 'manual-usuario', pedido: 0 };
const ouvintes = new Set<() => void>();

function definir(novo: Partial<EstadoLeitor>): void {
    estado = { ...estado, ...novo, pedido: estado.pedido + 1 };
    ouvintes.forEach((ouvinte) => ouvinte());
}

export const getLeitor = (): EstadoLeitor => estado;

export function subscribeLeitor(callback: () => void): () => void {
    ouvintes.add(callback);
    return () => { ouvintes.delete(callback); };
}

export function abrirDocumentacao(docId = 'manual-usuario', secao?: number): void {
    definir({ aberto: true, docId, secao });
}

export function fecharDocumentacao(): void {
    definir({ aberto: false });
}

/** Manual section for each screen; screens without one open the manual from the top. */
const SECAO_DO_MANUAL: Record<string, number> = {
    'panel-inicio': 3,
    'panel-emprestimo': 4,
    'panel-devolucao': 5,
    'panel-dashboard': 6,
    'panel-controle': 7,
    'panel-cadastros': 8,
    'panel-exportar': 9,
    'panel-config': 10,
    'panel-conta': 11
};

/** Opens the user manual at the section of the screen in use. */
export function abrirAjudaDaTela(): void {
    const painel = document.querySelector<HTMLElement>('main .panel.active');
    abrirDocumentacao('manual-usuario', painel ? SECAO_DO_MANUAL[painel.id] : undefined);
}
