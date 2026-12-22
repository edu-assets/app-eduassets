import { useEffect, useRef, useState } from 'react';
import { pushDisponivelNoServidor, type PushPreferencias } from '../../core/api/notificacoes.js';
import { isProfessor, recebeNotificacoes } from '../../core/auth/permissions.js';
import { definirSomAtivo, desbloquearAudio, isSomAtivo, tocarAlerta } from '../../core/notifications/alertSound.js';
import {
    EVENTO_ESTADO_PUSH,
    orientacaoDePermissao,
    registrarDesativacao,
    solicitarAtivacao
} from '../../core/notifications/pushActivation.js';
import {
    ERRO_PERMISSAO_SEM_RESPOSTA,
    atualizarPreferencias,
    desativar,
    enviarTeste,
    obterEstadoPush,
    type EstadoPush
} from '../../core/notifications/pushNotifications.js';
import { subscribe as subscribeAuth } from '../../core/state/authStore.js';
import { subscribe as subscribeI18n, t, traduzirErro, traduzirTexto } from '../../core/state/i18nStore.js';
import { showToast } from '../../core/ui/index.js';
import { Botao } from '../../shared/react/Botao.js';
import { cx } from '../../shared/react/classes.js';
import { useAoAbrirPainel, useEvento, useSessao, useUltimo } from '../../shared/react/hooks.js';
import { Icone } from '../../shared/react/Icone.js';
import { Switch } from './Switch.js';

const PRAZO: [keyof PushPreferencias, icone: string] = ['prazo', 'schedule'];
const SWITCHES_PUSH: Array<[keyof PushPreferencias, icone: string]> = [
    ['emprestimo', 'open_in_new'], ['devolucao', 'assignment_return'], ['ocorrencia', 'report_problem'], PRAZO
];

/** What the last check of this device found; `ocupado` is whether an action was running at that moment. */
interface Vista { estado: EstadoPush; servidor: boolean; ocupado: boolean }

function chavesDoStatus({ estado, servidor }: Vista): [status: string, ajuda: string | null] {
    if (estado.suporte === 'ios_instalar') return ['notif.status_ios', 'notif.ajuda_ios'];
    if (estado.suporte === 'nao_suportado') return ['notif.status_nao_suportado', 'notif.ajuda_nao_suportado'];
    if (estado.suporte === 'bloqueado') return ['notif.status_bloqueado', 'notif.ajuda_bloqueado'];
    if (estado.inscrito) return ['notif.status_ativo', null];
    if (!servidor) return ['notif.status_servidor', null];
    // After an Activate click the browser showed no prompt: keep the guidance visible next to the status.
    return ['notif.status_inativo', orientacaoDePermissao() === ERRO_PERMISSAO_SEM_RESPOSTA ? ERRO_PERMISSAO_SEM_RESPOSTA : null];
}

