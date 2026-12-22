import pt from '../i18n/pt.json';
import en from '../i18n/en.json';

type Idioma = 'pt' | 'en';
type I18nListener = (idioma: Idioma) => void;

const STORAGE_KEY = 'eduassets_lang';
const IDIOMAS_VALIDOS: Idioma[] = ['pt', 'en'];

const DICIONARIOS: Record<Idioma, Record<string, string>> = { pt, en };
const ATRIBUTOS_TRADUZIVEIS = ['placeholder', 'title', 'aria-label', 'alt'] as const;
const CHAVE_POR_TEXTO_PT = new Map(
    Object.entries(pt).map(([chave, texto]) => [normalizarEspacos(texto), chave])
);
/**
 * Texts this translator wrote into each element. When the element now holds something else, the app rewrote it
 * (a summary field going from "Falta escolher" to the chosen name, a button going from "Confirmar retirada" to
 * "Resolver"): the key stamped earlier no longer applies and must not drag the old text back.
 */
const TEXTOS_ESCRITOS = new WeakMap<HTMLElement, Set<string>>();

function textoDaChave(chave: string, texto: string): boolean {
    return Object.values(DICIONARIOS).some((dic) => dic[chave] !== undefined && normalizarEspacos(dic[chave]) === texto);
}
const CHAVES_DE_BOTOES: Record<string, string> = {
    '#modal-categoria-fechar': 'dashboard.fechar',
    '#btn-dashboard-exportar': 'shell.exportar',
    '#controle-modal-cancelar': 'shell.cancelar',
    '#controle-modal-salvar': 'shell.salvar',
    '#controle-resolver-cancelar': 'shell.cancelar',
    '#controle-resolver-confirmar': 'shell.confirmar_resolucao',
    '#btn-novo-registro': 'controle.registrar_ocorrencia',
    '#btn-resolver-registro': 'controle.resolver',
    '#btn-editar-registro': 'controle.editar',
    '#btn-deletar-registro': 'shell.deletar',
    '#cadastro-modal-cancelar': 'shell.cancelar',
    '#cadastro-modal-salvar': 'shell.salvar',
    '#btn-rfid-revogar': 'shell.revogar_cartao',
    '#rfid-modal-fechar': 'dashboard.fechar',
    '#seguranca-senha-cancelar': 'shell.cancelar',
    '#seguranca-senha-salvar': 'shell.atualizar_senha',
    '#login-btn-entrar': 'shell.entrar',
    '#confirmar-exclusao-cancelar': 'shell.cancelar'
};
let observador: MutationObserver | null = null;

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
    idioma = novoIdioma;
    localStorage.setItem(STORAGE_KEY, novoIdioma);
    aplicarIdioma();
}

