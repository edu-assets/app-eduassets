/** Quick guide PDF (visual, by task). Served with the docs; the Início button shows only once the file exists. */
export const URL_GUIA_RAPIDO = '/docs/eduAssets_guia_rapido.pdf';

// The SPA fallback answers 200 with index.html for a missing file, so only a PDF content type counts.
export async function guiaRapidoDisponivel(buscar: typeof fetch = fetch): Promise<boolean> {
    try {
        const resposta = await buscar(URL_GUIA_RAPIDO, { method: 'HEAD' });
        return resposta.ok && (resposta.headers.get('content-type') ?? '').includes('pdf');
    } catch {
        return false;
    }
}

export async function initGuiaRapido(): Promise<void> {
    const botao = document.getElementById('inicio-guia-rapido');
    if (botao && await guiaRapidoDisponivel()) botao.hidden = false;
}
