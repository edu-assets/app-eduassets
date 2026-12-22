import type { KeyboardEvent } from 'react';
import { t } from '../../core/state/i18nStore.js';
import { cx } from '../../shared/react/classes.js';
import { EstadoVazio, IconeEquipamento, SemResultados } from '../../shared/react/estados.js';
import { Icone } from '../../shared/react/Icone.js';
import { StatusBadge } from '../../shared/react/StatusBadge.js';
import { contagensEstoque } from './service.js';
import { statusEstoqueEquipamento } from '../../core/utils/estoque.js';
import type { Equipamento } from '../../types/index.js';

/** Enter and Space act as a click on a `role="button"` row. */
export function teclaDaLinha(e: KeyboardEvent, abrir: () => void): void {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    abrir();
}

interface Props {
    equipamentos: Equipamento[];
    /** Search that emptied the list; tells "no results" from "nothing registered". */
    consulta?: string;
    /** Id of the row open in the inspector. */
    marcado?: string | null;
    aoAbrir: (id: string) => void;
    aoLimpar: () => void;
}

export function Estoque({ equipamentos, consulta = '', marcado, aoAbrir, aoLimpar }: Props) {
    const contagens = contagensEstoque();
    return (
        <>
            <div className="estoque-header">
                <span>{t('dashboard.equipamento')}</span>
                <span>{t('dashboard.total')}</span>
                <span>{t('dashboard.disponivel')}</span>
                <span>{t('dashboard.emprestados')}</span>
                <span>{t('dashboard.manutencao')}</span>
                <span>{t('dashboard.quebrado')}</span>
            </div>
            {!equipamentos.length && (consulta.trim()
                ? <SemResultados consulta={consulta} aoLimpar={aoLimpar} className="estado-vazio-resultados" />
                : <EstadoVazio className="estado-vazio-resultados" ilustracao="semEquipamentos" pequena titulo={t('dashboard.nenhum_equipamento_cadastrado')} />)}
            {equipamentos.map((equipamento) => {
                const id = String(equipamento.id);
                const status = statusEstoqueEquipamento(equipamento);
                return (
                    <div key={id} className={cx('estoque-row', status === 'desativado' && 'is-desativado', marcado === id && 'is-inspecionado')}
                        data-id={id} data-equipamento-id={id} role="button" tabIndex={0} aria-current={marcado === id || undefined}
                        onClick={() => aoAbrir(id)} onKeyDown={(e) => teclaDaLinha(e, () => aoAbrir(id))}>
                        <span data-col="categoria">
                            <IconeEquipamento categoria={equipamento.categoria?.nome} className="shrink-0 w-8 h-8 max-640:w-7 max-640:h-7" />
                            <span className="flex flex-col gap-0.5 min-w-0">
                                <span className="estoque-modelo">{equipamento.modelo}</span>
                                <span className="estoque-categoria">{equipamento.categoria?.nome ?? ''}</span>
                            </span>
                        </span>
                        <span data-col="total" data-label={t('dashboard.total')}>{equipamento.quantidadeTotal}</span>
                        <span data-col="disponivel" data-label={t('dashboard.disponivel')}><Disponivel quantidade={equipamento.quantidadeDisponivel} status={status} /></span>
                        <span data-col="emprestado" data-label={t('dashboard.emprestados')}>{contagens.emprestado.get(id) ?? 0}</span>
                        <span data-col="manutencao" data-label={t('dashboard.manutencao')}>{contagens.manutencao.get(id) ?? 0}</span>
                        <span data-col="quebrado" data-label={t('dashboard.quebrado')}>{equipamento.quantidadeQuebrada}</span>
                    </div>
                );
            })}
        </>
    );
}

// One mark per cell: "Esgotado" replaces the 0 it would repeat; low stock tints the number and names it on hover
// and for screen readers, instead of a number plus a seal side by side.
function Disponivel({ quantidade, status }: { quantidade: number; status: ReturnType<typeof statusEstoqueEquipamento> }) {
    if (status === 'esgotado' || status === 'desativado') return <StatusBadge status={status} />;
    if (status !== 'estoque-baixo') return quantidade;
    return (
        <span className="estoque-qtd--baixo" title={t('dashboard.estoque_baixo')}>
            <Icone nome="warning" />{quantidade}<span className="visually-hidden">{t('dashboard.estoque_baixo')}</span>
        </span>
    );
}
