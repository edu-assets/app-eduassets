import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { supportsPasswordRecovery } from '../../core/api/apiClient.js';
import { redefinirSenhaComToken, solicitarRecuperacaoSenha } from '../../core/api/auth.js';
import { URL_SITE } from '../../core/layout/siteLink.js';
import { getTelaEntrada, subscribeTelaEntrada, trocarVistaLogin } from '../../core/layout/telaEntrada.js';
import { entrar, entrarComoConvidado, isAutenticado } from '../../core/state/authStore.js';
import { definirIdioma, getIdioma, t, traduzirErro, traduzirTexto } from '../../core/state/i18nStore.js';
import { definirTema, getTemaResolvido, subscribe as subscribeTema } from '../../core/state/themeStore.js';
import { showToast } from '../../core/ui/index.js';
import { sinalizarErroCampo } from '../../shared/forms/fieldErrors.js';
import { Botao } from '../../shared/react/Botao.js';
import { CampoSenha } from '../../shared/react/CampoSenha.js';
import { useAssinatura, useIdioma } from '../../shared/react/hooks.js';
import { Icone } from '../../shared/react/Icone.js';
import { Modal } from '../../shared/react/Modal.js';
import { validarNovaSenha } from '../cadastros/service.js';
import { BandeiraBrasil, BandeiraEstadosUnidos } from './Bandeiras.js';
import { entrarNoApp } from './entrada.js';
import { LinkLegal } from './TelasLegais.js';
import { esquecerTokenRecuperacao, getTokenRecuperacao } from './recuperacao.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMAIL_CONTATO = 'dasilva-thiago@eduassets.tech';

/** Sign-in card, also used to ask for a recovery e-mail and to set the new password from its link. */
export function TelaLogin() {
    const idioma = useIdioma();
    useAssinatura(subscribeTelaEntrada);
    const { login: aberto, vista } = getTelaEntrada();
    const [login, setLogin] = useState('');
    return (
        <Modal id="modal-login" className="login-gate" caixaClass="login-gate-card" tituloId="login-title" descricaoId="login-instruction"
            aberto={aberto} fechaSozinho={false} aoFechar={() => undefined}>
            <section className="login-gate-aside" aria-label={t('auth.marca_eduassets')}>
                <div className="relative z-raised flex items-center justify-between gap-3 self-stretch">
                    <a className="login-gate-brand" href="index.html" aria-label={t('auth.marca_eduassets')}>
                        <img className="logo-tema-claro" src="/assets/logos/eduAssets_logo-light.svg" alt={t('auth.marca_eduassets')} width="1806" height="256" />
                        {' '}
                        <img className="logo-tema-escuro" src="/assets/logos/eduAssets_logo-dark.svg" alt="" aria-hidden="true" width="1806" height="256" />
                    </a>
                    {' '}
                    <a className="login-gate-site" href={URL_SITE[idioma]} title={t('auth.voltar_site')}>
                        <Icone nome="arrow_back" /> <span>{t('auth.voltar_site_rotulo')}</span>
                    </a>
                </div>
                <div className="login-gate-intro"><h2>{t('auth.gestao_materiais')}</h2><p>{t('auth.gestao_descricao')}</p></div>
                <p className="login-gate-architecture">{t('auth.arquitetura_resumo')}</p>
            </section>
            <section className="login-gate-main">
                <Preferencias />
                <header className="login-gate-heading">
                    <h1 id="login-title">{t('auth.entrar_eduassets')}</h1>
                    <p id="login-instruction">{t('auth.instrucao_login')}</p>
                </header>
                {/* The three forms stay in the page (hidden): password managers find them and what was typed is kept. */}
                <FormLogin oculto={vista !== 'login'} login={login} setLogin={setLogin} />
                <FormRecuperar oculto={vista !== 'recuperar'} sugestao={login} />
                <FormRedefinir oculto={vista !== 'redefinir'} />
            </section>
        </Modal>
    );
}

