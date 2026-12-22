// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CONSENT_STORAGE_KEY, GA_MEASUREMENT_ID, initAnalyticsConsent, openConsentPreferences } from '../core/analytics/analyticsConsent.js';
import { AvisoCookies } from '../core/analytics/AvisoCookies.js';

const gaScripts = () => document.head.querySelectorAll('script[src*="googletagmanager.com/gtag/js"]');

describe('analytics consent banner', () => {
    beforeEach(() => {
        localStorage.clear();
        document.head.innerHTML = '';
    });
    afterEach(cleanup);

    it('loads nothing before a choice, loads GA once after accepting and stops it after refusing', () => {
        window.location.hash = '#redefinir-senha=AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_AbCd';
        render(<AvisoCookies />);
        act(initAnalyticsConsent);
        const banner = document.getElementById('cookie-consent')!;
        expect(banner.hidden).toBe(false);
        expect(gaScripts()).toHaveLength(0);

        fireEvent.click(document.querySelector('[data-consent-choice="granted"]')!);
        expect(banner.hidden).toBe(true);
        expect(gaScripts()).toHaveLength(1);
        expect(JSON.parse(localStorage.getItem(CONSENT_STORAGE_KEY)!).choice).toBe('granted');
        const config = (window as unknown as { dataLayer: IArguments[] }).dataLayer.find((args) => args[0] === 'config');
        expect(config?.[1]).toBe(GA_MEASUREMENT_ID);
        expect(JSON.stringify(config?.[2])).not.toContain('redefinir-senha');

        act(openConsentPreferences);
        expect(document.activeElement).toBe(document.querySelector('[data-consent-choice="granted"]'));
        expect(banner.hidden).toBe(false);
        document.cookie = '_ga=GA1.1.123; path=/';
        fireEvent.click(document.querySelector('[data-consent-choice="denied"]')!);
        expect(document.cookie).not.toContain('_ga=');
        expect((window as unknown as Record<string, unknown>)[`ga-disable-${GA_MEASUREMENT_ID}`]).toBe(true);
        expect(JSON.parse(localStorage.getItem(CONSENT_STORAGE_KEY)!).choice).toBe('denied');
        expect(banner.hidden).toBe(true);
    });
});
