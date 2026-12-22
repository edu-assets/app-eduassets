import { useEffect, useState, type ReactNode } from 'react';
import { hrefDoPainel } from '../../core/layout/navigation.js';
import { t } from '../../core/state/i18nStore.js';
import { cx } from '../../shared/react/classes.js';
import { useIdioma } from '../../shared/react/hooks.js';
import { Icone } from '../../shared/react/Icone.js';
import { guiaRapidoDisponivel, urlGuiaRapido } from './guiaRapido.js';
import { ResumoAgora } from './ResumoAgora.js';

/** Stays hidden until the guide file exists. */
function BotaoGuiaRapido() {
    const idioma = useIdioma();
    const [disponivel, setDisponivel] = useState(false);
    useEffect(() => { void guiaRapidoDisponivel().then(setDisponivel); }, []);
    return (
        <a className="btn btn-neutral inicio-cta" id="inicio-guia-rapido" href={urlGuiaRapido(idioma)} target="_blank" rel="noopener" hidden={!disponivel}>
            <Icone nome="menu_book" />
            {' '}
            <span>{t('inicio.guia_rapido')}</span>
        </a>
    );
}

interface AcaoProps {
    painel: string;
    cor: string;
    icone: string;
    titulo: ReactNode;
    descricao: string;
    principal?: boolean;
}

function Acao({ painel, cor, icone, titulo, descricao, principal }: AcaoProps) {
    return (
        <a href={hrefDoPainel(painel)} className={cx('inicio-acao-card', principal && 'inicio-acao-card--principal', 'nav-link')} data-panel={painel}>
            <span className={`inicio-acao-icon inicio-acao-icon-${cor}`}><Icone nome={icone} /></span>
            <div className="flex-auto min-w-0 flex flex-col gap-0.5">
                <span className="overflow-hidden text-base font-semibold text-ellipsis whitespace-nowrap text-ink max-640:text-sm">{titulo}</span>
                {' '}
                <span className="text-xs leading-cozy text-muted max-640:hidden">{descricao}</span>
            </div>
        </a>
    );
}

export function InicioPainel() {
    useIdioma();
    return (
        <>
            <h2 className="visually-hidden">{t('shell.inicio')}</h2>
            <div className="inicio-hero-card">
                <div className="flex items-center gap-12">
                    <div className="flex-auto min-w-0 flex flex-col gap-2">
                        <span className="text-xs font-bold tracking-label uppercase text-band-accent">{t('shell.bem_vindo_ao')}</span>
                        {' '}
                        <img className="inicio-logo-img logo-tema-claro" src="/assets/logos/eduAssets_logo-light.svg" alt={t('shell.eduassets')} width="1806" height="256" />
                        {' '}
                        <img className="inicio-logo-img logo-tema-escuro" src="/assets/logos/eduAssets_logo-dark.svg" alt="" aria-hidden="true" width="1806" height="256" />
                        <p className="inicio-descricao">{t('shell.utilize_o_menu_lateral_para_registrar_em')}</p>
                        <div className="flex items-center flex-wrap gap-3">
                            <a href={hrefDoPainel('panel-emprestimo')} className="btn btn-primary inicio-cta nav-link" data-panel="panel-emprestimo">
                                <Icone nome="open_in_new" />
                                {` ${t('shell.comecar')}`}
                            </a>
                            <BotaoGuiaRapido />
                        </div>
                    </div>
                    <div className="inicio-hero-img-placeholder"><Icone nome="add_photo_alternate" /></div>
                </div>
            </div>
            <div className="inicio-acoes">
                <h3 className="m-0 font-sans text-md font-semibold text-ink mb-3">{t('shell.acoes_rapidas')}</h3>
                <div className="inicio-acoes-grid">
                    <Acao painel="panel-emprestimo" cor="primary" icone="open_in_new" principal descricao={t('shell.registrar_um_novo_emprestimo_de_equipame')}
                        titulo={<><span className="max-640:hidden">{t('shell.comecar')}</span><span className="hidden max-640:inline">{t('inicio.acao_emprestimo_curto')}</span></>} />
                    {' '}
                    <Acao painel="panel-devolucao" cor="success" icone="assignment_return" titulo={t('shell.devolucoes')} descricao={t('shell.ver_emprestimos_em_aberto_e_registrar_de')} />
                    {' '}
                    <Acao painel="panel-dashboard" cor="secondary" icone="dashboard" titulo={t('shell.dashboard')} descricao={t('shell.ver_estatisticas_e_registros_do_sistema')} />
                    {' '}
                    <Acao painel="panel-controle" cor="warning" icone="inventory" titulo={t('inicio.resumo_ocorrencias')} descricao={t('shell.gerenciar_ocorrencias_e_manutencoes')} />
                </div>
            </div>
            <ResumoAgora />
        </>
    );
}
