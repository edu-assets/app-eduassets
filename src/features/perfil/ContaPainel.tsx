import { useRef, useState, type FormEvent } from 'react';
import { getUsuario, subscribe as subscribeAuth, atualizarUsuarioLocal } from '../../core/state/authStore.js';
import { getLoansAtivos, subscribe as subscribeLoans } from '../../core/state/loanStore.js';
import { getOcorrencias, subscribe as subscribeOcorrencias } from '../../core/state/ocorrenciasStore.js';
import { formatarDataHoraCurta, t, traduzirErro, traduzirTexto } from '../../core/state/i18nStore.js';
import { fetchMe } from '../../core/api/auth.js';
import { isProfessor } from '../../core/auth/permissions.js';
import { bloquearSeConvidado } from '../../core/auth/guestGate.js';
import { showToast } from '../../core/ui/index.js';
import { limparErroCampo, sinalizarErroCampo } from '../../shared/forms/fieldErrors.js';
import { Botao } from '../../shared/react/Botao.js';
import { CampoSenha } from '../../shared/react/CampoSenha.js';
import { cx } from '../../shared/react/classes.js';
import { AvatarUsuario } from '../../shared/react/estados.js';
import { useAssinatura, useIdioma } from '../../shared/react/hooks.js';
import { Icone } from '../../shared/react/Icone.js';
import { sairDeTodosOsAparelhos, sairExplicitamente } from '../auth/sair.js';
import { calcularAtividade } from './atividade.js';
import { SENHA_ATUAL_INCORRETA, trocarSenha, validarTrocaSenha } from './senha.js';
import type { AuthUser, LoanUI } from '../../types/index.js';

const NIVEL = { ADMINISTRADOR: 'cadastros.administrador', EDITOR: 'cadastros.editor' } as const;
// What the access level allows, in one sentence: "Nível de acesso: Editor" alone meant nothing to a new teacher.
const PAPEL = { ADMINISTRADOR: 'conta.papel_admin', EDITOR: 'conta.papel_editor' } as const;

export function ContaPainel() {
    useIdioma();
    useAssinatura(subscribeAuth, subscribeLoans, subscribeOcorrencias);
    const usuario = getUsuario();
    const professor = isProfessor();
    const atividade = calcularAtividade(usuario, getLoansAtivos(), getOcorrencias());
    return (
        <>
            <h2 className="panel-title">
                <span className="icon-badge icon-badge--lg icon-badge--primary"><Icone nome="account_circle" /></span> {t('conta.titulo')}
            </h2>
            <p className="panel-subtitle">{t('conta.subtitulo')}</p>
            <div className="w-full max-w-160 mt-6 mx-0 mb-0 flex flex-col gap-4 max-640:mt-4">
                <div className="flex items-center gap-4 p-5 border border-soft-line rounded-lg bg-soft max-640:p-4 max-640:items-start">
                    <span className="flex-none w-14 h-14" aria-hidden="true">{usuario && <AvatarUsuario id={usuario.id} className="block w-14 h-14 rounded-full" />}</span>
                    <div className="flex flex-col gap-1 min-w-0">
                        <p className="m-0 text-lg font-bold text-ink wrap-anywhere">{usuario?.nome ?? '—'}</p>
                        <p className="flex flex-wrap items-baseline gap-x-2 m-0 text-sm max-640:flex-col max-640:gap-y-0.5">
                            <span className="font-semibold text-brand-ink">{usuario ? t(professor ? 'cadastros.professor' : NIVEL[usuario.nivelAcesso]) : '—'}</span>
                            <span className="conta-login">{usuario?.login ?? '—'}</span>
                        </p>
                        <p className="conta-papel">{usuario && t(professor ? 'conta.papel_professor' : PAPEL[usuario.nivelAcesso])}</p>
                    </div>
                    {/* Sair sits at the end of the identity card: the account's one exit, quiet until needed. */}
                    <button type="button" className="btn btn-neutral btn-sm ml-auto self-start" id="conta-sair" onClick={() => { void sairExplicitamente(); }}>
                        <Icone nome="logout" /> {t('auth.sair')}
                    </button>
                </div>
                <section className="config-card conta-atividade" aria-labelledby="conta-atividade-titulo">
                    <h3 className="config-card-title" id="conta-atividade-titulo">{t('conta.sua_atividade')}</h3>
                    <dl className="grid grid-cols-3 gap-3 m-0 max-640:gap-2">
                        <Numero rotulo="conta.emprestimos_abertos" valor={atividade?.emprestimosAbertos.length} />
                        <Numero rotulo="conta.ocorrencias_abertas" valor={atividade?.ocorrenciasAbertas} />
                        <Numero rotulo="conta.ocorrencias_resolvidas" valor={atividade?.ocorrenciasResolvidas} />
                    </dl>
                    <ul className="list-none m-0 p-0 flex flex-col">{atividade && <Recentes loans={atividade.emprestimosAbertos} />}</ul>
                    <a href="#app/devolucoes" className="conta-link nav-link" data-panel="panel-devolucao">
                        {t('conta.ver_devolucoes')} <Icone nome="arrow_forward" />
                    </a>
                </section>
                <Senha usuario={usuario} />
                <section className="config-card" aria-labelledby="conta-aparelhos-titulo">
                    <div className="conta-senha-topo">
                        <div>
                            <h3 className="config-card-title" id="conta-aparelhos-titulo">{t('conta.aparelhos')}</h3>
                            <p className="mt-1 mx-0 mb-0 text-sm text-muted">{t('conta.aparelhos_desc')}</p>
                        </div>
                        <button type="button" className="btn btn-neutral" id="conta-sair-todos" onClick={() => { void sairDeTodosOsAparelhos(); }}>
                            <Icone nome="logout" /> {t('conta.sair_todos')}
                        </button>
                    </div>
                </section>
            </div>
        </>
    );
}

