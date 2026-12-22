import { isAcessoConvidadoAutorizado } from '../../core/state/authStore.js';
import { t } from '../../core/state/i18nStore.js';
import { Icone } from './Icone.js';

/** The guest, and a teacher looking at someone else's loan (`restrito`), never get the name in the page. */
export function PessoaProtegida({ valor, restrito = false }: { valor: string; restrito?: boolean }) {
    if (!restrito && !isAcessoConvidadoAutorizado()) return valor;
    return (
        <span className="dado-restrito" role="img" aria-label={t('auth.informacao_restrita')}>
            <Icone nome="lock" /><span>{t('auth.dado_restrito')}</span>
        </span>
    );
}

export function IniciaisProtegidas({ valor, restrito = false }: { valor: string; restrito?: boolean }) {
    return !restrito && !isAcessoConvidadoAutorizado() ? valor : <Icone nome="lock" />;
}
