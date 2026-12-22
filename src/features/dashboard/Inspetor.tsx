import { useLayoutEffect, useRef } from 'react';
import { getEquipamentos } from '../../core/state/equipamentoStore.js';
import { getHistorico } from '../../core/state/loanStore.js';
import { t } from '../../core/state/i18nStore.js';
import { modalAberto } from '../../core/ui/atalhos.js';
import { animarTroca } from '../../core/ui/motion.js';
import { cx } from '../../shared/react/classes.js';
import { useEvento } from '../../shared/react/hooks.js';
import { Icone } from '../../shared/react/Icone.js';
import { StatusBadge } from '../../shared/react/StatusBadge.js';
import { DetalheEmprestimo, DetalheEquipamento } from './Detalhes.js';
import { StatusEmprestimo } from './Historico.js';
import { buscarEquipamentoPorId } from './service.js';
import { statusEstoqueEquipamento } from '../../core/utils/estoque.js';
import type { Equipamento, LoanUI } from '../../types/index.js';

/** The record the drawer shows. It is kept after closing, so the content stays while the drawer slides out. */
export interface Inspecao {
    tipo: 'estoque' | 'historico';
    id: string;
    aberto: boolean;
}

type Registro = { equipamento: Equipamento; loan?: never } | { loan: LoanUI; equipamento?: never };

function localizar({ tipo, id }: Inspecao): Registro | null {
    if (tipo === 'estoque') {
        const equipamento = buscarEquipamentoPorId(id, getEquipamentos());
        return equipamento && { equipamento };
    }
    const loan = getHistorico().items.find((l) => String(l.id) === id);
    return loan ? { loan } : null;
}

interface Props {
    inspecao: Inspecao | null;
    /** Records before and after the open one in the visible list; null at either end. */
    anterior: string | null;
    proximo: string | null;
    aoNavegar: (id: string) => void;
    aoFechar: () => void;
}

/** Detail panel beside the list (a drawer with backdrop on phones). ↑/↓ and its arrows walk the list, Escape closes. */
export function Inspetor({ inspecao, anterior, proximo, aoNavegar, aoFechar }: Props) {
    const gaveta = useRef<HTMLElement>(null);
    const corpo = useRef<HTMLDivElement>(null);
    const estavaAberto = useRef(false);
    const visto = useRef<(Registro & { chave: string }) | null>(null);
    const aberto = Boolean(inspecao?.aberto);

    // A record that left the list (filter, reload) stays as it was last seen.
    const chave = inspecao ? `${inspecao.tipo}:${inspecao.id}` : '';
    const achado = inspecao && localizar(inspecao);
    if (achado) visto.current = { ...achado, chave };
    const registro = visto.current?.chave === chave ? visto.current : null;
    const equipamento = registro?.equipamento;
    const status = equipamento && statusEstoqueEquipamento(equipamento);

    useLayoutEffect(() => {
        if (!inspecao) return;
        const antes = estavaAberto.current;
        estavaAberto.current = inspecao.aberto;
        const linha = gaveta.current?.parentElement?.querySelector<HTMLElement>(`.${inspecao.tipo}-row[data-id="${inspecao.id}"]`);
        if (!inspecao.aberto) {
            // Back to the row, unless the list is no longer on screen (focus() ignores hidden elements).
            if (antes && gaveta.current?.contains(document.activeElement)) linha?.focus({ preventScroll: true });
            return;
        }
        linha?.scrollIntoView({ block: 'nearest' });
        // Focus moves into the panel when it opens, so keyboard and screen-reader users land on the record.
        if (!antes) gaveta.current?.focus({ preventScroll: true });
        else animarTroca(corpo.current);
    }, [inspecao]);

    useEvento<KeyboardEvent>(document, 'keydown', (e) => {
        if (!aberto) return;
        if (e.key === 'Escape') {
            aoFechar();
            return;
        }
        if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
        if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
        // Arrows keep their own meaning inside fields, selects and tab lists.
        if ((e.target as HTMLElement).closest('input, select, textarea, [contenteditable="true"], [role="tablist"], [role="listbox"]')) return;
        if (modalAberto()) return;
        e.preventDefault();
        const id = e.key === 'ArrowUp' ? anterior : proximo;
        // On another screen there is no list to walk.
        if (id !== null && !gaveta.current?.closest('.panel:not(.active)')) aoNavegar(id);
    });

    return (
        <>
            <div className={cx('dashboard-detalhe-backdrop', aberto && 'active')} id="dashboard-detalhe-backdrop" onClick={aoFechar} />
            <aside ref={gaveta} className={cx('dashboard-detalhe-drawer', aberto && 'open')} id="dashboard-detalhe-drawer"
                aria-labelledby="dashboard-detalhe-titulo" tabIndex={-1}>
                <div className="devolucao-detalhe-conteudo" id="dashboard-detalhe-conteudo">
                    <div className="devolucao-detalhe-header dashboard-detalhe-header">
                        <div className="dashboard-detalhe-titulos">
                            <h3 id="dashboard-detalhe-titulo">
                                {equipamento ? equipamento.modelo || t('dashboard.detalhes_do_equipamento')
                                    : registro?.loan ? t('devolucao.emprestimo') : t('dashboard.detalhes')}
                            </h3>
                            <div className="dashboard-detalhe-estado" id="dashboard-detalhe-estado">
                                {status && <StatusBadge status={status} />}
                                {registro?.loan && <StatusEmprestimo loan={registro.loan} />}
                            </div>
                        </div>
                        <div className="dashboard-detalhe-nav">
                            <button type="button" className="devolucao-detalhe-fechar" id="btn-dashboard-detalhe-anterior"
                                aria-label={t('dashboard.registro_anterior')} aria-keyshortcuts="ArrowUp" title={t('dashboard.registro_anterior')}
                                disabled={Boolean(inspecao) && anterior === null} onClick={() => { if (anterior !== null) aoNavegar(anterior); }}>
                                <Icone nome="keyboard_arrow_up" />
                            </button>
                            <button type="button" className="devolucao-detalhe-fechar" id="btn-dashboard-detalhe-proximo"
                                aria-label={t('dashboard.proximo_registro')} aria-keyshortcuts="ArrowDown" title={t('dashboard.proximo_registro')}
                                disabled={Boolean(inspecao) && proximo === null} onClick={() => { if (proximo !== null) aoNavegar(proximo); }}>
                                <Icone nome="keyboard_arrow_down" />
                            </button>
                            <button type="button" className="devolucao-detalhe-fechar" id="btn-dashboard-detalhe-fechar"
                                aria-label={t('dashboard.fechar')} aria-keyshortcuts="Escape" onClick={aoFechar}>
                                <Icone nome="close" />
                            </button>
                        </div>
                    </div>
                    <div id="dashboard-detalhe-body" ref={corpo}>
                        {equipamento && <DetalheEquipamento equipamento={equipamento} />}
                        {registro?.loan && <DetalheEmprestimo loan={registro.loan} />}
                    </div>
                </div>
            </aside>
        </>
    );
}