function Numero({ rotulo, valor }: { rotulo: string; valor: number | undefined }) {
    return <div className="conta-numero"><dt>{t(rotulo)}</dt><dd>{valor ?? '—'}</dd></div>;
}

/** The three oldest open loans this person registered: who has them, what, since when; then how many more. */
export function Recentes({ loans, limite = 3 }: { loans: LoanUI[]; limite?: number }) {
    if (!loans.length) return <li className="conta-recentes-vazio py-2.5 px-0 border-t border-t-line text-sm text-muted">{t('conta.sem_emprestimos')}</li>;
    // F9: the count above includes every open loan; say how many are not listed here.
    const restantes = loans.length - limite;
    return (
        <>
            {loans.slice(0, limite).map((loan) => {
                const [primeiro, ...resto] = loan.itens;
                const mais = resto.length ? ` · ${t(resto.length === 1 ? 'conta.mais_um' : 'conta.mais').replace('{n}', String(resto.length))}` : '';
                return (
                    <li key={loan.id} className="conta-recente">
                        <span className="conta-recente-quem"><strong>{loan.responsavel}</strong> · {loan.aluno}</span>
                        <span className="conta-recente-itens">{primeiro && `${primeiro.quantidade}x ${primeiro.nome}${mais}`}</span>
                        <time className="conta-recente-data" dateTime={loan.data}>{formatarDataHoraCurta(loan.data)}</time>
                    </li>
                );
            })}
            {restantes > 0 && <li className="conta-recentes-vazio py-2.5 px-0 border-t border-t-line text-sm text-muted">{t(restantes === 1 ? 'conta.mais_emprestimo' : 'conta.mais_emprestimos').replace('{n}', String(restantes))}</li>}
        </>
    );
}

const VAZIO = { atual: '', nova: '', confirmar: '' };

