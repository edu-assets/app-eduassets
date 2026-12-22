import { useEffect, useRef } from 'react';
import { LinkLegal } from '../../features/auth/TelasLegais.js';
import { useAssinatura, useIdioma } from '../../shared/react/hooks.js';
import { t } from '../state/i18nStore.js';
import { applyConsent, getConsentBanner, subscribeConsentBanner } from './analyticsConsent.js';

export function AvisoCookies() {
    useIdioma();
    useAssinatura(subscribeConsentBanner);
    const { open, requested } = getConsentBanner();
    const aceitar = useRef<HTMLButtonElement>(null);
    // Reopened from the privacy policy: straight to the choice. The first automatic banner never takes the focus.
    useEffect(() => { if (requested) aceitar.current?.focus(); }, [requested]);
    return (
        <div className="cookie-consent" id="cookie-consent" role="region" aria-labelledby="cookie-consent-title" hidden={!open}>
            <div className="cookie-consent__text">
                <p className="cookie-consent__title" id="cookie-consent-title">{t('consent.title')}</p>
                <p><span>{t('consent.text')}</span> <LinkLegal tela="privacy">{t('consent.policy_link')}</LinkLegal></p>
            </div>
            <div className="cookie-consent__actions">
                <button type="button" className="cookie-consent__btn" data-consent-choice="denied" onClick={() => applyConsent('denied')}>{t('consent.reject')}</button>
                {' '}
                <button type="button" className="cookie-consent__btn cookie-consent__btn--primary" data-consent-choice="granted" ref={aceitar} onClick={() => applyConsent('granted')}>
                    {t('consent.accept')}
                </button>
            </div>
        </div>
    );
}