/** "Notificações" card (administrators; teachers get only the reminders of their own loans). These controls apply immediately, there is no save button. */
export function CardNotificacoes() {
    useSessao();
    const professor = isProfessor();
    const chaveDe = (chave: string): string => `notif.${chave}${professor ? '_professor' : ''}`;
    const [vista, setVista] = useState<Vista | null>(null);
    const [somEscolhido, setSom] = useState(isSomAtivo);
    const [carregando, setCarregando] = useState<'ativar' | 'teste' | null>(null);
    // 1.10: the loading wrapper swallows the icon of the activate button after its first action.
    const [semIcone, setSemIcone] = useState(false);
    const ocupado = useRef(false);
    const renderizacao = useRef(0);

    async function renderizar(): Promise<void> {
        if (!recebeNotificacoes()) return;
        const atual = ++renderizacao.current;
        const [servidor, estado] = await Promise.all([pushDisponivelNoServidor().catch(() => false), obterEstadoPush()]);
        if (atual !== renderizacao.current) return;
        setVista({ estado, servidor, ocupado: ocupado.current });
        setSom(isSomAtivo());
    }

    // Refresh whenever the card can have gone stale: session, language, opening the panel, returning to the tab
    // (the user may have changed the browser permission in between).
    const atualizar = useUltimo(() => { void renderizar(); });
    useEffect(() => {
        const aoMudar = () => atualizar.current();
        const cancelar = [subscribeAuth(aoMudar), subscribeI18n(aoMudar)];
        aoMudar();
        return () => cancelar.forEach((c) => c());
    }, []);
    useAoAbrirPainel('panel-config', () => atualizar.current());
    // Activation, deactivation or automatic activation (also triggered from the banner) changes this card.
    useEvento(window, EVENTO_ESTADO_PUSH, () => atualizar.current());
    useEvento(window, 'focus', () => atualizar.current());
    useEvento(document, 'visibilitychange', () => {
        if (document.visibilityState === 'visible') atualizar.current();
    });

    async function executar(botao: 'ativar' | 'teste' | null, tarefa: () => Promise<void>): Promise<void> {
        if (ocupado.current) return;
        ocupado.current = true;
        setCarregando(botao);
        try {
            await tarefa();
        } catch (erro) {
            showToast(traduzirErro(erro, 'notif.erro_generico'), 'error');
        } finally {
            ocupado.current = false;
            setCarregando(null);
            if (botao === 'ativar') setSemIcone(true);
            await renderizar();
        }
    }

    const estado = vista?.estado;
    const ativo = estado?.suporte === 'suportado' && estado.inscrito;
    const podeAtivar = estado?.suporte === 'suportado' && !estado.inscrito && vista!.servidor;
    const [chaveStatus, chaveAjuda] = vista ? chavesDoStatus(vista) : [null, null];
    const rotuloAtivar = t(ativo ? 'notif.btn_desativar' : 'notif.btn_ativar');

    function alternarAtivacao(): void {
        if (!recebeNotificacoes()) return;
        const desativando = estado?.inscrito === true;
        // solicitarAtivacao() asks for the permission synchronously inside this click handler (user gesture)
        // and shows its own feedback (a long guidance toast when the browser shows no prompt).
        void executar('ativar', async () => {
            if (desativando) {
                const servidorAtualizado = await desativar();
                registrarDesativacao();
                showToast(t(servidorAtualizado ? 'notif.desativadas_ok' : 'notif.desativadas_parcial'), servidorAtualizado ? 'success' : 'warning');
            } else {
                await solicitarAtivacao();
            }
        });
    }

    function alternarPreferencia(chave: keyof PushPreferencias): void {
        if (!recebeNotificacoes() || ocupado.current || !estado) return;
        const proximas = { ...estado.preferencias, [chave]: !estado.preferencias[chave] };
        void executar(null, async () => { await atualizarPreferencias(proximas); });
    }

    function alternarSom(): void {
        const ligado = !isSomAtivo();
        definirSomAtivo(ligado);
        setSom(ligado);
        if (ligado) {
            // This click is a user gesture: unlock audio and play a short preview.
            desbloquearAudio();
            tocarAlerta();
        }
    }

    function testar(): void {
        if (!recebeNotificacoes()) return;
        void executar('teste', async () => {
            await enviarTeste();
            showToast(t('notif.teste_enviado'), 'success');
        });
    }

    return (
        <div className="config-card" id="config-notif-card" data-requires-auth="" hidden={!recebeNotificacoes()}>
            <div className="flex items-start gap-3.5 pb-5 mb-5 border-b border-b-line baixa-1024:pb-3 baixa-1024:mb-3 max-640:pb-3.5 max-640:mb-3.5">
                <span className="config-icon text-brand-ink"><Icone nome="notifications" /></span>
                <div>
                    <h3 className="config-card-title">{t('shell.notificacoes')}</h3>
                    <p className="config-card-desc">{t('shell.configure_como_voce_deseja_receber_alert')}</p>
                </div>
            </div>
            <div className="config-item config-item--control">
                <div className="config-item-info">
                    <span className="config-item-icon config-item-icon-neutral"><Icone nome="devices" /></span>
                    <div className="config-item-text">
                        <span className="config-item-title">{t('notif.status_titulo')}</span>
                        {' '}
                        <span className="config-item-desc" id="config-notif-status" role="status" aria-live="polite">
                            {chaveStatus ? t(chaveStatus) : traduzirTexto('Verificando...')}
                        </span>
                    </div>
                </div>
                {/* Only offered when it can do something: enable on supported devices, disable when active. */}
                <Botao className={cx('btn', ativo ? 'btn-neutral' : 'btn-primary', 'btn-sm')} id="config-notif-ativar"
                    hidden={!(ativo || podeAtivar)} carregando={carregando === 'ativar'} onClick={alternarAtivacao}>
                    {semIcone
                        ? <span className="btn-label">{rotuloAtivar}</span>
                        : <><Icone nome="notifications_active" />{' '}<span className="btn-label">{rotuloAtivar}</span></>}
                </Botao>
            </div>
            <p className="mt-0 mx-0 mb-4.5 py-3 px-3.5 bg-soft border border-soft-line rounded-md text-ink text-sm leading-body" id="config-notif-ajuda" role="status" aria-live="polite" hidden={!chaveAjuda}>
                {chaveAjuda && t(chaveAjuda)}
            </p>
            {/* A switch only reads "on" while push is active here. A blocked browser is explained once, in the
                status line above (F23), so the switches are just disabled. */}
            {(professor ? [PRAZO] : SWITCHES_PUSH).map(([chave, icone]) => (
                <div key={chave} className="config-item">
                    <div className="config-item-info">
                        <span className="config-item-icon config-item-icon-neutral"><Icone nome={icone} /></span>
                        <div className="config-item-text">
                            <span className="config-item-title">{t(chaveDe(`${chave}_titulo`))}</span>
                            {' '}
                            <span className="config-item-desc">{t(chaveDe(`${chave}_desc`))}</span>
                        </div>
                    </div>
                    <Switch ativo={!vista || (ativo && vista.estado.preferencias[chave])} id={`config-notif-${chave}`}
                        data-notif-switch={chave} aria-label={t(chaveDe(`${chave}_titulo`))}
                        disabled={!ativo || vista!.ocupado} onClick={() => alternarPreferencia(chave)} />
                </div>
            ))}
            <div className="config-item">
                <div className="config-item-info">
                    <span className="config-item-icon config-item-icon-neutral"><Icone nome="volume_up" /></span>
                    <div className="config-item-text">
                        <span className="config-item-title">{t('notif.som_titulo')}</span>
                        {' '}
                        <span className="config-item-desc">{t('notif.som_desc')}</span>
                    </div>
                </div>
                <Switch ativo={somEscolhido} id="config-notif-som" data-notif-switch="som" aria-label={t('notif.som_titulo')} onClick={alternarSom} />
            </div>
            <div className="config-item">
                <div className="config-item-info">
                    <span className="config-item-icon config-item-icon-neutral"><Icone nome="send" /></span>
                    <div className="config-item-text">
                        <span className="config-item-title">{t('notif.teste_titulo')}</span>
                        {' '}
                        {/* F36: a disabled test button says why, in its description line. */}
                        <span className="config-item-desc" id="config-notif-teste-desc">
                            {t(!vista || ativo ? 'notif.teste_desc' : 'notif.teste_desc_inativo')}
                        </span>
                    </div>
                </div>
                <Botao className="btn btn-neutral btn-sm" id="config-notif-teste" carregando={carregando === 'teste'}
                    disabled={!(ativo && vista!.servidor) || vista!.ocupado} onClick={testar}>
                    <Icone nome="send" />
                    {' '}
                    <span className="btn-label">{t('notif.btn_teste')}</span>
                </Botao>
            </div>
        </div>
    );
}
