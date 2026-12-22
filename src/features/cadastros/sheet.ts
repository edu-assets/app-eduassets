/**
 * On-screen keyboard helpers of the Cadastros sheet. On mobile the sheet is sized to the visual viewport
 * (`--cadastro-vv-h` / `--cadastro-vv-top`, see cadastros.css), so when the keyboard opens it shrinks and its sticky
 * footer (primary action) sits right above the keyboard instead of behind it (avoids the 100vh trap).
 */
const MQ_MOBILE = '(max-width: 640px)';

export function ehMobile(): boolean {
    return typeof window.matchMedia === 'function' && window.matchMedia(MQ_MOBILE).matches;
}

export function sincronizarViewport(overlay: HTMLElement): void {
    const vv = window.visualViewport;
    if (!vv) return;
    overlay.style.setProperty('--cadastro-vv-h', `${Math.round(vv.height)}px`);
    overlay.style.setProperty('--cadastro-vv-top', `${Math.round(vv.offsetTop)}px`);
}

function tecladoProvavelmenteAberto(): boolean {
    const vv = window.visualViewport;
    return !!vv && vv.height < window.innerHeight * 0.8;
}

/** After the keyboard opens (visualViewport resize), keeps the focused field centered in the sheet. */
export function manterCampoVisivel(campo: HTMLElement, atrasoMs = 450): void {
    const vv = window.visualViewport;
    let feito = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const rolar = (): void => {
        if (feito) return;
        feito = true;
        vv?.removeEventListener('resize', rolar);
        if (timer) clearTimeout(timer);
        if (document.activeElement === campo) campo.scrollIntoView({ block: 'center', inline: 'nearest' });
    };
    if (tecladoProvavelmenteAberto()) {
        // Keyboard already up (moving between fields): no resize will come.
        rolar();
        return;
    }
    vv?.addEventListener('resize', rolar);
    timer = setTimeout(rolar, atrasoMs);
}
