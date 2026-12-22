import { useEffect, useRef, type MouseEvent } from 'react';
import { formatarDataHoraCurta, t } from '../../core/state/i18nStore.js';
import { getLoadStatus } from '../../core/state/loadStatus.js';
import { getIconeCategoria } from '../../core/utils/equipamentoIcons.js';
import { cx } from '../../shared/react/classes.js';
import { Carga, EstadoVazio } from '../../shared/react/estados.js';
import { Icone } from '../../shared/react/Icone.js';
import { ListaAnimada } from '../../shared/react/ListaAnimada.js';
import type { SelecaoLote } from '../../shared/react/selecaoLote.js';
import { PROBLEMAS, podeResolver, type Tipo } from './constantes.js';
import { focarPrimeiroItem } from './menus.js';
import type { OcorrenciaUI } from '../../types/index.js';

export type Acao = 'resolver' | 'editar' | 'excluir';

interface Comum {
    tipo: Tipo;
    selecionada: number | null;
    menuAberto: number | null;
    lote: SelecaoLote;
    aoAlternarMenu: (id: number) => void;
    aoEscolher: (acao: Acao, registro: OcorrenciaUI) => void;
}

/** One tab's list. All four stay in the page; CSS shows the active one. */
export function AbaRegistros({ registros, ativa, ...comum }: Comum & { registros: OcorrenciaUI[]; ativa: boolean }) {
    const { tipo } = comum;
    const ehResolvido = tipo === 'resolvidos';
    return (
        <ListaAnimada seletor=".registros-row" className={cx('controle-tab-content', ativa && 'active')} id={`tab-${tipo}`} data-tipo={tipo}
            role="tabpanel" aria-labelledby={`controle-tab-btn-${tipo}`} aria-busy={getLoadStatus('ocorrencias').status === 'carregando' || undefined}>
            <div className={cx('registros-header', ehResolvido && 'registros-header-resolvidos')}>
                <span />
                <span>{t('shell.equipamento')}</span>
                <span>{t('shell.problema')}</span>
                <span>{t('shell.descricao')}</span>
                <span>{t(ehResolvido ? 'autoria.resolvida_por' : 'autoria.registrado_por')}</span>
                {ehResolvido && <span>{t('shell.medidas_tomadas')}</span>}
                <span />
            </div>
            <Carga chave="ocorrencias">
                {registros.length
                    ? registros.map((registro) => <Linha key={registro.id} registro={registro} {...comum} />)
                    : <EstadoVazio className="controle-empty-state" ilustracao="semOcorrencias" pequena titulo={t('controle.nenhum_registro_encontrado')} />}
            </Carga>
        </ListaAnimada>
    );
}

function Linha({ registro, ...comum }: Comum & { registro: OcorrenciaUI }) {
    const { tipo, lote } = comum;
    const ehResolvido = tipo === 'resolvidos';
    const problema = PROBLEMAS[registro.problema] ?? PROBLEMAS.outro;
    const dataReferencia = ehResolvido ? (registro.resolvidoEm || registro.registradoEm) : registro.registradoEm;
    const dataTexto = formatarDataHoraCurta(dataReferencia);

    // One action path (F15): clicking a row opens its own menu (Resolver / Editar / Excluir).
    const clicar = (e: MouseEvent): void => {
        if ((e.target as HTMLElement).closest('a, button, input, select, textarea, label')) return;
        // F4: stop the original click too, or the document "click outside" closes the menu at once.
        e.stopPropagation();
        comum.aoAlternarMenu(registro.id);
    };

    return (
        <div className={cx('registros-row', ehResolvido && 'registros-row-resolvidos', comum.selecionada === registro.id && 'selected', podeResolver(tipo) && lote.tem(registro.id) && 'is-selecionado')}
            data-id={registro.id} data-equipamento-id={registro.equipamentoId} data-tipo={tipo} data-status={registro.status}
            data-problema={registro.problema} data-categoria={registro.categoria} data-modelo={registro.modelo} data-numero={registro.numero}
            data-descricao={registro.descricao} data-registrado-em={dataTexto} data-medidas={ehResolvido ? registro.medidas || '' : undefined}
            onClick={clicar}>
            {/* The row icon is the item's category, tinted by the tab (blue note, amber maintenance, red broken, green resolved). */}
            <span className="registros-row-icon">
                <span className="icon-badge icon-badge--md icon-badge--primary" title={registro.categoria}>
                    <Icone nome={getIconeCategoria(registro.categoria)} />
                </span>
            </span>
            <span data-col="modelo">{registro.modelo}</span>
            {/* Category and asset number share the line under the model. */}
            <span className="registros-sublinha">
                <span data-col="categoria">{registro.categoria}</span>
                {/* Asset tag: an identifier, not a link, so mono rather than brand blue. */}
                {registro.numero && <span className="font-mono wrap-anywhere" data-col="numero">{registro.numero}</span>}
            </span>
            <span className="controle-problema-badge"><Icone nome={problema.icon} />{t(problema.label)}</span>
            <span data-col="descricao">
                {registro.descricao}
                {registro.devolvidoPorPessoa && <small className="registros-devolvido-por">{t('controle.voltou_com').replace('{pessoa}', registro.devolvidoPorPessoa)}</small>}
            </span>
            <span className="registros-data" data-col="registrado-em">
                <Autoria registro={registro} ehResolvido={ehResolvido} />
                <time className="registros-data-valor" dateTime={dataReferencia}>{dataTexto}</time>
            </span>
            {ehResolvido && <span data-col="medidas" data-label={t('shell.medidas_tomadas')}>
                {registro.desfecho === 'BAIXA' && <strong className="registros-baixa">{t('controle.baixa')}</strong>}
                {registro.medidas || '—'}
            </span>}
            <Menu id={registro.id} registro={registro} {...comum} />
        </div>
    );
}

