import type Flatpickr from 'flatpickr';
import { getIdioma, subscribe as subscribeI18n } from '../state/i18nStore.js';
import { agora } from '../time/serverClock.js';

export type FlatpickrInstance = Flatpickr.Instance;

type Idioma = 'pt' | 'en';

interface FlatpickrModulo {
    flatpickr: typeof Flatpickr;
    /** English uses flatpickr's built-in 'default' (passing undefined logs "invalid locale undefined"). */
    locale: Flatpickr.CustomLocale | 'default'; 
}

const modulePromises: Partial<Record<Idioma, Promise<FlatpickrModulo>>> = {};

const DATE_FORMATS: Record<Idioma, string> = {
    pt: 'd/m/Y, H:i',
    en: 'm/d/Y, h:i K'
};

function carregarFlatpickr(idioma: Idioma): Promise<FlatpickrModulo> {
    if (!modulePromises[idioma]) {
        modulePromises[idioma] = (async () => {
            const [flatpickrMod] = await Promise.all([
                import('flatpickr'),
                import('flatpickr/dist/flatpickr.min.css')
            ]);

            if (idioma === 'pt') {
                const l10nMod = await import('flatpickr/dist/l10n/pt.js');
                return { flatpickr: flatpickrMod.default, locale: l10nMod.Portuguese };
            }

            return { flatpickr: flatpickrMod.default, locale: 'default' };
        })();
    }
    return modulePromises[idioma]!;
}

export interface OpcoesDataAutoPicker {
    /** Limite superior calculado a cada abertura (ex.: agora + 15 dias); o relógio segue andando com a página aberta. */
    maxDate?: () => Date;
    /** Depois de qualquer mudança feita pelo usuário (o campo deixa de ser automático). */
    aoMudar?: (data: Date | null) => void;
}

export async function criarDataAutoPicker(input: HTMLElement, opcoes: OpcoesDataAutoPicker = {}): Promise<FlatpickrInstance> {
    const idioma = getIdioma() as Idioma;
    const { flatpickr, locale } = await carregarFlatpickr(idioma);

    input.setAttribute('step', '60');

    const instance = flatpickr(input, {
        enableTime: true,
        time_24hr: idioma === 'pt',
        dateFormat: DATE_FORMATS[idioma],
        locale,
        defaultDate: agoraNoMinuto(),
        maxDate: opcoes.maxDate?.(),
        onOpen: opcoes.maxDate ? [() => instance.set('maxDate', opcoes.maxDate?.())] : [],
        onChange: [(datas: Date[]) => {
            input.classList.remove('input-auto');
            opcoes.aoMudar?.(datas[0] ?? null);
        }]
    });

    sincronizarMobileInput(instance);
    registrarPicker(instance);
    acompanharIdioma(instance);
    return instance;
}

export interface OpcoesDataHoraPicker {
    defaultDate?: Date | null;
    /** Limites calculados a cada abertura (o relógio segue andando). */
    minDate?: () => Date | undefined;
    maxDate?: () => Date | undefined;
    aoMudar?: (data: Date | null) => void;
    /** Mantém o calendário dentro do elemento do campo (necessário dentro de modais, por causa do foco). */
    estatico?: boolean;
}

/** Campo de data e hora comum (sem o comportamento "automático" do campo de retirada). */
export async function criarDataHoraPicker(input: HTMLElement, opcoes: OpcoesDataHoraPicker = {}): Promise<FlatpickrInstance> {
    const idioma = getIdioma() as Idioma;
    const { flatpickr, locale } = await carregarFlatpickr(idioma);

    input.setAttribute('step', '60');

    const aplicarLimites = (): void => {
        instance.set('minDate', opcoes.minDate?.());
        instance.set('maxDate', opcoes.maxDate?.());
    };

    const instance = flatpickr(input, {
        enableTime: true,
        time_24hr: idioma === 'pt',
        dateFormat: DATE_FORMATS[idioma],
        locale,
        static: opcoes.estatico ?? false,
        defaultDate: opcoes.defaultDate ?? undefined,
        minDate: opcoes.minDate?.(),
        maxDate: opcoes.maxDate?.(),
        onOpen: [aplicarLimites],
        onChange: [(datas: Date[]) => opcoes.aoMudar?.(datas[0] ?? null)]
    });

    sincronizarMobileInput(instance);
    acompanharIdioma(instance);
    return instance;
}

/**
 * Date-and-time pickers follow a language switch made with the page open: calendar names, 24 h or AM/PM and
 * the visible format change in place, the chosen date stays. In place (not rebuilt) because the screens keep
 * these instances. Date-only fields (criarDataPicker) are rebuilt by their screen instead (exportar/datas.ts).
 */
const pickersComIdioma = new Set<FlatpickrInstance>();
let ouvindoIdioma = false;

function acompanharIdioma(picker: FlatpickrInstance): void {
    pickersComIdioma.add(picker);
    if (ouvindoIdioma) return;
    ouvindoIdioma = true;
    subscribeI18n(() => { void aplicarIdiomaAosPickers(); });
}

