import pt from '../i18n/pt.json';

type Idioma = 'pt' | 'en';
type I18nListener = (idioma: Idioma) => void;

const STORAGE_KEY = 'eduassets_lang';
const IDIOMAS_VALIDOS: Idioma[] = ['pt', 'en'];

const DICIONARIOS: Record<Idioma, Record<string, string>> = { pt, en: {} };
/** Text on screen, in either language, back to its key (Portuguese wins when both use the same text). */
const CHAVE_POR_TEXTO = new Map(Object.entries(pt).map(([chave, texto]) => [normalizarEspacos(texto), chave]));

let inglesCarregado = false;

/** The English texts are a separate file: whoever uses the app in Portuguese never downloads them. */
export async function carregarIngles(): Promise<void> {
    if (inglesCarregado) return;
    const { default: en } = await import('../i18n/en.json');
    DICIONARIOS.en = en;
    for (const [chave, texto] of Object.entries(en)) {
        const normalizado = normalizarEspacos(texto);
        if (!CHAVE_POR_TEXTO.has(normalizado)) CHAVE_POR_TEXTO.set(normalizado, chave);
    }
    inglesCarregado = true;
}

function ehIdiomaValido(valor: string | null): valor is Idioma {
    return IDIOMAS_VALIDOS.includes(valor as Idioma);
}

function idiomaPadrao(): Idioma {
    const salvo = localStorage.getItem(STORAGE_KEY);
    if (ehIdiomaValido(salvo)) return salvo;

    // Sem preferência salva: detecta o idioma do navegador, mas o projeto
    // nasceu em pt-BR, então qualquer coisa que não seja explicitamente
    // inglês cai em português por padrão.
    const idiomaNavegador = navigator.language?.toLowerCase() ?? '';
    return idiomaNavegador.startsWith('en') ? 'en' : 'pt';
}

let idioma: Idioma = idiomaPadrao();
let listeners: I18nListener[] = [];

export function getIdioma(): Idioma {
    return idioma;
}

/** Locale BCP-47 do idioma atual (usado em toda formatação de data/hora). */
export function getLocale(): string {
    return idioma === 'en' ? 'en-US' : 'pt-BR';
}

/** Formata data/hora ISO (ou Date) no idioma atual; valor vazio => ''; inválido => devolve o texto original. */
export function formatarDataHora(valor: string | Date | null | undefined): string {
    if (!valor) return '';
    const data = valor instanceof Date ? valor : new Date(valor);
    if (Number.isNaN(data.getTime())) return typeof valor === 'string' ? valor : '';
    return data.toLocaleString(getLocale());
}

/** Como `formatarDataHora`, sem os segundos: para colunas de tabela, onde o segundo é ruído. */
export function formatarDataHoraCurta(valor: string | Date | null | undefined): string {
    if (!valor) return '';
    const data = valor instanceof Date ? valor : new Date(valor);
    if (Number.isNaN(data.getTime())) return typeof valor === 'string' ? valor : '';
    return data.toLocaleString(getLocale(), { dateStyle: 'short', timeStyle: 'short' });
}

export function definirIdioma(novoIdioma: Idioma): void {
    if (!ehIdiomaValido(novoIdioma) || novoIdioma === idioma) return;
    if (novoIdioma === 'en' && !inglesCarregado) {
        // On failure the language stays as it is; core/ui/novaVersao.ts tells the person.
        carregarIngles().then(() => definirIdioma('en'), () => undefined);
        return;
    }
    idioma = novoIdioma;
    localStorage.setItem(STORAGE_KEY, novoIdioma);
    aplicarIdioma();
}

/** Resolves when the texts of the chosen language are ready; without the English file, this visit is in Portuguese. */
export async function initI18n(): Promise<void> {
    if (idioma === 'en') await carregarIngles().catch(() => { idioma = 'pt'; });
    aplicarIdioma();
}

export function subscribe(callback: I18nListener): () => void {
    listeners.push(callback);
    return () => {
        listeners = listeners.filter((listener) => listener !== callback);
    };
}

export function t(chave: string): string {
    return DICIONARIOS[idioma][chave] ?? DICIONARIOS.pt[chave] ?? chave;
}

/** A dictionary text (Portuguese or English) in the current language; any other text comes back as it is. */
/** Counted text: `chave_um` for one, `chave` with {n} for the others. */
export function contar(chave: string, n: number): string {
    return t(n === 1 ? `${chave}_um` : chave).replace('{n}', String(n));
}

export function traduzirTexto(texto: string): string {
    return t(CHAVE_POR_TEXTO.get(texto) ?? texto);
}

export function traduzirErro(erro: unknown, chaveFallback: string): string {
    if (erro instanceof Error && erro.message) {
        return erro.message.includes(' ') ? traduzirTexto(erro.message) : t(erro.message);
    }
    return t(chaveFallback);
}

function aplicarIdioma(): void {
    document.documentElement.setAttribute('lang', idioma === 'en' ? 'en' : 'pt-BR');
    notify();
}

function notify(): void {
    listeners.forEach((callback) => callback(idioma));
}
function normalizarEspacos(texto: string): string {
    return texto.replace(/\s+/g, ' ').trim();
}
