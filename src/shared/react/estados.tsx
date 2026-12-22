import type { ReactNode } from 'react';
import { t } from '../../core/state/i18nStore.js';
import { getLoadStatus, tentarNovamente, type ChaveCarga } from '../../core/state/loadStatus.js';
import { caminhoAvatarUsuario, caminhoIconeEquipamento, caminhoIlustracao, type NomeIlustracao } from '../components/kitVisual.js';
import { cx } from './classes.js';

/** Decorative kit illustration; `pequena` for lists and dialogs. */
export function Ilustracao({ nome, pequena = false }: { nome: NomeIlustracao; pequena?: boolean }) {
    return <img src={caminhoIlustracao(nome)} alt="" className={cx('estado-ilustracao', pequena && 'estado-ilustracao--sm')} width={240} height={180} loading="lazy" decoding="async" />;
}

/** Decorative category icon; renders nothing when the category has none. */
export function IconeEquipamento({ categoria, className }: { categoria: string | null | undefined; className: string }) {
    const src = caminhoIconeEquipamento(categoria);
    return src ? <img src={src} alt="" className={className} width={32} height={32} loading="lazy" decoding="async" /> : null;
}

export function AvatarUsuario({ id, className }: { id: number | null | undefined; className: string }) {
    return <img src={caminhoAvatarUsuario(id)} alt="" className={className} width={40} height={40} decoding="async" />;
}

interface EstadoVazioProps {
    className?: string;
    ilustracao?: NomeIlustracao;
    pequena?: boolean;
    titulo: ReactNode;
    tituloClass?: string;
    subtitulo?: ReactNode;
    subtituloClass?: string;
}

export function EstadoVazio({ className, ilustracao, pequena, titulo, tituloClass, subtitulo, subtituloClass }: EstadoVazioProps) {
    return (
        <div className={className}>
            {ilustracao && <Ilustracao nome={ilustracao} pequena={pequena} />}
            <p className={tituloClass}>{titulo}</p>
            {subtitulo && <p className={subtituloClass}>{subtitulo}</p>}
        </div>
    );
}

interface SemResultadosProps {
    /** Text searched for; empty when only filters are active. */
    consulta?: string;
    limpar?: 'busca' | 'filtros';
    aoLimpar: () => void;
    className?: string;
    tituloClass?: string;
    botaoClass?: string;
}

export function SemResultados({ consulta = '', limpar = 'busca', aoLimpar, className, tituloClass, botaoClass = 'btn btn-neutral btn-sm' }: SemResultadosProps) {
    const termo = consulta.trim();
    return (
        <div className={className} data-estado-vazio="sem-resultados">
            <Ilustracao nome="buscaSemResultados" pequena />
            <p className={tituloClass}>{termo ? t('shell.nenhum_resultado_para').replace('{q}', termo) : t('shell.nenhum_resultado_filtros_atuais')}</p>
            <button type="button" className={botaoClass} data-limpar-busca="" onClick={aoLimpar}>
                {t(limpar === 'filtros' ? 'shell.limpar_filtros' : 'shell.limpar_busca')}
            </button>
        </div>
    );
}

export function Esqueleto({ linhas = 4 }: { linhas?: number }) {
    return Array.from({ length: linhas }, (_, i) => (
        <div key={i} className="skeleton-linha" aria-hidden="true">
            <span className="skeleton-bloco skeleton-bloco--curto" /><span className="skeleton-bloco" /><span className="skeleton-bloco skeleton-bloco--medio" />
        </div>
    ));
}

export function ErroCarga({ aoTentar }: { aoTentar: () => void }) {
    return (
        <div className="load-error" role="alert">
            <Ilustracao nome="erroConexao" pequena />
            <p className="load-error-texto">{t('loadstate.erro_carregar')}</p>
            <button type="button" className="btn btn-neutral load-error-retry" data-load-retry="" onClick={aoTentar}>{t('loadstate.tentar_novamente')}</button>
        </div>
    );
}

/** Skeleton while the first load runs, error with retry when it failed, otherwise the children. Set aria-busy on the
 * container with `getLoadStatus(chave).status === 'carregando'`. The panel must call useEstadoCarga(chave). */
export function Carga({ chave, linhas, children }: { chave: ChaveCarga; linhas?: number; children: ReactNode }) {
    const { status } = getLoadStatus(chave);
    if (status === 'carregando') return <Esqueleto linhas={linhas} />;
    if (status === 'erro') return <ErroCarga aoTentar={() => { void tentarNovamente(chave); }} />;
    return children;
}
