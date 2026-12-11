import { renderEquipamentoChecklistItem } from './templates.js';
import type { Equipamento } from '../../types/index.js';
import { t, getLocale } from '../../core/state/i18nStore.js';
import { setButtonLoading } from '../../shared/dom/buttonLoading.js';
import { definirDataDesativada, definirValorData } from '../../core/ui/datepicker.js';

const FORMATOS_LABEL: Record<string, string> = { csv: 'CSV (.csv)', excel: 'Excel (.xlsx)', pdf: 'PDF (.pdf)' };
function tipoLabel(tipo: string): string {
    return tipo === 'devolucoes' ? t('exportar.emprestimos_e_devolucoes') : t('exportar.equipamentos');
}

export interface ExportarEls {
    form: HTMLFormElement;
    tipoDadosInput: HTMLInputElement;
    tipoCards: NodeListOf<HTMLElement>;
    periodoWrap: HTMLElement;
    periodoDesc: HTMLElement;
    dataInicialInput: HTMLInputElement;
    dataFinalInput: HTMLInputElement;
    formatoInput: HTMLInputElement;
    formatoBtns: NodeListOf<HTMLElement>;
    observacaoInput: HTMLTextAreaElement | null;
    equipWrap: HTMLElement;
    equipTodosCheckbox: HTMLInputElement;
    equipContagem: HTMLElement;
    equipListaContainer: HTMLElement;
    resumoTipo: HTMLElement;
    resumoPeriodo: HTMLElement;
    resumoFormato: HTMLElement;
    btnSubmit: HTMLButtonElement;
    textoOriginalBtn: string;
}

export function definirPeriodoPadrao(els: ExportarEls): void {
    const hoje = new Date();
    const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    const fimMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);

    definirValorData(els.dataInicialInput, paraInputDate(inicioMes));
    definirValorData(els.dataFinalInput, paraInputDate(fimMes));
}

function paraInputDate(date: Date): string {
    return date.toISOString().slice(0, 10);
}

export function definirEstadoCarregando(els: ExportarEls, carregando: boolean): void {
    setButtonLoading(els.btnSubmit, carregando);
}

export function popularChecklistEquipamentos(els: ExportarEls, equipamentos: Equipamento[]): void {
    // Preserva o que o usuário desmarcou: equipamentos novos entram marcados, os já listados mantêm a escolha.
    const desmarcados = new Set(
        Array.from(els.equipListaContainer.querySelectorAll<HTMLInputElement>('.exportar-equip-checkbox'))
            .filter((cb) => !cb.checked)
            .map((cb) => cb.value)
    );
    els.equipListaContainer.innerHTML = equipamentos.map(renderEquipamentoChecklistItem).join('');
    if (desmarcados.size) {
        els.equipListaContainer.querySelectorAll<HTMLInputElement>('.exportar-equip-checkbox').forEach((cb) => {
            if (desmarcados.has(cb.value)) cb.checked = false;
        });
    }
    atualizarContagemEquipamentos(els);
}

export function selecionarTipo(els: ExportarEls, tipo: string): void {
    els.tipoDadosInput.value = tipo;
    els.tipoCards.forEach((card) => {
        const ativo = card.dataset.tipo === tipo;
        card.classList.toggle('active', ativo);
        card.setAttribute('aria-pressed', String(ativo));
    });

    const ehEquipamentos = tipo === 'equipamentos';

    definirDataDesativada(els.dataInicialInput, ehEquipamentos);
    definirDataDesativada(els.dataFinalInput, ehEquipamentos);
    els.periodoWrap.classList.toggle('exportar-periodo-disabled', ehEquipamentos);
    atualizarTextoPeriodo(els);

    els.equipWrap.style.display = ehEquipamentos ? 'flex' : 'none';

    atualizarResumo(els);
}

export function selecionarFormato(els: ExportarEls, formato: string): void {
    els.formatoInput.value = formato;
    els.formatoBtns.forEach((btn) => {
        const ativo = btn.dataset.formato === formato;
        btn.classList.toggle('active', ativo);
        btn.setAttribute('aria-pressed', String(ativo));
    });
    atualizarResumo(els);
}

/** The Período hint follows the data type and the language (set from code, so the i18n scan leaves it alone). */
export function atualizarTextoPeriodo(els: ExportarEls): void {
    els.periodoDesc.textContent = els.dataInicialInput.disabled
        ? t('exportar.estado_atual_do_inventario')
        : t('shell.mes_atual_selecionado_por_padrao_ajuste_');
}

export function habilitarPeriodo(els: ExportarEls): void {
    definirDataDesativada(els.dataInicialInput, false);
    definirDataDesativada(els.dataFinalInput, false);
    els.periodoWrap.classList.remove('exportar-periodo-disabled');
    atualizarTextoPeriodo(els);
}

export function atualizarContagemEquipamentos(els: ExportarEls): void {
    const checkboxes = els.equipListaContainer.querySelectorAll<HTMLInputElement>('.exportar-equip-checkbox');
    const marcados = els.equipListaContainer.querySelectorAll<HTMLInputElement>('.exportar-equip-checkbox:checked');

    els.equipContagem.textContent = t('exportar.selecionados_de_total')
        .replace('{selecionados}', String(marcados.length))
        .replace('{total}', String(checkboxes.length));
    els.equipTodosCheckbox.checked = checkboxes.length > 0 && marcados.length === checkboxes.length;
    els.equipTodosCheckbox.indeterminate = marcados.length > 0 && marcados.length < checkboxes.length;

    atualizarResumo(els);
}

export function atualizarResumo(els: ExportarEls): void {
    const tipo = els.tipoDadosInput.value;
    const formato = els.formatoInput.value;

    els.resumoFormato.textContent = FORMATOS_LABEL[formato] || '—';

    if (tipo === 'equipamentos') {
        const total = els.equipListaContainer.querySelectorAll('.exportar-equip-checkbox').length;
        const marcados = els.equipListaContainer.querySelectorAll('.exportar-equip-checkbox:checked').length;
        els.resumoTipo.textContent = `${tipoLabel(tipo)} (${marcados}/${total})`;
        els.resumoPeriodo.textContent = els.dataInicialInput.disabled
            ? t('exportar.estado_atual_do_sistema')
            : intervalo(els.dataInicialInput.value, els.dataFinalInput.value);
        return;
    }

    els.resumoTipo.textContent = tipoLabel(tipo) || '—';
    els.resumoPeriodo.textContent = intervalo(els.dataInicialInput.value, els.dataFinalInput.value);
}

function intervalo(inicio: string, fim: string): string {
    return t('exportar.periodo_intervalo').replace('{inicio}', formatarDataLocal(inicio)).replace('{fim}', formatarDataLocal(fim));
}

/** "2026-12-01" in the interface language (01/12/2026 or 12/01/2026); built as a local date, so no time-zone shift. */
export function formatarDataLocal(isoDate: string): string {
    const [ano, mes, dia] = isoDate.split('-').map(Number);
    if (!ano || !mes || !dia) return '—';
    return new Date(ano, mes - 1, dia).toLocaleDateString(getLocale(), { day: '2-digit', month: '2-digit', year: 'numeric' });
}