export function initI18n(): void {
    aplicarIdioma();
    observarConteudoNovo();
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

export function traduzirTexto(texto: string): string {
    return t(CHAVE_POR_TEXTO_PT.get(texto) ?? texto);
}

export function traduzirErro(erro: unknown, chaveFallback: string): string {
    if (erro instanceof Error && erro.message) {
        return erro.message.includes(' ') ? traduzirTexto(erro.message) : t(erro.message);
    }
    return t(chaveFallback);
}

function aplicarIdioma(): void {
    document.documentElement.setAttribute('lang', idioma === 'en' ? 'en' : 'pt-BR');
    traduzirDocumento();
    traduzirElemento(document.body);
    notify();
}

function notify(): void {
    listeners.forEach((callback) => callback(idioma));
}
function traduzirDocumento(): void {
    Object.entries(CHAVES_DE_BOTOES).forEach(([seletor, chave]) => {
        document.querySelectorAll<HTMLElement>(seletor).forEach((elemento) => {
            elemento.dataset.i18nKey = chave;
        });
    });
    traduzirElemento(document.body);
}

/** React roots call t() themselves; rewriting their nodes from outside would break React's updates. */
const SELETOR_REACT = '[data-react]';

function traduzirElemento(raiz: Node | null): void {
    if (!raiz) return;
    if ((raiz instanceof Element ? raiz : raiz.parentElement)?.closest(SELETOR_REACT)) return;

    const walker = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, {
        acceptNode(no) {
            const pai = no.parentElement;
            if (!pai || ['SCRIPT', 'STYLE'].includes(pai.tagName)) return NodeFilter.FILTER_REJECT;
            if (pai.closest(`[data-i18n-exclude], ${SELETOR_REACT}`)) return NodeFilter.FILTER_REJECT;
            if (pai.closest('.material-symbols-outlined')) return NodeFilter.FILTER_REJECT;
            return no.textContent?.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
        }
    });

    const textos: Text[] = raiz.nodeType === Node.TEXT_NODE
        ? ((raiz as Text).parentElement?.closest('[data-i18n-exclude]') ? [] : [raiz as Text])
        : [];
    while (walker.nextNode()) textos.push(walker.currentNode as Text);

    textos.forEach((no) => {
        const pai = no.parentElement;
        if (!pai) return;
        const textoNormalizado = normalizarEspacos(no.textContent ?? '');
        const armazenada = pai.dataset.i18nKey;
        const escritos = TEXTOS_ESCRITOS.get(pai);
        const reescritoPeloApp = armazenada !== undefined && escritos !== undefined
            && !escritos.has(textoNormalizado) && !textoDaChave(armazenada, textoNormalizado);
        const chave = reescritoPeloApp
            ? CHAVE_POR_TEXTO_PT.get(textoNormalizado)
            : armazenada ?? CHAVE_POR_TEXTO_PT.get(textoNormalizado);
        if (!chave) {
            if (reescritoPeloApp) delete pai.dataset.i18nKey;
            return;
        }
        pai.dataset.i18nKey = chave;
        const traduzido = preservarEspacos(no.textContent ?? '', t(chave));
        no.textContent = traduzido;
        TEXTOS_ESCRITOS.set(pai, (escritos ?? new Set<string>()).add(normalizarEspacos(traduzido)));
    });

    const elementos: HTMLElement[] = raiz instanceof HTMLElement
        ? [raiz, ...raiz.querySelectorAll<HTMLElement>('*')]
        : raiz instanceof Element
            ? Array.from(raiz.querySelectorAll<HTMLElement>('*'))
            : [];

    elementos.forEach((elemento) => {
        if (elemento.closest(SELETOR_REACT)) return;
        ATRIBUTOS_TRADUZIVEIS.forEach((atributo) => {
            const dataKey = `i18n${atributo.replace(/-([a-z])/g, (_, letra: string) => letra.toUpperCase())}` as keyof DOMStringMap;
            const valor = elemento.getAttribute(atributo);
            const chaveArmazenada = elemento.dataset[dataKey];

            const chaveAindaValida = chaveArmazenada
                ? Object.values(DICIONARIOS).some((dic) => dic[chaveArmazenada] === valor)
                : false;

            const chave = chaveAindaValida ? chaveArmazenada : (valor ? CHAVE_POR_TEXTO_PT.get(valor) : undefined);

            if (!chave) {
                if (chaveArmazenada) delete elemento.dataset[dataKey];
                return;
            }

            elemento.dataset[dataKey] = chave;
            elemento.setAttribute(atributo, t(chave));
        });
    });
}

function preservarEspacos(original: string, traducao: string): string {
    const inicio = original.match(/^\s*/)?.[0] ?? '';
    const fim = original.match(/\s*$/)?.[0] ?? '';
    return `${inicio}${traducao}${fim}`;
}

function observarConteudoNovo(): void {
    if (observador || !document.body) return;
    observador = new MutationObserver((mutacoes) => {
        mutacoes.forEach((mutacao) => {
            mutacao.addedNodes.forEach((no) => traduzirElemento(no));
        });
    });
    observador.observe(document.body, { childList: true, subtree: true });
}

function normalizarEspacos(texto: string): string {
    return texto.replace(/\s+/g, ' ').trim();
}