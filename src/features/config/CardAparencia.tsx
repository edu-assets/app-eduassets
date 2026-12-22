import type { MouseEvent } from 'react';
import { definirIdioma, getIdioma, t, traduzirTexto } from '../../core/state/i18nStore.js';
import { definirTema, getPreferenciaTema, subscribe as subscribeTema } from '../../core/state/themeStore.js';
import { cx } from '../../shared/react/classes.js';
import { useAssinatura, useIdioma } from '../../shared/react/hooks.js';
import { Icone } from '../../shared/react/Icone.js';
import { BandeiraBrasil, BandeiraEua } from './bandeiras.js';

const TEMAS = [
    ['light', 'light_mode', 'auth.tema_claro'],
    ['dark', 'dark_mode', 'auth.tema_escuro'],
    ['system', 'brightness_auto', 'auth.tema_sistema']
] as const;

// Each language is named in itself. The English button's accessible name is "English" in both, to match its text.
const IDIOMAS = [
    { id: 'pt', lang: 'pt-BR', rotulo: () => t('auth.idioma_pt_nome'), nome: 'Português', Bandeira: BandeiraBrasil },
    { id: 'en', lang: 'en', rotulo: () => 'English', nome: 'English', Bandeira: BandeiraEua }
] as const;

let timersIdioma: number[] = [];

/** Fades the panel out, switches the language, fades it back in. */
function trocarIdioma(idioma: 'pt' | 'en', e: MouseEvent<HTMLElement>): void {
    if (idioma === getIdioma()) return;
    const painel = e.currentTarget.closest('#panel-config');
    if (!painel) {
        definirIdioma(idioma);
        return;
    }
    timersIdioma.forEach((timer) => window.clearTimeout(timer));
    painel.classList.add('config-panel--language-switching');
    timersIdioma = [
        window.setTimeout(() => definirIdioma(idioma), 120),
        window.setTimeout(() => painel.classList.remove('config-panel--language-switching'), 280)
    ];
}

/** Theme (the saved preference is marked, not the resolved theme) and interface language. */
export function CardAparencia() {
    const idioma = useIdioma();
    useAssinatura(subscribeTema);
    const tema = getPreferenciaTema();
    return (
        <div className="config-card">
            <div className="flex items-start gap-3.5 pb-5 mb-5 border-b border-b-line baixa-1024:pb-3 baixa-1024:mb-3 max-640:pb-3.5 max-640:mb-3.5">
                <span className="config-icon text-brand-ink"><Icone nome="palette" /></span>
                <div>
                    <h3 className="config-card-title">{t('shell.aparencia')}</h3>
                    <p className="config-card-desc">{t('shell.personalize_como_o_sistema_e_exibido_par')}</p>
                </div>
            </div>
            <div className="config-item config-item--control">
                <div className="config-item-info">
                    <span className="config-item-icon config-item-icon-neutral"><Icone nome="contrast" /></span>
                    <div className="config-item-text">
                        <span className="config-item-title">{t('shell.tema')}</span>
                        {' '}
                        <span className="config-item-desc">{t('shell.alterne_entre_temas_ou_siga_dispositivo')}</span>
                    </div>
                </div>
                <div className="inline-flex items-center gap-2 shrink-0 max-640:self-end max-440:grid max-440:grid-cols-3 max-440:w-full" id="config-tema-group" role="group" aria-label={t('shell.tema')}>
                    {TEMAS.map(([id, icone, chave]) => (
                        <button key={id} type="button" className={cx('config-tema-btn', tema === id && 'active')}
                            data-tema={id} aria-pressed={tema === id} onClick={() => definirTema(id)}>
                            <Icone nome={icone} />
                            {' '}
                            <span>{t(chave)}</span>
                        </button>
                    ))}
                </div>
            </div>
            <div className="config-item config-item--control">
                <div className="config-item-info">
                    <span className="config-item-icon config-item-icon-neutral"><Icone nome="language" /></span>
                    <div className="config-item-text">
                        <span className="config-item-title">{traduzirTexto('Idioma / Language')}</span>
                        {' '}
                        <span className="config-item-desc">{t('shell.idioma_desc')}</span>
                    </div>
                </div>
                <div className="config-lang-switch" id="config-idioma-group" role="group" aria-label={t('auth.idioma')}>
                    {IDIOMAS.map(({ id, lang, rotulo, nome, Bandeira }) => (
                        <button key={id} type="button" className={cx('config-toggle-btn', idioma === id && 'active')}
                            data-idioma={id} lang={lang} aria-label={rotulo()} title={rotulo()} aria-pressed={idioma === id}
                            aria-current={idioma === id ? 'true' : undefined} onClick={(e) => trocarIdioma(id, e)}>
                            <span className={`config-flag config-flag--${id}`} aria-hidden="true"><Bandeira /></span>
                            {' '}
                            <span className="config-lang-nome">{nome}</span>
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
}
