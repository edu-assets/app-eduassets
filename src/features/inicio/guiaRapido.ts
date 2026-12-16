export const URL_GUIA_RAPIDO = '/docs/eduAssets_guia_rapido_pt.pdf';

/** Guide page for the page's current language (the app sets <html lang> when the language changes). */
export function urlGuiaRapido(lang = document.documentElement.lang): string {
    return lang.toLowerCase().startsWith('en') ? '/docs/guia-rapido/en.html' : '/docs/guia-rapido/pt.html';
}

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
    const botao = document.getElementById('inicio-guia-rapido') as HTMLAnchorElement | null;
    if (!botao || !await guiaRapidoDisponivel()) return;
    botao.addEventListener('click', () => { botao.href = urlGuiaRapido(); });
    botao.href = urlGuiaRapido();
    botao.hidden = false;
}
