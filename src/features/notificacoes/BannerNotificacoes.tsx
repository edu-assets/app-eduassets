import { useEffect, useRef, useState } from 'react';
import { pushDisponivelNoServidor } from '../../core/api/notificacoes.js';
import { isProfessor, recebeNotificacoes } from '../../core/auth/permissions.js';
import { definirBannerVisivel, EVENTO_ESTADO_PUSH, solicitarAtivacao } from '../../core/notifications/pushActivation.js';
import { bannerDispensado, decidirBanner, dispensarBanner, type VarianteBanner } from '../../core/notifications/pushBanner.js';
import { obterEstadoPush } from '../../core/notifications/pushNotifications.js';
import { t } from '../../core/state/i18nStore.js';
import { Botao } from '../../shared/react/Botao.js';
import { useEvento, useIdioma, useSessao } from '../../shared/react/hooks.js';
import { Icone } from '../../shared/react/Icone.js';

const TEXTO_POR_VARIANTE: Record<Exclude<VarianteBanner, 'oculto'>, string> = {
    ativar: 'notif.banner_texto',
    bloqueado: 'notif.ajuda_bloqueado',
    ios: 'notif.banner_ios'
};

/**
 * Slim bar at the top of the main content offering to turn on push notifications on this device.
 * Shown only to administrators and teachers when the API has push, the browser can (or could) subscribe and
 * this browser has no subscription yet; "Agora não" hides it for 7 days on this device.
 * Re-evaluated on session change, tab focus and whenever the push state changes
 * (EVENTO_ESTADO_PUSH: activation/deactivation in the Settings card, auto-activation).
 */
export function BannerNotificacoes() {
    useIdioma();
    const { usuario } = useSessao();
    const [decidida, setDecidida] = useState<VarianteBanner>('oculto');
    const [ativando, setAtivando] = useState(false);
    const avaliacao = useRef(0);
    // Hidden at once for the others (logout, role change), before any answer from the server.
    const variante = recebeNotificacoes() ? decidida : 'oculto';

    const avaliar = async (): Promise<void> => {
        const atual = ++avaliacao.current;
        if (!recebeNotificacoes()) { setDecidida('oculto'); return; }
        const [servidorPush, estado] = await Promise.all([
            pushDisponivelNoServidor().catch(() => false),
            obterEstadoPush().catch(() => null)
        ]);
        if (atual !== avaliacao.current) return;
        setDecidida(recebeNotificacoes() && estado
            ? decidirBanner({ admin: true, servidorPush, suporte: estado.suporte, inscrito: estado.inscrito, dispensado: bannerDispensado() })
            : 'oculto');
    };
    const ocultar = (): void => {
        avaliacao.current += 1;
        setDecidida('oculto');
    };

    useEffect(() => { void avaliar(); }, [usuario]);
    useEvento(window, EVENTO_ESTADO_PUSH, () => { void avaliar(); });
    useEvento(window, 'focus', () => { void avaliar(); });
    useEvento(document, 'visibilitychange', () => { if (document.visibilityState === 'visible') void avaliar(); });
    // While visible (and not for iOS, where nothing can be activated), a manual permission grant is auto-completed.
    useEffect(() => definirBannerVisivel(variante === 'ativar' || variante === 'bloqueado'), [variante]);

    const ativar = (): void => {
        if (!recebeNotificacoes()) return;
        setAtivando(true);
        // solicitarAtivacao() asks for the permission synchronously inside this click (user gesture).
        void solicitarAtivacao().then((ativou) => { if (ativou) ocultar(); }).finally(() => {
            setAtivando(false);
            void avaliar();
        });
    };

    return (
        <div className="push-banner" id="push-banner" role="region" aria-label={t('notif.banner_aria')} hidden={variante === 'oculto'} data-variante={variante}>
            <Icone nome="notifications_active" className="push-banner__icon" />
            <p className="push-banner__text" id="push-banner-texto">{variante !== 'oculto' && t(`${TEXTO_POR_VARIANTE[variante]}${isProfessor() && variante !== 'bloqueado' ? '_professor' : ''}`)}</p>
            <div className="push-banner__actions">
                <Botao className="btn btn-primary btn-sm" id="push-banner-ativar" hidden={variante !== 'ativar'} carregando={ativando} onClick={ativar}>
                    <Icone nome="notifications_active" /> <span className="btn-label">{t('notif.banner_ativar')}</span>
                </Botao>
                <button type="button" className="btn btn-neutral btn-sm" id="push-banner-dispensar" onClick={() => { dispensarBanner(); ocultar(); }}>
                    {t('notif.banner_agora_nao')}
                </button>
            </div>
        </div>
    );
}