function Preferencias() {
    useAssinatura(subscribeTema);
    const escuro = getTemaResolvido() === 'dark';
    const rotuloTema = t(escuro ? 'auth.tema_ativar_claro' : 'auth.tema_ativar_escuro');
    const idioma = (valor: 'pt' | 'en', lang: string, nome: string, bandeira: ReactNode, codigo: string) => {
        const ativo = getIdioma() === valor;
        return (
            <button type="button" data-entry-language={valor} lang={lang} aria-label={t(nome)} title={t(nome)} className={ativo ? 'active' : ''}
                aria-pressed={ativo} aria-current={ativo ? 'true' : undefined} onClick={() => definirIdioma(valor)}>
                {bandeira} <span className="lang-code" aria-hidden="true" translate="no">{codigo}</span>
            </button>
        );
    };
    return (
        <div className="login-gate-preferences">
            <div className="lang-switch" role="group" aria-label={t('auth.idioma')}>
                {idioma('pt', 'pt-BR', 'auth.idioma_pt_nome', <BandeiraBrasil />, 'PT')} {idioma('en', 'en', 'auth.idioma_en_nome', <BandeiraEstadosUnidos />, 'EN')}
            </div>
            <button type="button" className="icon-btn theme-toggle" data-entry-theme-toggle="" aria-label={rotuloTema} title={rotuloTema}
                aria-pressed={escuro} onClick={() => definirTema(escuro ? 'light' : 'dark')}>
                <span className="theme-toggle__moon"><Icone nome="dark_mode" /></span> <span className="theme-toggle__sun"><Icone nome="light_mode" /></span>
            </button>
        </div>
    );
}

/** Focuses the form's first field each time the card asks for it (opened, reopened or switched to this form). */
function useFocoDaVista(visivel: boolean) {
    const campo = useRef<HTMLInputElement>(null);
    const { login: aberto, pedido } = getTelaEntrada();
    useEffect(() => { if (aberto && visivel) campo.current?.focus(); }, [aberto, visivel, pedido]);
    return campo;
}

function FormLogin({ oculto, login, setLogin }: { oculto: boolean; login: string; setLogin: (valor: string) => void }) {
    const [senha, setSenha] = useState('');
    const [erro, setErro] = useState('');
    const [entrando, setEntrando] = useState(false);
    const [recupera, setRecupera] = useState(false);
    const email = useFocoDaVista(!oculto);
    const { login: aberto, pedido } = getTelaEntrada();
    useEffect(() => { void supportsPasswordRecovery().then(setRecupera); }, []);
    useEffect(() => setErro(''), [pedido]);

    const enviar = async (e: FormEvent): Promise<void> => {
        e.preventDefault();
        if (entrando) return;
        if (!login.trim() || !senha) {
            setErro(t('auth.informe_login_senha'));
            return;
        }
        setEntrando(true);
        try {
            await entrar(login.trim(), senha);
            entrarNoApp();
            setLogin('');
            setSenha('');
            showToast(t('feedback.login_realizado'), 'success');
        } catch (falha) {
            setErro(traduzirErro(falha, 'feedback.erro_entrar'));
        } finally {
            setEntrando(false);
        }
    };

    return (
        <form id="login-form" className="login-gate-form" hidden={oculto} onSubmit={(e) => { void enviar(e); }}>
            <div className="form-group">
                <label htmlFor="login-email">{t('cadastros.campo_email_login')}</label>
                <input type="text" id="login-email" name="username" autoComplete="username" required ref={email}
                    value={login} onChange={(e) => { setLogin(e.target.value); setErro(''); }} />
            </div>
            <div className="form-group">
                <label htmlFor="login-senha">{t('cadastros.campo_senha')}</label>
                <CampoSenha id="login-senha" name="password" autoComplete="current-password" required ocultarQuando={aberto}
                    value={senha} onChange={(e) => { setSenha(e.target.value); setErro(''); }} />
            </div>
            <button type="button" className="login-gate-link self-end -mt-1.5" id="login-esqueci-senha" hidden={!recupera} onClick={() => trocarVistaLogin('recuperar')}>
                {t('auth.esqueci_senha')}
            </button>
            <p className="login-erro" id="login-erro" role="alert" aria-live="polite">{traduzirTexto(erro)}</p>
            <Botao className="btn btn-primary btn-block login-gate-submit" id="login-btn-entrar" type="submit" carregando={entrando}>
                <span>{t('shell.entrar')}</span> <Icone nome="arrow_forward" />
            </Botao>
            <div className="login-gate-divider" aria-hidden="true"><span>{t('auth.ou')}</span></div>
            <button className="btn btn-neutral btn-block login-gate-guest" id="login-continuar-convidado" type="button" disabled={entrando}
                onClick={() => { entrarComoConvidado(); setErro(''); entrarNoApp(); }}>
                <Icone nome="visibility" /> <span>{t('auth.continuar_convidado')}</span>
            </button>
            <p className="-mt-2 mx-0 mb-0 text-muted text-xs leading-body text-center baixa-721:-mt-1.25" id="login-guest-note">{t('auth.convidado_somente_leitura')}</p>
            <p className="login-gate-footnote">
                <Icone nome="gavel" />
                <span>
                    <span>{t('auth.ao_continuar')}</span>
                    {' '}
                    <LinkLegal tela="terms">{t('auth.termos_de_uso')}</LinkLegal>
                    {' '}
                    <span>{t('auth.e_ciencia_da')}</span>
                    {' '}
                    <LinkLegal tela="privacy">{t('auth.politica_de_privacidade')}</LinkLegal>.
                </span>
            </p>
            <p className="login-gate-footnote login-gate-contact">
                <Icone nome="support_agent" />
                <span><span>{t('contact.support_label')}</span> <a href={`mailto:${EMAIL_CONTATO}`}>{EMAIL_CONTATO}</a></span>
            </p>
        </form>
    );
}

