import { getEquipamentos } from '../../core/state/equipamentoStore.js';
import { t } from '../../core/state/i18nStore.js';
import { getEquipamentoIcon } from '../../core/utils/equipamentoIcons.js';
import { Icone } from '../../shared/react/Icone.js';
import type { LoanItemUI } from '../../types/index.js';

export function LinhaItem({ item, aoRemover }: { item: LoanItemUI; aoRemover: () => void }) {
    const categoria = getEquipamentos().find((eq) => String(eq.id) === String(item.id))?.categoria?.nome;
    const rotulo = `${item.quantidade}x ${item.nome}${categoria ? ` — ${categoria}` : ''}`;
    return (
        <div className="item-emprestimo-row" title={rotulo}>
            <Icone nome={getEquipamentoIcon(item.id)} className="item-emprestimo-icone flex-none text-base w-4 h-4 text-primary" />
            <span className="item-emprestimo-qtd flex-none font-bold text-brand-ink">{`${item.quantidade}x`}</span>
            <span className="item-emprestimo-nome flex-auto min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">{item.nome}</span>
            <button type="button" className="item-emprestimo-remover" data-id={item.id} aria-label={`${t('devolucao.remover')}: ${rotulo}`}
                title={t('devolucao.remover')} onClick={aoRemover}>
                <Icone nome="close" />
            </button>
        </div>
    );
}

export function ItensAdicionados({ itens, aoRemover }: { itens: LoanItemUI[]; aoRemover: (id: string | number) => void }) {
    return (
        <>
            <div className="itens-emprestimo-header">
                <span>{t('shell.itens_adicionados')}</span>
                <span className="itens-emprestimo-count" id="itens-emprestimo-count">{`(${itens.length})`}</span>
            </div>
            <div className="itens-emprestimo-list" id="itens-emprestimo-list">
                {itens.map((item) => <LinhaItem key={item.id} item={item} aoRemover={() => aoRemover(item.id)} />)}
                {!itens.length && (
                    <div className="itens-emprestimo-empty">
                        <span className="icon-badge icon-badge--lg icon-badge--neutral"><Icone nome="inventory_2" /></span>
                        <span className="itens-emprestimo-empty-titulo">{t('emprestimo.nenhum_item_adicionado_ainda')}</span>
                        <span className="itens-emprestimo-empty-sub">{t('emprestimo.adicione_equipamentos_acima_para_criar_a')}</span>
                    </div>
                )}
            </div>
        </>
    );
}