/** Who leads the cell (the header says "Registrado por" / "Resolvida por"); every authorship line stays in the tooltip. */
function Autoria({ registro, ehResolvido }: { registro: OcorrenciaUI; ehResolvido: boolean }) {
    const autor = registro[ehResolvido ? 'resolvidoPor' : 'criadoPor']?.nome;
    if (!autor) return null;
    const campos = [['criadoPor', 'autoria.criada_por'], ['atualizadoPor', 'autoria.editado_por']] as Array<['criadoPor' | 'atualizadoPor' | 'resolvidoPor', string]>;
    if (ehResolvido) campos.push(['resolvidoPor', 'autoria.resolvida_por']);
    const titulo = campos
        .filter(([campo]) => registro[campo]?.nome)
        .map(([campo, chave]) => `${t(chave)} ${registro[campo]!.nome}`)
        .join('\n');
    // Who registered (or resolved) it leads the cell in ink; the date recedes under the name.
    return <div className="autoria-bloco autoria-bloco--linha" title={titulo}><span className="registros-autor text-sm font-semibold text-ink">{autor}</span></div>;
}

function Menu({ id, registro, tipo, menuAberto, lote, aoAlternarMenu, aoEscolher }: Comum & { id: number; registro: OcorrenciaUI }) {
    const menu = useRef<HTMLDivElement>(null);
    const aberto = menuAberto === id;
    useEffect(() => { if (aberto) focarPrimeiroItem(menu.current!); }, [aberto]);
    return (
        <span className="registros-row-menu-wrap">
            {podeResolver(tipo) && (
                <label className="lote-selecionar" title={t('lote.selecionar')}>
                    <input type="checkbox" className="lote-checkbox" data-lote-id={id} aria-label={t('lote.selecionar')} checked={lote.tem(id)} onChange={() => lote.alternar(id)} />
                </label>
            )}
            <button type="button" className="registros-row-menu-btn" aria-label={t('controle.mais_opcoes')} aria-haspopup="menu" aria-expanded={aberto}
                onClick={(e) => { e.stopPropagation(); aoAlternarMenu(id); }}>
                <Icone nome="more_vert" />
            </button>
            <div className={cx('registros-row-menu', aberto && 'active')} role="menu" ref={menu}>
                {podeResolver(tipo) && (
                    <button type="button" role="menuitem" className="registros-row-menu-opcao" data-acao="resolver" data-requires-auth="" onClick={() => aoEscolher('resolver', registro)}>{t('controle.resolver')}</button>
                )}
                {tipo !== 'resolvidos' && (
                    <button type="button" role="menuitem" className="registros-row-menu-opcao" data-acao="editar" data-requires-auth="" onClick={() => aoEscolher('editar', registro)}>{t('controle.editar')}</button>
                )}
                <button type="button" role="menuitem" className="registros-row-menu-opcao registros-row-menu-opcao-danger" data-acao="excluir" data-requires-admin="" onClick={() => aoEscolher('excluir', registro)}>{t('controle.excluir')}</button>
            </div>
        </span>
    );
}
