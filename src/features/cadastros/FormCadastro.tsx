import { useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { ApiError } from '../../core/api/apiClient.js';
import { bloquearSeNaoAdmin } from '../../core/auth/guestGate.js';
import { carregarEquipamentos } from '../../core/state/equipamentoStore.js';
import { t, traduzirErro } from '../../core/state/i18nStore.js';
import { carregarResponsaveis, getResponsaveis } from '../../core/state/responsavelStore.js';
import { showToast } from '../../core/ui/index.js';
import { Botao } from '../../shared/react/Botao.js';
import { CampoSenha } from '../../shared/react/CampoSenha.js';
import { Icone } from '../../shared/react/Icone.js';
import { Opcoes } from '../../shared/react/Opcoes.js';
import {
    erroProfessorVinculado, montarPayloadAjusteTotal, montarPayloadAtualizacaoResponsavel, montarPayloadAtualizacaoUsuario,
    nomeCategoriaAlterado, opcoesProfessorVinculado, validarCamposCadastro, validarEdicaoResponsavel, validarEdicaoUsuario,
    validarRenomearCategoria, validarSenhaNovoUsuario, type ErrosCampos,
} from './logic.js';
import { atualizarResponsavel, atualizarUsuario, editarEquipamento, renomearCategoria, type CampoCadastro, type CampoOpcao, type TipoCadastro } from './service.js';
import type { Categoria, Equipamento, Responsavel, Usuario } from '../../types/index.js';

export interface CampoComOpcoes {
    campo: CampoCadastro;
    opcoes: CampoOpcao[] | null;
}

/** What an edit form needs from the sheet. */
export interface ContextoEdicao {
    /** Back to the list, unless the user already left this form. */
    concluir(): void;
    /** Refreshes the list behind, without the "Carregando..." placeholder. */
    recarregar(): Promise<void>;
    /** Double-submit guard by operation key. */
    unico(chave: string, fn: () => Promise<void>): Promise<void>;
}

/**
 * Values and inline errors of a form, by field id. Editing a field takes its red mark away; as in 1.10, the message
 * goes with it only while the field is natively invalid (otherwise the global validation drops the mark first).
 */
function useCampos(iniciais: Record<string, string>) {
    const [valores, setValores] = useState(iniciais);
    const [erros, setErros] = useState<ErrosCampos>({});
    const [marcados, setMarcados] = useState<string[]>([]);
    const refs = useRef<Record<string, HTMLElement | null>>({});
    const definir = (id: string, erro: string | null): void => {
        setMarcados((m) => (erro ? [...m, id] : m.filter((x) => x !== id)));
        setErros(({ [id]: _anterior, ...resto }) => (erro ? { ...resto, [id]: erro } : resto));
    };
    return {
        valores,
        erros,
        props: (id: string) => ({
            id,
            value: valores[id] ?? '',
            'aria-invalid': marcados.includes(id) || undefined,
            ref: (el: HTMLElement | null) => { refs.current[id] = el; },
            onChange: (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
                const valor = e.target.value;
                setValores((v) => ({ ...v, [id]: valor }));
                if (e.target.getAttribute('aria-invalid') === 'true') definir(id, null);
                else setMarcados((m) => m.filter((x) => x !== id));
            },
        }),
        definir,
        focar: (id: string): void => refs.current[id]?.focus(),
        /** Shows the errors and focuses the first invalid field (in `ordem`). */
        aplicar(ordem: string[], novos: ErrosCampos): void {
            flushSync(() => { setErros(novos); setMarcados(Object.keys(novos)); });
            const primeiro = ordem.find((id) => novos[id]);
            if (primeiro) refs.current[primeiro]?.focus();
        },
    };
}

/** `erro` undefined: the field has no error slot. */
function Grupo({ id, rotulo, erro, dica, children }: { id: string; rotulo: string; erro?: string; dica?: ReactNode; children: ReactNode }) {
    return (
        <div className="form-group">
            <label htmlFor={id}>{t(rotulo)}</label>
            {children}
            {dica}
            {erro !== undefined && <span className="form-error" id={`${id}-erro`} role="alert" hidden={!erro}>{erro && t(erro)}</span>}
        </div>
    );
}

/* ===== Novo ... ===== */

interface PropsNovo {
    tipo: TipoCadastro;
    campos: CampoComOpcoes[];
    salvando: boolean;
    aoCancelar(): void;
    aoCriar(valores: Record<string, string>): Promise<void>;
}

export function FormNovo({ tipo, campos, salvando, aoCancelar, aoCriar }: PropsNovo) {
    const form = useCampos({});

    const salvar = async (): Promise<void> => {
        if (bloquearSeNaoAdmin()) return;
        const config = campos.map(({ campo }) => campo);
        const valores = Object.fromEntries(config.map(({ id }) => [id, (form.valores[id] ?? '').trim()]));
        const erros = validarCamposCadastro(config, valores);
        if (tipo === 'usuarios') {
            const senha = valores['cad-senha-usuario'];
            const erroSenha = senha ? validarSenhaNovoUsuario(senha) : null;
            if (erroSenha) erros['cad-senha-usuario'] = erroSenha;
            const erroProfessor = erroProfessorVinculado(valores['cad-nivel-acesso'] ?? '', valores['cad-professor-usuario'] ?? '');
            if (erroProfessor) erros['cad-professor-usuario'] = erroProfessor;
        }
        form.aplicar(config.map(({ id }) => id), erros);
        if (!Object.keys(erros).length) await aoCriar(valores);
    };

    const renderCampo = ({ campo, opcoes }: CampoComOpcoes) => {
        const dica = campo.hint && <small className="form-hint" id={`${campo.id}-dica`}>{t(campo.hint)}</small>;
        const comum = { ...form.props(campo.id), 'aria-describedby': campo.hint ? `${campo.id}-dica ${campo.id}-erro` : `${campo.id}-erro` };
        // Fixed options are translated here so a language switch reaches them; "Nenhum" is the only loaded text.
        const lista = campo.options ?? opcoes ?? [];
        return (
            <Grupo key={campo.id} id={campo.id} rotulo={campo.label} erro={form.erros[campo.id] ?? ''} dica={dica}>
                {campo.type === 'select' ? (
                    <select {...comum}>
                        {/* An optional select starts on its first real option ("Nenhum"), not on the "Selecionar" prompt. */}
                        <Opcoes placeholder={campo.opcional ? undefined : t('cadastros.selecionar')}
                            opcoes={lista.map((o) => (typeof o === 'string' ? { id: o, label: o } : {
                                id: o.value,
                                label: campo.options ? t(o.label) : o.value === '' ? t('cadastros.professor_nenhum') : o.label,
                            }))} />
                    </select>
                ) : campo.type === 'password' ? (
                    <CampoSenha {...comum} regras={!!comum.value} autoComplete="new-password" placeholder={t(campo.placeholder ?? '')} />
                ) : (
                    <input {...comum} type={campo.type} placeholder={t(campo.placeholder ?? '')}
                        {...(campo.type === 'email' ? { autoComplete: 'off', inputMode: 'email' as const } : {})} />
                )}
            </Grupo>
        );
    };

    const linhas = Array.from({ length: Math.ceil(campos.length / 2) }, (_, i) => campos.slice(i * 2, i * 2 + 2));
    return (
        <>
            <div className="cadastro-detalhe-body" id="cadastro-detalhe-body">
                {/* Enter in a create field saves, like the edit forms do. */}
                <div id="cadastro-modal-fields" className="modal-fields" onKeyDown={(e) => {
                    if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement)) return;
                    e.preventDefault();
                    void salvar();
                }}>
                    {linhas.map((linha) => (linha.length > 1
                        ? <div key={linha[0].campo.id} className="form-row">{linha.map(renderCampo)}</div>
                        : renderCampo(linha[0])))}
                </div>
            </div>
            <div className="cadastro-detalhe-footer" id="cadastro-detalhe-footer">
                <button className="btn btn-neutral" id="cadastro-modal-cancelar" type="button" onClick={aoCancelar}>{t('shell.cancelar')}</button>
                <Botao className="btn btn-success" id="cadastro-modal-salvar" carregando={salvando} onClick={() => { void salvar(); }}>
                    <Icone nome="save" />{` ${t('shell.salvar')}`}
                </Botao>
            </div>
        </>
    );
}