function VoltarAoLogin() {
    return <button type="button" className="login-gate-link" data-voltar-login="" onClick={() => trocarVistaLogin('login')}>{t('auth.voltar_login')}</button>;
}

function FormRecuperar({ oculto, sugestao }: { oculto: boolean; sugestao: string }) {
    const [email, setEmail] = useState('');
    const [erro, setErro] = useState('');
    const [enviado, setEnviado] = useState(false);
    const [enviando, setEnviando] = useState(false);
    const campo = useFocoDaVista(!oculto);
    // Opening the form starts it over, with the login already typed when it is an e-mail.
    useEffect(() => {
        if (oculto) return;
        if (EMAIL_PATTERN.test(sugestao.trim())) setEmail(sugestao.trim());
        setErro('');
        setEnviado(false);
    }, [oculto]);

    const enviar = async (e: FormEvent): Promise<void> => {
        e.preventDefault();
        if (enviando) return;
        if (!EMAIL_PATTERN.test(email.trim())) {
            // Erro do campo: aviso inline tematizado (some ao editar)
            if (campo.current) sinalizarErroCampo(campo.current, t('auth.informe_email_valido'));
            return;
        }
        setErro('');
        setEnviado(false);
        setEnviando(true);
        try {
            await solicitarRecuperacaoSenha(email.trim(), getIdioma());
            setEnviado(true);
        } catch (falha) {
            setErro(traduzirErro(falha, 'feedback.erro_recuperar_senha'));
        } finally {
            setEnviando(false);
        }
    };

    return (
        <form id="recuperar-senha-form" className="login-gate-form login-gate-recovery" noValidate hidden={oculto} onSubmit={(e) => { void enviar(e); }}>
            <div className="login-gate-recovery-heading">
                <h2>{t('auth.recuperar_titulo')}</h2>
                <p>{t('auth.recuperar_instrucao')}</p>
            </div>
            <div className="form-group">
                <label htmlFor="recuperar-email">{t('auth.campo_email')}</label>
                <input type="email" id="recuperar-email" name="email" autoComplete="email" maxLength={200} required ref={campo}
                    value={email} onChange={(e) => { setEmail(e.target.value); setErro(''); }} />
            </div>
            <p className="login-erro" id="recuperar-erro" role="alert" aria-live="polite">{traduzirTexto(erro)}</p>
            <p className="login-gate-notice" id="recuperar-enviado" role="status" hidden={!enviado}>{t('auth.recuperar_enviado')}</p>
            <Botao className="btn btn-primary btn-block login-gate-submit" id="recuperar-enviar" type="submit" carregando={enviando}>
                <span>{t('auth.enviar_link')}</span> <Icone nome="mail" />
            </Botao>
            <VoltarAoLogin />
        </form>
    );
}

