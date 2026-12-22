import { useState } from 'react';
import { flushSync } from 'react-dom';
import { formatarDataHoraCurta, t } from '../../core/state/i18nStore.js';
import { cx } from '../../shared/react/classes.js';
import { Icone } from '../../shared/react/Icone.js';
import type { LoanItemUI } from '../../types/index.js';

const LIMITE_LINHAS = 3;

function Falta({ chave }: { chave: string }) {
    return <><Icone nome="error" />{t(chave)}</>;
}

/** F11: an empty required field reads as missing (amber + icon), so Registrar never looks ready too early. */
function Valor({ id, valor, falta }: { id: string; valor: string; falta: string }) {
    return <dd id={id} className={valor ? undefined : 'is-falta'}>{valor || <Falta chave={falta} />}</dd>;
}

/** Past the limit the list ends in "…": a toggle that opens every item (and closes them again). */
export function ResumoItens({ itens }: { itens: LoanItemUI[] }) {
    const [aberto, setAberto] = useState(false);
    const excede = itens.length > LIMITE_LINHAS;
    // Back within the limit, the open state is forgotten.
    if (aberto && !excede) setAberto(false);
    const expandido = aberto && excede;
    const rotulo = expandido ? t('emprestimo.resumo_ver_menos') : t('emprestimo.resumo_ver_todos').replace('{n}', String(itens.length));
    return (
        <dd id="emprestimo-resumo-itens" className={itens.length ? undefined : 'is-falta'}>
            {!itens.length && <Falta chave="emprestimo.resumo_falta_itens" />}
            {(expandido ? itens : itens.slice(0, LIMITE_LINHAS)).map((item, i) => (
                <span key={item.id} className={cx('emprestimo-resumo-itens-linha', i >= LIMITE_LINHAS && 'is-revelada')}>{`${item.quantidade}x ${item.nome}`}</span>
            ))}
            {excede && (
                <button type="button" className="emprestimo-resumo-mais" aria-expanded={expandido} aria-label={rotulo} title={rotulo}
                    onClick={(e) => { flushSync(() => setAberto(!expandido)); e.currentTarget.focus(); }}>
                    {expandido ? <Icone nome="expand_less" /> : <><span aria-hidden="true">…</span><Icone nome="expand_more" /></>}
                </button>
            )}
        </dd>
    );
}

interface Props {
    responsavel: string;
    solicitante: string;
    itens: LoanItemUI[];
    data: string;
    prazo: Date | null;
}

export function ListaResumo({ responsavel, solicitante, itens, data, prazo }: Props) {
    return (
        <dl className="exportar-resumo-lista">
            <div className="exportar-resumo-item">
                <dt>{t('devolucao.responsavel')}</dt>
                <Valor id="emprestimo-resumo-responsavel" valor={responsavel.trim()} falta="emprestimo.resumo_falta_escolher" />
            </div>
            <div className="exportar-resumo-item" data-oculto-professor="">
                <dt>{t('shell.solicitante')}</dt>
                <Valor id="emprestimo-resumo-solicitante" valor={solicitante.trim()} falta="emprestimo.resumo_falta_preencher" />
            </div>
            <div className="exportar-resumo-item">
                <dt>{t('shell.itens')}</dt>
                <ResumoItens itens={itens} />
            </div>
            <div className="exportar-resumo-item">
                <dt>{t('shell.data_e_hora_resumo')}</dt>
                <Valor id="emprestimo-resumo-data" valor={data} falta="emprestimo.resumo_falta_preencher" />
            </div>
            <div className="exportar-resumo-item" data-so-professor="">
                <dt>{t('emprestimo.devolver_ate')}</dt>
                <Valor id="emprestimo-resumo-prazo" valor={formatarDataHoraCurta(prazo)} falta="emprestimo.resumo_falta_escolher" />
            </div>
        </dl>
    );
}