/* ===== Editar ... ===== */

const ID_FORM = 'cadastro-edicao-form';

/** Form in the body, and only Salvar in the pinned footer: the header's Voltar is the one exit (F28). */
function Edicao({ dados, salvando, aoSalvar, children }: { dados: Record<string, number>; salvando: boolean; aoSalvar(): void; children: ReactNode }) {
    return (
        <>
            <div className="cadastro-detalhe-body" id="cadastro-detalhe-body">
                <form className="cadastro-edicao-form" id={ID_FORM} {...dados} noValidate onSubmit={(e) => {
                    e.preventDefault();
                    if (!bloquearSeNaoAdmin()) aoSalvar();
                }}>
                    {children}
                </form>
            </div>
            <div className="cadastro-detalhe-footer" id="cadastro-detalhe-footer">
                <Botao type="submit" className="btn btn-success" form={ID_FORM} data-edicao-salvar="" carregando={salvando}>
                    <Icone nome="save" />{t('shell.salvar')}
                </Botao>
            </div>
        </>
    );
}

export function FormUsuario({ usuario, ehProprio, usuarios, concluir, recarregar, unico }: { usuario: Usuario; ehProprio: boolean; usuarios: Usuario[] } & ContextoEdicao) {
    const professores = opcoesProfessorVinculado(usuarios, getResponsaveis(), usuario.id);
    const vinculo = usuario.responsavelId == null ? '' : String(usuario.responsavelId);
    const form = useCampos({
        'edit-usuario-nome': usuario.nome,
        'edit-usuario-login': usuario.login,
        'edit-usuario-nivel': usuario.nivelAcesso,
        // A link to someone no longer offered (deactivated) shows as "Nenhum".
        'edit-usuario-professor': professores.some((p) => p.value === vinculo) ? vinculo : '',
    });
    const [salvando, setSalvando] = useState(false);

    const salvar = async (): Promise<void> => {
        const valores = {
            nome: form.valores['edit-usuario-nome'],
            login: form.valores['edit-usuario-login'],
            nivelAcesso: form.valores['edit-usuario-nivel'],
            responsavelId: form.valores['edit-usuario-professor'],
        };
        const erros = validarEdicaoUsuario(usuario, valores);
        const erroProfessor = erroProfessorVinculado(valores.nivelAcesso, valores.responsavelId);
        if (erroProfessor) erros['edit-usuario-professor'] = erroProfessor;
        form.aplicar(['edit-usuario-nome', 'edit-usuario-login', 'edit-usuario-professor'], erros);
        if (Object.keys(erros).length) return;

        const payload = montarPayloadAtualizacaoUsuario(usuario, valores);
        if (!Object.keys(payload).length) {
            concluir();
            return;
        }
        await unico(`editar-usuario-${usuario.id}`, async () => {
            setSalvando(true);
            try {
                // Changing the e-mail of someone who has not chosen a password yet sends the invitation to the new one.
                const { conviteEnviado } = await atualizarUsuario(usuario.id, payload);
                concluir();
                showToast(t(conviteEnviado === undefined ? 'feedback.usuario_atualizado'
                    : conviteEnviado ? 'feedback.usuario_atualizado_convite' : 'feedback.usuario_atualizado_sem_convite'), conviteEnviado === false ? 'warning' : 'success');
                await recarregar();
            } catch (erro) {
                showToast(traduzirErro(erro, 'feedback.erro_atualizar_usuario'), 'error');
            } finally {
                setSalvando(false);
            }
        });
    };

    return (
        <Edicao dados={{ 'data-editar-usuario-form': usuario.id }} salvando={salvando} aoSalvar={() => { void salvar(); }}>
            <Grupo id="edit-usuario-nome" rotulo="cadastros.campo_nome" erro={form.erros['edit-usuario-nome'] ?? ''}>
                <input type="text" {...form.props('edit-usuario-nome')} autoComplete="off" aria-describedby="edit-usuario-nome-erro" />
            </Grupo>
            <Grupo id="edit-usuario-login" rotulo="cadastros.campo_email_login" erro={form.erros['edit-usuario-login'] ?? ''}>
                <input type="email" {...form.props('edit-usuario-login')} autoComplete="off" inputMode="email" autoCapitalize="off" spellCheck={false}
                    aria-describedby="edit-usuario-login-erro" />
            </Grupo>
            <Grupo id="edit-usuario-nivel" rotulo="cadastros.campo_nivel_acesso"
                dica={ehProprio && <span className="form-hint" id="edit-usuario-nivel-dica">{t('cadastros.nivel_proprio')}</span>}>
                <select {...form.props('edit-usuario-nivel')} disabled={ehProprio} aria-describedby={ehProprio ? 'edit-usuario-nivel-dica' : undefined}>
                    <option value="ADMINISTRADOR">{t('cadastros.administrador')}</option>
                    <option value="EDITOR">{t('cadastros.editor')}</option>
                </select>
            </Grupo>
            <Grupo id="edit-usuario-professor" rotulo="cadastros.campo_professor_vinculado" erro={form.erros['edit-usuario-professor'] ?? ''}
                dica={<span className="form-hint" id="edit-usuario-professor-dica">{t('cadastros.dica_professor_vinculado')}</span>}>
                <select {...form.props('edit-usuario-professor')} aria-describedby="edit-usuario-professor-dica edit-usuario-professor-erro">
                    <option value="">{t('cadastros.professor_nenhum')}</option>
                    {professores.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
            </Grupo>
        </Edicao>
    );
}

/** Editar equipamento: name and total. A rename reaches old records too, so a replaced model gets its own entry. */
export function FormEquipamento({ equipamento, concluir, recarregar, unico }: { equipamento: Equipamento } & ContextoEdicao) {
    const MODELO = 'edit-equipamento-modelo';
    const TOTAL = 'ajuste-total-valor';
    const form = useCampos({ [MODELO]: equipamento.modelo, [TOTAL]: String(equipamento.quantidadeTotal) });
    const [emUso, setEmUso] = useState<number>();
    const [salvando, setSalvando] = useState(false);

    const salvar = async (): Promise<void> => {
        const modelo = form.valores[MODELO];
        const erroModelo = validarRenomearCategoria(equipamento.modelo, modelo);
        form.definir(MODELO, erroModelo);
        if (erroModelo) {
            form.focar(MODELO);
            return;
        }
        const novoModelo = nomeCategoriaAlterado(equipamento.modelo, modelo.replace(/\s+/g, ' '));

        const entrada = form.valores[TOTAL].trim();
        const resultado = montarPayloadAjusteTotal(equipamento, /^\d+$/.test(entrada) ? Number(entrada) : NaN);
        form.definir(TOTAL, resultado.ok ? null : resultado.erro);
        if (!resultado.ok) {
            setEmUso(resultado.emUso);
            form.focar(TOTAL);
            return;
        }
        const payload = {
            ...(novoModelo ? { modelo: novoModelo } : {}),
            ...(resultado.payload.quantidadeTotal !== equipamento.quantidadeTotal ? resultado.payload : {}),
        };
        if (!Object.keys(payload).length) {
            concluir();
            return;
        }
        await unico(`ajustar-total-${equipamento.id}`, async () => {
            setSalvando(true);
            try {
                await editarEquipamento(equipamento.id, payload);
                concluir();
                await carregarEquipamentos().catch(() => undefined);
                showToast(t(payload.modelo ? 'feedback.equipamento_atualizado' : 'feedback.total_ajustado'), 'success');
                await recarregar();
            } catch (erro) {
                // A duplicate name is the admin's to fix in place, under the field.
                if (erro instanceof ApiError && erro.payload?.erro === 'backend.equipamentos.modelo_duplicado') {
                    form.definir(MODELO, traduzirErro(erro, 'feedback.erro_ajustar_total'));
                } else {
                    showToast(traduzirErro(erro, 'feedback.erro_ajustar_total'), 'error');
                }
            } finally {
                setSalvando(false);
            }
        });
    };

    const erroTotal = form.erros[TOTAL];
    return (
        <Edicao dados={{ 'data-ajustar-total-form': equipamento.id }} salvando={salvando} aoSalvar={() => { void salvar(); }}>
            <Grupo id={MODELO} rotulo="cadastros.campo_modelo" erro={form.erros[MODELO] ?? ''}
                dica={<span className="form-hint" id="edit-equipamento-modelo-dica">{t('cadastros.dica_renomear_equipamento')}</span>}>
                <input type="text" {...form.props(MODELO)} maxLength={150} autoComplete="off" aria-describedby="edit-equipamento-modelo-erro edit-equipamento-modelo-dica" />
            </Grupo>
            <Grupo id={TOTAL} rotulo="cadastros.novo_total" erro={erroTotal ? t(erroTotal).replace('{emUso}', String(emUso)) : ''}>
                <input type="number" {...form.props(TOTAL)} min="1" step="1" inputMode="numeric" aria-describedby="ajuste-total-valor-erro" />
            </Grupo>
        </Edicao>
    );
}

export function FormCategoria({ categoria, concluir, recarregar, unico }: { categoria: Categoria } & ContextoEdicao) {
    const NOME = 'edit-categoria-nome';
    const form = useCampos({ [NOME]: categoria.nome });
    const [salvando, setSalvando] = useState(false);

    const salvar = async (): Promise<void> => {
        const entrada = form.valores[NOME];
        const erro = validarRenomearCategoria(categoria.nome, entrada);
        form.definir(NOME, erro);
        if (erro) {
            form.focar(NOME);
            return;
        }
        const novoNome = nomeCategoriaAlterado(categoria.nome, entrada);
        if (!novoNome) {
            concluir();
            return;
        }
        await unico(`renomear-categoria-${categoria.id}`, async () => {
            setSalvando(true);
            try {
                await renomearCategoria(categoria.id, novoNome);
                concluir();
                await carregarEquipamentos().catch(() => undefined);
                showToast(t('feedback.categoria_renomeada'), 'success');
                await recarregar();
            } catch (erroApi) {
                // Inline: duplicate name / not found appear under the field so the admin can fix it in place.
                form.definir(NOME, traduzirErro(erroApi, 'feedback.erro_renomear_categoria'));
            } finally {
                setSalvando(false);
            }
        });
    };

    return (
        <Edicao dados={{ 'data-renomear-categoria-form': categoria.id }} salvando={salvando} aoSalvar={() => { void salvar(); }}>
            <Grupo id={NOME} rotulo="cadastros.campo_nome_categoria_novo" erro={form.erros[NOME] ?? ''}>
                <input type="text" {...form.props(NOME)} autoComplete="off" aria-describedby="edit-categoria-nome-erro" />
            </Grupo>
        </Edicao>
    );
}

export function FormResponsavel({ responsavel, concluir, recarregar, unico }: { responsavel: Responsavel } & ContextoEdicao) {
    const NOME = 'edit-responsavel-nome';
    const CARGO = 'edit-responsavel-cargo';
    const form = useCampos({ [NOME]: responsavel.nome, [CARGO]: responsavel.cargo ?? '' });
    const [salvando, setSalvando] = useState(false);

    const salvar = async (): Promise<void> => {
        const valores = { nome: form.valores[NOME], cargo: form.valores[CARGO] };
        const erros = validarEdicaoResponsavel(valores);
        form.aplicar([NOME, CARGO], erros);
        if (Object.keys(erros).length) return;

        const payload = montarPayloadAtualizacaoResponsavel(responsavel, valores);
        if (!Object.keys(payload).length) {
            concluir();
            return;
        }
        await unico(`editar-responsavel-${responsavel.id}`, async () => {
            setSalvando(true);
            try {
                await atualizarResponsavel(responsavel.id, payload);
                concluir();
                await carregarResponsaveis().catch(() => undefined);
                showToast(t('feedback.responsavel_atualizado'), 'success');
                await recarregar();
            } catch (erro) {
                form.definir(NOME, traduzirErro(erro, 'feedback.erro_atualizar_responsavel'));
            } finally {
                setSalvando(false);
            }
        });
    };

    return (
        <Edicao dados={{ 'data-editar-responsavel-form': responsavel.id }} salvando={salvando} aoSalvar={() => { void salvar(); }}>
            <Grupo id={NOME} rotulo="cadastros.campo_nome" erro={form.erros[NOME] ?? ''}>
                <input type="text" {...form.props(NOME)} autoComplete="off" aria-describedby="edit-responsavel-nome-erro" />
            </Grupo>
            <Grupo id={CARGO} rotulo="cadastros.campo_cargo" erro={form.erros[CARGO] ?? ''}>
                <input type="text" {...form.props(CARGO)} autoComplete="off" aria-describedby="edit-responsavel-cargo-erro" />
            </Grupo>
        </Edicao>
    );
}
