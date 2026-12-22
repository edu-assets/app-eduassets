import { Fragment } from 'react';
import { formatarDataHoraCurta, t } from '../../core/state/i18nStore.js';
import type { CampoAutor, ComAutoria } from '../../core/utils/autoria.js';

export type LinhaAutoria = { campo: CampoAutor; chave: string; comData?: boolean };

/** "Registrado por: Nome" lines, in the given order. A missing or null author gives no line ("Criado por —" says nothing). */
export function LinhasAutoria({ obj, linhas }: { obj: ComAutoria; linhas: LinhaAutoria[] }) {
    return linhas.filter(({ campo }) => obj[campo]).map(({ campo, chave, comData }) => {
        const data = comData && obj.atualizadoEm && !Number.isNaN(Date.parse(obj.atualizadoEm)) ? formatarDataHoraCurta(obj.atualizadoEm) : '';
        return (
            <Fragment key={campo}>
                <span className="autoria-linha">
                    <span className="autoria-rotulo">{t(chave)}</span> <span className="autoria-nome">{obj[campo]?.nome}</span>
                    {data && <> <span className="autoria-data">· {data}</span></>}
                </span>
            </Fragment>
        );
    });
}

const temLinha = (obj: ComAutoria, linhas: LinhaAutoria[]): boolean => linhas.some(({ campo }) => obj[campo]);

/** The lines inside their container; nothing at all when there is no author to show (e.g. guest). */
export function BlocoAutoria({ obj, linhas, className = 'autoria-bloco' }: { obj: ComAutoria; linhas: LinhaAutoria[]; className?: string }) {
    return temLinha(obj, linhas) ? <div className={className}><LinhasAutoria obj={obj} linhas={linhas} /></div> : null;
}

export const autoriaEmprestimo = (status: string): LinhaAutoria[] => [
    { campo: 'criadoPor', chave: 'autoria.registrado_por' },
    { campo: 'atualizadoPor', chave: 'autoria.editado_por', comData: true },
    ...(status === 'devolvido' ? [{ campo: 'devolvidoPor', chave: 'autoria.devolvido_por' } as const] : []),
];

export const AUTORIA_EQUIPAMENTO: LinhaAutoria[] = [
    { campo: 'criadoPor', chave: 'autoria.cadastrado_por' },
    { campo: 'atualizadoPor', chave: 'autoria.atualizado_por' },
];
