import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { criarProfessores, type ResultadoProfessor } from '../../core/api/usuarios.js';
import { bloquearSeNaoAdmin } from '../../core/auth/guestGate.js';
import { t, traduzirErro } from '../../core/state/i18nStore.js';
import { Botao } from '../../shared/react/Botao.js';
import { cx } from '../../shared/react/classes.js';
import { Icone } from '../../shared/react/Icone.js';
import { lerListaProfessores } from './logic.js';

/** The button that was pressed is gone: the focus goes to the result (once, when it appears). */
const focarAoAparecer = (el: HTMLElement | null): void => { el?.focus(); };

/** Several teachers at once: each line becomes a responsible person with an invited account. */
export function ListaProfessores({ recarregar }: { recarregar(): Promise<void> }) {
    const [texto, setTexto] = useState('');
    const [erro, setErro] = useState('');
    const [enviando, setEnviando] = useState(false);
    const [resultado, setResultado] = useState<ResultadoProfessor[] | null>(null);
    const campo = useRef<HTMLTextAreaElement>(null);

    const enviar = async (): Promise<void> => {
        if (bloquearSeNaoAdmin() || enviando) return;
        const lista = lerListaProfessores(texto);
        if (!lista.ok) {
            setErro(t(lista.erro).replace('{linha}', String(lista.linha)));
            campo.current?.focus();
            return;
        }
        setErro('');
        setEnviando(true);
        try {
            setResultado(await criarProfessores(lista.pessoas));
            await recarregar();
        } catch (e) {
            setErro(traduzirErro(e, 'feedback.erro_salvar_registro'));
        } finally {
            setEnviando(false);
        }
    };

    if (resultado) {
        const recusados = resultado.filter((r) => r.erro);
        return (
            <>
                <div className="cadastro-detalhe-body" id="cadastro-detalhe-body">
                    <p className="mb-3 font-semibold" role="status" tabIndex={-1} ref={focarAoAparecer}>
                        {t('cadastros.lista_resultado').replace('{criados}', String(resultado.length - recusados.length)).replace('{total}', String(resultado.length))}
                    </p>
                    <div className="cadastro-modal-list" id="lista-professores-resultado">
                        {resultado.map((r, i) => {
                            const atencao = !r.erro && !r.conviteEnviado;
                            return (
                                <div key={i} className="cadastro-registro cadastro-modal-item">
                                    <span className={cx('cadastro-registro-midia icon-badge icon-badge--md', r.erro ? 'icon-badge--error' : atencao ? 'icon-badge--warning' : 'icon-badge--success')}>
                                        <Icone nome={r.erro ? 'error' : atencao ? 'warning' : 'check_circle'} />
                                    </span>
                                    <div className="flex flex-col gap-0.75 min-w-0">
                                        <span className="cadastro-registro-titulo">{r.nome}</span>
                                        <span className="cadastro-registro-sub">{r.login}</span>
                                        <span className={cx('cadastro-registro-sub', r.erro ? 'text-bad' : atencao && 'text-warn')}>
                                            {t(r.erro ?? (atencao ? 'cadastros.convite_nao_enviado_curto' : 'cadastros.convite_enviado_curto'))}
                                        </span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
                <div className="cadastro-detalhe-footer" id="cadastro-detalhe-footer" hidden={!recusados.length}>
                    {recusados.length > 0 && (
                        <button type="button" className="btn btn-neutral" id="lista-professores-corrigir" onClick={() => {
                            flushSync(() => {
                                setTexto(recusados.map((r) => `${r.nome}; ${r.login}`).join('\n'));
                                setResultado(null);
                            });
                            campo.current?.focus();
                        }}>{t('cadastros.lista_corrigir')}</button>
                    )}
                </div>
            </>
        );
    }

    return (
        <>
            <div className="cadastro-detalhe-body" id="cadastro-detalhe-body">
                <div className="modal-fields">
                    <div className="form-group">
                        <label htmlFor="lista-professores">{t('cadastros.lista_campo')}</label>
                        <textarea id="lista-professores" ref={campo} rows={8} value={texto} placeholder={t('cadastros.lista_exemplo')} spellCheck={false}
                            autoCapitalize="off" aria-invalid={!!erro || undefined} aria-describedby="lista-professores-dica lista-professores-erro"
                            onChange={(e) => { setTexto(e.target.value); setErro(''); }} />
                        <small className="form-hint" id="lista-professores-dica">{t('cadastros.lista_dica')}</small>
                        <span className="form-error" id="lista-professores-erro" role="alert" hidden={!erro}>{erro}</span>
                    </div>
                </div>
            </div>
            <div className="cadastro-detalhe-footer" id="cadastro-detalhe-footer">
                <Botao className="btn btn-success" id="lista-professores-enviar" carregando={enviando} onClick={() => { void enviar(); }}>
                    <Icone nome="send" />{` ${t('cadastros.lista_enviar')}`}
                </Botao>
            </div>
        </>
    );
}