function FormRedefinir({ oculto }: { oculto: boolean }) {
    const [nova, setNova] = useState('');
    const [confirmacao, setConfirmacao] = useState('');
    const [erro, setErro] = useState('');
    const [salvando, setSalvando] = useState(false);
    const campoNova = useFocoDaVista(!oculto);
    const campoConfirmar = useRef<HTMLInputElement>(null);

    const enviar = async (e: FormEvent): Promise<void> => {
        e.preventDefault();
        if (salvando) return;
        const token = getTokenRecuperacao();
        if (!token) {
            setErro(t('backend.auth.link_recuperacao_invalido'));
            return;
        }
        const problema = validarNovaSenha(nova, confirmacao);
        if (problema) {
            // Erro específico de campo: aviso inline abaixo do campo afetado
            const naConfirmacao = nova && (!confirmacao || problema === 'validation.seguranca.confirmacao_incorreta');
            const alvo = (naConfirmacao ? campoConfirmar : campoNova).current;
            if (alvo) sinalizarErroCampo(alvo, t(problema));
            return;
        }
        setSalvando(true);
        try {
            await redefinirSenhaComToken(token, nova, getIdioma());
            esquecerTokenRecuperacao();
            setNova('');
            setConfirmacao('');
            if (isAutenticado()) {
                // The reset revoked every session, including this browser's; start clean.
                window.location.reload();
                return;
            }
            trocarVistaLogin('login');
            showToast(t('feedback.senha_recuperada'), 'success');
        } catch (falha) {
            setErro(traduzirErro(falha, 'feedback.erro_redefinir_senha'));
        } finally {
            setSalvando(false);
        }
    };

    return (
        <form id="redefinir-senha-form" className="login-gate-form login-gate-recovery" noValidate hidden={oculto} onSubmit={(e) => { void enviar(e); }}>
            <div className="login-gate-recovery-heading">
                <h2>{t('auth.redefinir_titulo')}</h2>
                <p>{t('auth.redefinir_instrucao')}</p>
            </div>
            <div className="form-group">
                <label htmlFor="redefinir-nova">{t('auth.campo_nova_senha')}</label>
                <CampoSenha regras id="redefinir-nova" name="new-password" autoComplete="new-password" maxLength={200} required ref={campoNova}
                    value={nova} onChange={(e) => { setNova(e.target.value); setErro(''); }} />
            </div>
            <div className="form-group">
                <label htmlFor="redefinir-confirmar">{t('auth.campo_confirmar_senha')}</label>
                <CampoSenha id="redefinir-confirmar" name="confirm-password" autoComplete="new-password" maxLength={200} required ref={campoConfirmar}
                    value={confirmacao} onChange={(e) => { setConfirmacao(e.target.value); setErro(''); }} />
            </div>
            <p className="login-gate-hint">{t('cadastros.reset_senha_regras')}</p>
            <p className="login-erro" id="redefinir-erro" role="alert" aria-live="polite">{traduzirTexto(erro)}</p>
            <Botao className="btn btn-primary btn-block login-gate-submit" id="redefinir-salvar" type="submit" carregando={salvando}>
                <span>{t('auth.salvar_nova_senha')}</span> <Icone nome="lock_reset" />
            </Botao>
            <VoltarAoLogin />
        </form>
    );
}