export async function aplicarIdiomaAosPickers(): Promise<void> {
    const idioma = getIdioma() as Idioma;
    const { locale } = await carregarFlatpickr(idioma);
    // A newer switch arrived while the locale loaded: that one applies.
    if (getIdioma() !== idioma) return;
    pickersComIdioma.forEach((picker) => {
        // Destroyed (a closed scheduling window): flatpickr drops its link from the input.
        if ((picker.input as InputComPicker)._flatpickr !== picker) {
            pickersComIdioma.delete(picker);
            return;
        }
        const datas = [...picker.selectedDates];
        picker.set({ locale, time_24hr: idioma === 'pt', dateFormat: DATE_FORMATS[idioma] });
        picker.setDate(datas, false);
        sincronizarMobileInput(picker);
    });
}

const DATA_FORMATS_VISIVEIS: Record<Idioma, string> = {
    pt: 'd/m/Y',
    en: 'm/d/Y'
};

interface InputComPicker extends HTMLInputElement {
    _flatpickr?: FlatpickrInstance;
}

/**
 * Date-only field shown in the app's language (not the browser's): the input keeps its ISO value (Y-m-d), read
 * as before by filters and exports, while a visible twin shows d/m/Y or m/d/Y and opens the app-language calendar.
 * The same calendar on phones too (no native picker in the system language).
 */
export async function criarDataPicker(input: HTMLInputElement): Promise<FlatpickrInstance> {
    const idioma = getIdioma() as Idioma;
    const { flatpickr, locale } = await carregarFlatpickr(idioma);
    const instance = flatpickr(input, {
        dateFormat: 'Y-m-d',
        altInput: true,
        altFormat: DATA_FORMATS_VISIVEIS[idioma],
        locale,
        disableMobile: true
    });
    const visivel = instance.altInput;
    if (visivel && input.id) {
        // The label keeps pointing at what the user sees and types into.
        visivel.id = `${input.id}-visivel`;
        document.querySelector<HTMLLabelElement>(`label[for="${input.id}"]`)?.setAttribute('for', visivel.id);
        visivel.disabled = input.disabled;
    }
    return instance;
}

/** Sets a date field's ISO value, keeping its visible twin (criarDataPicker) in step. */
export function definirValorData(input: HTMLInputElement, valor: string): void {
    const picker = (input as InputComPicker)._flatpickr;
    if (picker) picker.setDate(valor || [], false);
    else input.value = valor;
}

/** Enables/disables a date field and its visible twin together. */
export function definirDataDesativada(input: HTMLInputElement, desativado: boolean): void {
    input.disabled = desativado;
    const visivel = (input as InputComPicker)._flatpickr?.altInput;
    if (visivel) visivel.disabled = desativado;
}

/** Fim do dia local (23:59) de `data`. */
export function fimDoDia(data: Date): Date {
    const d = new Date(data);
    d.setHours(23, 59, 0, 0);
    return d;
}

/** Fonte única de "agora": horário do servidor (ver serverClock), no minuto cheio. */
function agoraNoMinuto(): Date {
    const d = agora();
    d.setSeconds(0, 0);
    return d;
}

const INTERVALO_RELOGIO_MS = 15_000;
const pickersAutomaticos = new Set<FlatpickrInstance>();
let timerRelogio: ReturnType<typeof setInterval> | undefined;

function abaVisivel(): boolean {
    return typeof document === 'undefined' || document.visibilityState !== 'hidden';
}

/**
 * Mantém o horário dos campos automáticos (classe input-auto) acompanhando o relógio. Um campo aberto,
 * focado ou já editado pelo usuário (sem input-auto) nunca é sobrescrito.
 */
function atualizarPickersAutomaticos(): void {
    if (!abaVisivel()) return;
    const alvo = agoraNoMinuto().getTime();
    pickersAutomaticos.forEach((picker) => {
        if (!picker.input.isConnected) {
            pickersAutomaticos.delete(picker);
            return;
        }
        if (!picker.input.classList.contains('input-auto')) return;
        if (picker.isOpen) return;
        const foco = document.activeElement;
        if (foco && (foco === picker.mobileInput || foco === picker.input)) return;
        if (picker.selectedDates[0]?.getTime() === alvo) return;
        definirAgora(picker);
    });
}

function registrarPicker(picker: FlatpickrInstance): void {
    pickersAutomaticos.add(picker);
    if (timerRelogio !== undefined) return;
    timerRelogio = setInterval(atualizarPickersAutomaticos, INTERVALO_RELOGIO_MS);
    document.addEventListener('visibilitychange', atualizarPickersAutomaticos);
}

/**
 * No mobile o flatpickr usa um <input type="datetime-local"> nativo, cujo step
 * parte do defaultValue. Mantê-lo sem segundos evita stepMismatch e que
 * form.reset() restaure um valor antigo.
 */
function sincronizarMobileInput(picker: FlatpickrInstance): void {
    const mobile = picker.mobileInput;
    if (mobile) mobile.defaultValue = mobile.value;
}

export function definirAgora(picker: FlatpickrInstance): void {
    picker.setDate(agoraNoMinuto(), false);
    sincronizarMobileInput(picker);
}