function Senha({ usuario }: { usuario: AuthUser | null }) {
    const [aberto, setAberto] = useState(false);
    const [campos, setCampos] = useState(VAZIO);
    const [erro, setErro] = useState('');
    const [salvando, setSalvando] = useState(false);
    const [, atualizar] = useState(0);
    const alternar = useRef<HTMLButtonElement>(null);
    const atual = useRef<HTMLInputElement>(null);
    const nova = useRef<HTMLInputElement>(null);
    const confirmar = useRef<HTMLInputElement>(null);
    const pausa = useRef(0);

    const abrir = (valor: boolean): void => {
        setAberto(valor);
        setCampos(VAZIO);
        setErro('');
        window.clearTimeout(pausa.current);
        [atual, nova, confirmar].forEach((campo) => { if (campo.current) limparErroCampo(campo.current); });
        // After the form (or the button) is back on screen.
        window.setTimeout(() => (valor ? atual.current : alternar.current)?.focus());
    };

    // "Confirmar" checked while typing: an error as soon as the typed text stops matching the new password, after a
    // short pause (one announcement per pause, not per key), and at once on leaving the field. Matching clears it.
    const conferir = (senha: string, repetida: string, final: boolean): void => {
        window.clearTimeout(pausa.current);
        const campo = confirmar.current;
        if (!campo) return;
        const diverge = repetida !== '' && repetida !== senha && (final || !senha.startsWith(repetida));
        if (!diverge) {
            if (campo.getAttribute('aria-invalid') === 'true') limparErroCampo(campo);
            return;
        }
        const sinalizar = (): void => sinalizarErroCampo(campo, t('validation.seguranca.confirmacao_incorreta'), false);
        if (final) sinalizar();
        else pausa.current = window.setTimeout(sinalizar, 500);
    };

    const enviar = async (e: FormEvent): Promise<void> => {
        e.preventDefault();
        if (bloquearSeConvidado() || salvando) return;
        setErro('');
        const problema = validarTrocaSenha(campos.atual, campos.nova, campos.confirmar);
        if (problema) {
            // Aviso inline no campo relacionado à regra violada.
            const vazio = [atual, nova, confirmar].find((campo) => !campo.current?.value);
            const alvo = vazio ?? (problema === 'validation.seguranca.confirmacao_incorreta' ? confirmar : nova);
            if (alvo.current) sinalizarErroCampo(alvo.current, t(problema));
            return;
        }
        setSalvando(true);
        try {
            await trocarSenha(campos.atual, campos.nova, campos.confirmar);
            showToast('Senha alterada com sucesso', 'success');
            abrir(false);
            await atualizarContaAposTroca();
            // atualizarUsuarioLocal does not notify the store (no session-wide reload): refresh the date shown here.
            atualizar((n) => n + 1);
        } catch (falha) {
            // Wrong current password: said on that field, where the fix is.
            if (falha instanceof Error && falha.message === SENHA_ATUAL_INCORRETA && atual.current) sinalizarErroCampo(atual.current, t(falha.message));
            else setErro(traduzirErro(falha, 'feedback.erro_alterar_senha'));
        } finally {
            setSalvando(false);
        }
    };

    const alteradaEm = getUsuario()?.senhaAlteradaEm;
    const comum = { ocultarQuando: aberto, 'aria-describedby': 'seguranca-senha-erro' };
    return (
        <section className="config-card conta-senha" aria-labelledby="conta-senha-titulo">
            <div className="conta-senha-topo">
                <div>
                    <h3 className="config-card-title" id="conta-senha-titulo">{t('shell.senha')}</h3>
                    <p className="mt-1 mx-0 mb-0 text-sm text-muted">
                        <span>{t('shell.ultima_alteracao')}</span>{' '}
                        <span id="seguranca-senha-alterada-em" className={cx(!alteradaEm && 'is-vazio')}>{formatarDataHoraCurta(alteradaEm) || t('shell.sem_registro')}</span>
                    </p>
                </div>
                {/* Open, the form's own Cancelar closes it: the toggle steps aside instead of repeating it. */}
                <button type="button" className="btn btn-neutral" id="seguranca-toggle-senha" ref={alternar} aria-expanded={aberto} aria-controls="seguranca-form-senha"
                    data-requires-auth="" hidden={aberto} onClick={() => { if (!bloquearSeConvidado()) abrir(true); }}>
                    <Icone nome="lock_reset" /> {t('shell.alterar_senha')}
                </button>
            </div>
            <form className={cx('seguranca-form-senha', !aberto && 'is-hidden')} id="seguranca-form-senha" noValidate onSubmit={(e) => { void enviar(e); }}>
                {/* Campo oculto só para gerenciadores de senha atualizarem a conta certa. */}
                <input type="text" name="username" autoComplete="username" hidden readOnly tabIndex={-1} aria-hidden="true" value={usuario?.login ?? ''} />
                <div className="form-row">
                    <div className="form-group">
                        <label htmlFor="seguranca-senha-atual">{t('shell.senha_atual')}</label>
                        <CampoSenha {...comum} id="seguranca-senha-atual" name="senha-atual-eduassets" autoComplete="current-password" ref={atual}
                            value={campos.atual} onChange={(e) => setCampos({ ...campos, atual: e.target.value })} />
                        <span className="form-hint" hidden={usuario?.nivelAcesso !== 'EDITOR'}>{t('seguranca.esqueceu_editor')}</span>
                    </div>
                </div>
                <div className="form-row">
                    <div className="form-group">
                        <label htmlFor="seguranca-senha-nova">{t('auth.campo_nova_senha')}</label>
                        <CampoSenha {...comum} regras id="seguranca-senha-nova" name="senha-nova-eduassets" autoComplete="new-password" ref={nova}
                            placeholder={t('shell.minimo_de_8_caracteres')} value={campos.nova}
                            onChange={(e) => { setCampos({ ...campos, nova: e.target.value }); if (campos.confirmar) conferir(e.target.value, campos.confirmar, false); }} />
                    </div>
                    <div className="form-group">
                        <label htmlFor="seguranca-senha-confirmar">{t('auth.campo_confirmar_senha')}</label>
                        <CampoSenha {...comum} id="seguranca-senha-confirmar" name="senha-confirmar-eduassets" autoComplete="new-password" ref={confirmar}
                            placeholder={t('shell.digite_novamente_a_nova_senha')} value={campos.confirmar}
                            onChange={(e) => { setCampos({ ...campos, confirmar: e.target.value }); conferir(campos.nova, e.target.value, false); }}
                            onBlur={() => conferir(campos.nova, campos.confirmar, true)} />
                    </div>
                </div>
                <p className="login-erro" id="seguranca-senha-erro" role="alert" aria-live="polite">{traduzirTexto(erro)}</p>
                <div className="category-edit-actions">
                    <button type="button" className="btn btn-neutral" id="seguranca-senha-cancelar" onClick={() => abrir(false)}>{t('shell.cancelar')}</button>
                    <Botao type="submit" className="btn btn-primary" id="seguranca-senha-salvar" carregando={salvando}>
                        <Icone nome="save" /> {t('shell.atualizar_senha')}
                    </Botao>
                </div>
            </form>
        </section>
    );
}

/** Refreshes the cached profile after a password change (no global auth notification, so session data is not reloaded). */
export async function atualizarContaAposTroca(): Promise<void> {
    const atual = getUsuario();
    if (!atual) return;
    try {
        atualizarUsuarioLocal(await fetchMe());
    } catch {
        atualizarUsuarioLocal({ ...atual, senhaAlteradaEm: new Date().toISOString() });
    }
}
