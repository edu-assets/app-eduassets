import type { ReactNode } from 'react';
import { openConsentPreferences } from '../../core/analytics/analyticsConsent.js';
import { getTelaEntrada, subscribeTelaEntrada, type TelaLegal } from '../../core/layout/telaEntrada.js';
import { t } from '../../core/state/i18nStore.js';
import { cx } from '../../shared/react/classes.js';
import { useAssinatura, useIdioma } from '../../shared/react/hooks.js';
import { Icone } from '../../shared/react/Icone.js';
import { Modal } from '../../shared/react/Modal.js';
import { fecharTelaLegal, mostrarTelaLegal } from './entrada.js';

const EMAIL_CONTATO = 'dasilva-thiago@eduassets.tech';

/** Link to the terms or the privacy policy, opened over the current screen. */
export function LinkLegal({ tela, children }: { tela: TelaLegal; children: ReactNode }) {
    return <a href={tela === 'terms' ? '#termos' : '#privacidade'} onClick={(e) => { e.preventDefault(); mostrarTelaLegal(tela); }}>{children}</a>;
}

interface Secao { titulo: string; texto?: string; itens?: string[]; depois?: string; larga?: boolean }

const TERMOS: Secao[] = [
    { titulo: 'terms.acceptance_title', texto: 'terms.acceptance_text', larga: true },
    { titulo: 'terms.purpose_title', texto: 'terms.purpose_text' },
    { titulo: 'terms.access_title', texto: 'terms.access_text' },
    { titulo: 'terms.guest_title', texto: 'terms.guest_text' },
    { titulo: 'terms.responsibility_title', texto: 'terms.responsibility_text' },
    {
        titulo: 'terms.use_title', texto: 'terms.use_text', depois: 'terms.use_followup',
        itens: ['terms.use_item_auth', 'terms.use_item_records', 'terms.use_item_credentials', 'terms.use_item_exploit', 'terms.use_item_illegal'],
    },
    { titulo: 'terms.integrity_title', texto: 'terms.integrity_text' },
    { titulo: 'terms.availability_title', texto: 'terms.availability_text' },
    { titulo: 'terms.privacy_title', texto: 'terms.privacy_text' },
    { titulo: 'terms.changes_title', texto: 'terms.changes_text', larga: true },
];

const PRIVACIDADE: Secao[] = [
    { titulo: 'privacy.controller_title', texto: 'privacy.controller_text', larga: true },
    {
        titulo: 'privacy.data_title', texto: 'privacy.data_text', larga: true,
        itens: ['privacy.accounts', 'privacy.records', 'privacy.audit', 'privacy.recovery', 'privacy.push_data', 'privacy.technical'],
    },
    { titulo: 'privacy.guest_title', texto: 'privacy.guest_text' },
    { titulo: 'privacy.purposes_title', itens: ['privacy.purpose_service', 'privacy.purpose_security', 'privacy.purpose_analytics', 'privacy.purpose_push'] },
    {
        titulo: 'privacy.providers_title', texto: 'privacy.providers_text', larga: true,
        itens: ['privacy.cloudflare', 'privacy.oracle', 'privacy.neon', 'privacy.r2', 'privacy.brevo', 'privacy.zoho', 'privacy.github', 'privacy.push', 'privacy.google'],
    },
    {
        titulo: 'privacy.retention_title', larga: true,
        itens: ['privacy.ret_records', 'privacy.ret_session', 'privacy.ret_recovery', 'privacy.ret_logs', 'privacy.ret_backups', 'privacy.ret_push', 'privacy.ret_analytics'],
    },
    { titulo: 'privacy.cookies_title', itens: ['privacy.ck_session', 'privacy.ck_local', 'privacy.ck_push', 'privacy.ck_ga'], depois: 'privacy.cookies_text', larga: true },
    { titulo: 'privacy.security_title', texto: 'privacy.security_text' },
    { titulo: 'privacy.rights_title', texto: 'privacy.rights_text' },
    { titulo: 'privacy.changes_title', texto: 'privacy.changes_text', larga: true },
];

function Pagina({ tela, secoes, acoes }: { tela: TelaLegal; secoes: Secao[]; acoes: ReactNode }) {
    return (
        <Modal id={`modal-${tela}`} className="terms-screen" caixaClass="terms-screen__card" tituloId={`${tela}-title`}
            aberto={getTelaEntrada().legal === tela} fechaSozinho={false} aoFechar={fecharTelaLegal}>
            <header className="terms-screen__header">
                <div>
                    <p className="terms-screen__overline">{t(`${tela}.overline`)}</p>
                    <h1 id={`${tela}-title`}>{t(`${tela}.title`)}</h1>
                    <p className="terms-screen__intro">{t(`${tela}.intro`)}</p>
                </div>
                <button className="terms-screen__close" type="button" aria-label={t(`${tela}.close`)} title={t(`${tela}.close`)} onClick={fecharTelaLegal}>
                    <Icone nome="close" />
                </button>
            </header>
            <div className="min-h-0 pt-6 px-8 pb-7 overflow-y-auto max-720:p-5">
                <p className="terms-screen__updated">{t(`${tela}.updated`)}</p>
                <div className="terms-screen__sections">
                    {secoes.map(({ titulo, texto, itens, depois, larga }) => (
                        <section key={titulo} className={cx('terms-screen__section', larga && 'terms-screen__section--wide')}>
                            <h2>{t(titulo)}</h2>
                            {texto && <p>{t(texto)}</p>}
                            {itens && <ul className="terms-screen__list">{itens.map((item) => <li key={item}>{t(item)}</li>)}</ul>}
                            {depois && <p>{t(depois)}</p>}
                        </section>
                    ))}
                </div>
            </div>
            <footer className="terms-screen__footer">
                <span className="terms-screen__footer-note">
                    <Icone nome="info" />
                    <span>
                        <span>{t(`${tela}.footer_note`)}</span>
                        {' '}
                        <a className="terms-contact-link" href={`mailto:${EMAIL_CONTATO}`}>{EMAIL_CONTATO}</a>
                    </span>
                </span>
                {acoes}
            </footer>
        </Modal>
    );
}

export function TelasLegais() {
    useIdioma();
    useAssinatura(subscribeTelaEntrada);
    return (
        <>
            <Pagina tela="terms" secoes={TERMOS}
                acoes={<button className="terms-screen__back" type="button" data-terms-close="" onClick={fecharTelaLegal}>{t('terms.back_to_login')}</button>} />
            <Pagina tela="privacy" secoes={PRIVACIDADE} acoes={(
                <span className="terms-screen__footer-actions">
                    <button className="terms-screen__back terms-screen__back--secondary" type="button" onClick={openConsentPreferences}>{t('privacy.cookie_preferences')}</button>
                    {' '}
                    <button className="terms-screen__back" type="button" data-privacy-close="" onClick={fecharTelaLegal}>{t('privacy.back_to_login')}</button>
                </span>
            )} />
        </>
    );
}
