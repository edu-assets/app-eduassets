import { reopenLoan, returnLoan, updateLoan } from '../../core/state/loanStore.js';
import { getEquipamentos } from '../../core/state/equipamentoStore.js';
import { calcularDisponivelEfetivo, unidadesPendentes } from '../../core/utils/estoque.js';
import { adicionarOuIncrementarItem, removerItemPorId, atualizarQuantidadeItem } from '../../core/utils/listaItens.js';
import { extrairAgendamentosAfetados } from '../../core/utils/agendamentosAfetados.js';
import type { AgendamentoAfetado, ItemEmprestimoPayload, LoanItemUI, ProblemaDevolucao } from '../../types/index.js';
import { t } from '../../core/state/i18nStore.js';

export { removerItemPorId };

const pendenteDe = (item: LoanItemUI | undefined): number => (item ? unidadesPendentes(item) : 0);

export interface ResultadoAjusteItem {
    ok: boolean;
    itens: LoanItemUI[];
    erro?: string;
}

export function adicionarItemDetalheComValidacao(
    itensAtuais: LoanItemUI[],
    itensOriginais: LoanItemUI[],
    novoItemBruto: LoanItemUI
): ResultadoAjusteItem {
    const novoItem: LoanItemUI = { ...novoItemBruto, quantidade: Math.max(1, Number(novoItemBruto.quantidade) || 1) };

    const equipamento = getEquipamentos().find((eq) => String(eq.id) === String(novoItem.id));
    const reservadoOriginal = pendenteDe(itensOriginais.find((item) => String(item.id) === String(novoItem.id)));
    const jaNoRascunho = pendenteDe(itensAtuais.find((item) => String(item.id) === String(novoItem.id)));
    const disponivelEfetivo = calcularDisponivelEfetivo(equipamento, reservadoOriginal);

    if (jaNoRascunho + novoItem.quantidade > disponivelEfetivo) {
        return {
            ok: false,
            itens: itensAtuais,
            erro: t('feedback.estoque_insuficiente_com_reservado')
                .replace('{nome}', novoItem.nome)
                .replace('{disponivel}', String(disponivelEfetivo))
                .replace('{reservado}', String(jaNoRascunho))
        };
    }

    return { ok: true, itens: adicionarOuIncrementarItem(itensAtuais, novoItem) };
}

export function atualizarQuantidadeComValidacao(
    itensAtuais: LoanItemUI[],
    itensOriginais: LoanItemUI[],
    id: string | number,
    quantidadeDesejada: number
): ResultadoAjusteItem {
    const equipamento = getEquipamentos().find((eq) => String(eq.id) === String(id));
    const reservadoOriginal = pendenteDe(itensOriginais.find((item) => String(item.id) === String(id)));
    const devolvida = itensAtuais.find((item) => String(item.id) === String(id))?.devolvida ?? 0;
    const disponivelEfetivo = calcularDisponivelEfetivo(equipamento, reservadoOriginal) + devolvida;
    const quantidadeValida = Math.max(1, devolvida, Number(quantidadeDesejada) || 1);

    if (quantidadeValida > disponivelEfetivo) {
        return {
            ok: false,
            itens: itensAtuais,
            erro: t('feedback.estoque_insuficiente_quantidade').replace('{disponivel}', String(disponivelEfetivo))
        };
    }

    return { ok: true, itens: atualizarQuantidadeItem(itensAtuais, id, quantidadeValida) };
}

export interface ResultadoDevolucao {
    /** Data gravada pelo servidor (só quando o empréstimo fechou). */
    gravada: Date | null;
    /** O que voltou nesta devolução, para o Desfazer. */
    devolvidosAgora: ItemEmprestimoPayload[];
    /** Unidades que ainda faltam (devolução parcial); 0 quando o empréstimo fechou. */
    faltam: number;
    /** Agendamentos que ficaram sem unidades por causa das que voltaram com problema. */
    afetados: AgendamentoAfetado[];
}

/**
 * Sem `dataDevolucao` (campo automático) o servidor usa o próprio horário. Sem `itens` volta tudo o que está
 * pendente; com `itens` só essas unidades (devolução parcial).
 */
export async function confirmarDevolucao(id: number, dataDevolucao?: string, itens?: ItemEmprestimoPayload[], problemas?: ProblemaDevolucao[]): Promise<ResultadoDevolucao> {
    const devolvido = await returnLoan(id, dataDevolucao, itens, problemas);
    const gravadaBruta = devolvido?.status === 'DEVOLVIDO' && devolvido.dataDevolucao ? new Date(devolvido.dataDevolucao) : null;
    const gravada = gravadaBruta && !Number.isNaN(gravadaBruta.getTime()) ? gravadaBruta : null;
    const faltam = devolvido?.status === 'DEVOLVIDO' ? 0 : (devolvido?.itens ?? [])
        .reduce((soma, item) => soma + Math.max(0, item.quantidade - (item.quantidadeDevolvida ?? 0)), 0);
    return { gravada, devolvidosAgora: devolvido?.devolvidosAgora ?? [], faltam, afetados: extrairAgendamentosAfetados(devolvido?.ocorrencias ?? []) };
}

/** Desfaz a devolução que acabou de ser registrada (botão "Desfazer" do aviso). */
export async function desfazerDevolucao(id: number, itens?: ItemEmprestimoPayload[]): Promise<void> {
    await reopenLoan(id, itens);
}

export async function salvarItensEmprestimo(id: number, itens: LoanItemUI[]): Promise<void> {
    if (!itens.length) {
        throw new Error('devolucao.emprestimo_precisa_item');
    }
    await updateLoan(id, { itens });
}