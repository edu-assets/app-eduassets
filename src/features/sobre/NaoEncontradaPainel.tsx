import { hrefDoPainel } from '../../core/layout/navigation.js';
import { t } from '../../core/state/i18nStore.js';
import { useIdioma } from '../../shared/react/hooks.js';
import { Icone } from '../../shared/react/Icone.js';

const ACOES = [
    { painel: 'panel-inicio', tom: 'primary', icone: 'home', titulo: 'shell.ir_para_o_inicio', texto: 'shell.acesse_a_pagina_inicial_do_sistema' },
    { painel: 'panel-dashboard', tom: 'secondary', icone: 'dashboard', titulo: 'shell.ver_dashboard', texto: 'shell.veja_um_resumo_geral_do_sistema' },
    { painel: 'panel-controle', tom: 'success', icone: 'inventory', titulo: 'shell.ver_ocorrencias', texto: 'shell.gerenciamento_e_registro_de_aparelhos_el' },
] as const;

export function NaoEncontradaPainel() {
    useIdioma();
    return (
        <>
            <h2 className="panel-title">
                <span className="icon-badge icon-badge--lg icon-badge--primary"><Icone nome="travel_explore" /></span>{' '}
                <span>{t('shell.pagina_nao_encontrada')}</span>
            </h2>
            <p className="panel-subtitle">{t('shell.a_pagina_que_voce_esta_procurando_pode_t')}</p>
            <div className="notfound-container">
                <div className="flex flex-col items-center gap-1.5">
                    <img className="block w-55 max-w-full h-auto mb-1 baixa-1024:w-37.5" src="/assets/kit/ilustracoes/pagina-nao-encontrada.svg" alt="" width="240" height="180" />
                    <span className="notfound-code" aria-hidden="true">404</span>
                </div>
                <div className="w-full bg-surface-white border border-line rounded-lg shadow-sm p-6.5 text-left baixa-1024:py-4 baixa-1024:px-5 max-640:p-4.5">
                    <h3 className="notfound-acoes-titulo">{t('shell.o_que_voce_pode_fazer')}</h3>
                    <div className="notfound-acoes-grid">
                        {ACOES.map(({ painel, tom, icone, titulo, texto }) => (
                            <a key={painel} href={hrefDoPainel(painel)} className="notfound-acao-item nav-link" data-panel={painel}>
                                <span className={`notfound-acao-icon notfound-acao-icon-${tom}`}><Icone nome={icone} /></span>
                                <div className="flex flex-col gap-0.5 min-w-0">
                                    <span className="notfound-acao-titulo">{t(titulo)}</span>
                                    <span className="notfound-acao-desc">{t(texto)}</span>
                                </div>
                                <Icone nome="arrow_forward" className="ml-auto shrink-0 text-md w-4.5 h-4.5 text-muted" />
                            </a>
                        ))}
                    </div>
                </div>
                <div className="notfound-info-banner">
                    <span className="icon-badge icon-badge--sm icon-badge--info"><Icone nome="info" /></span>
                    <span>{t('shell.se_voce_acredita_que_isso_e_um_erro_entr')}</span>
                </div>
            </div>
        </>
    );
}
