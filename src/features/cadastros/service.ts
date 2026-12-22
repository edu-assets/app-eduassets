import {
    categoriasApi,
    equipamentosApi,
    responsaveisApi,
    usuariosApi,
    ApiError
} from '../../core/api/index.js';
import type { Categoria, Equipamento, Responsavel, ResponsavelUpdatePayload, Usuario, UsuarioUpdatePayload } from '../../types/index.js';
import { atualizarEquipamentoPorId } from '../../core/state/equipamentoStore.js';
import { t } from '../../core/state/i18nStore.js';
import { cargoVisivel, opcoesProfessorVinculado } from './logic.js';
import { senhaAtendeRegras } from '../../shared/components/passwordField.js';

export interface CampoOpcao {
    value: string | number;
    label: string;
}

export interface CampoCadastro {
    id: string;
    label: string;
    type: string;
    placeholder?: string;
    /** i18n key of a hint shown under the field. */
    hint?: string;
    options?: Array<CampoOpcao | string>;
    carregarOpcoes?: () => Promise<CampoOpcao[]>;
    /** May stay empty; a select then starts on its first option instead of "Selecionar". */
    opcional?: boolean;
}

export interface CadastroConfig<T = unknown> {
    titulo: string;
    descricao: string;
    /** Label of the list view's primary action, which opens the create form ("Novo equipamento"). */
    novo: string;
    icone: string;
    iconeClasse: string;
    listar: () => Promise<T[]>;
    criar: (valores: Record<string, string>) => Promise<unknown>;
    formatarItem: (item: T) => string;
    campos: CampoCadastro[];
}

export type TipoCadastro = 'equipamentos' | 'responsaveis' | 'usuarios' | 'categorias';

const CADASTRO_CONFIG: Record<TipoCadastro, CadastroConfig<any>> = {
    equipamentos: {
        titulo: 'cadastros.titulo_equipamentos',
        descricao: 'cadastros.desc_equipamentos',
        novo: 'cadastros.novo_equipamento',
        icone: 'devices',
        iconeClasse: 'primary',
        listar: () => equipamentosApi.listarEquipamentos(),
        criar: (valores) => equipamentosApi.criarEquipamento({
            categoriaId: Number(valores['cad-categoria']),
            modelo: valores['cad-modelo'],
            quantidadeTotal: Number(valores['cad-quantidade'])
        }),
        formatarItem: (item: Equipamento) => `${item.categoria?.nome ?? '—'} — ${item.modelo} (${item.quantidadeDisponivel}/${item.quantidadeTotal})`,
        campos: [
            {
                id: 'cad-categoria',
                label: 'cadastros.campo_categoria',
                type: 'select',
                carregarOpcoes: () => categoriasApi.listarCategorias()
                    // Inactive categories take no new equipment; dado real, não traduzir.
                    .then((categorias) => categorias.filter((c) => c.ativo !== false).map((c) => ({ value: c.id, label: c.nome })))
            },
            { id: 'cad-modelo', label: 'cadastros.campo_modelo', type: 'text', placeholder: 'cadastros.placeholder_modelo' },
            { id: 'cad-quantidade', label: 'cadastros.campo_quantidade', type: 'number', placeholder: '1' }
        ]
    },
    responsaveis: {
        titulo: 'cadastros.titulo_responsaveis',
        descricao: 'cadastros.desc_responsaveis',
        novo: 'cadastros.novo_responsavel',
        icone: 'badge',
        iconeClasse: 'success',
        // Admin-only screen: includes deactivated people so they stay manageable (can be reactivated).
        listar: () => responsaveisApi.listarResponsaveis({ incluirInativos: true }),
        criar: (valores) => responsaveisApi.criarResponsavel({
            nome: valores['cad-nome'],
            cargo: valores['cad-cargo']
        }),
        formatarItem: (item: Responsavel) => `${[item.nome, cargoVisivel(item)].filter(Boolean).join(' — ')}${item.ativo === false ? ` — ${t('cadastros.inativo')}` : ''}`,
        campos: [
            { id: 'cad-nome', label: 'cadastros.campo_nome', type: 'text', placeholder: 'cadastros.placeholder_nome_completo' },
            { id: 'cad-cargo', label: 'cadastros.campo_cargo', type: 'text', placeholder: 'cadastros.placeholder_cargo' }
        ]
    },
    usuarios: {
        titulo: 'cadastros.titulo_usuarios',
        descricao: 'cadastros.desc_usuarios',
        novo: 'cadastros.novo_usuario',
        icone: 'admin_panel_settings',
        iconeClasse: 'secondary',
        listar: () => usuariosApi.listarUsuarios(),
        criar: (valores) => usuariosApi.criarUsuario({
            nome: valores['cad-nome-usuario'],
            login: valores['cad-login-usuario'],
            // Without a password the person gets an invitation by e-mail.
            ...(valores['cad-senha-usuario'] ? { senha: valores['cad-senha-usuario'] } : {}),
            nivelAcesso: valores['cad-nivel-acesso'] as Usuario['nivelAcesso'],
            ...(valores['cad-professor-usuario'] ? { responsavelId: Number(valores['cad-professor-usuario']) } : {})
        }),
        formatarItem: (item: Usuario) => `${item.nome} — ${item.login} · ${item.nivelAcesso === 'ADMINISTRADOR' ? 'Administrador' : 'Editor'}`,
        campos: [
            { id: 'cad-nome-usuario', label: 'cadastros.campo_nome', type: 'text', placeholder: 'cadastros.placeholder_nome_completo' },
            { id: 'cad-login-usuario', label: 'cadastros.campo_email_login', type: 'email', placeholder: 'cadastros.placeholder_email', hint: 'cadastros.dica_email_login' },
            { id: 'cad-senha-usuario', label: 'cadastros.campo_senha_opcional', type: 'password', placeholder: 'cadastros.placeholder_senha', hint: 'cadastros.dica_senha_convite', opcional: true },
            {
                id: 'cad-nivel-acesso',
                label: 'cadastros.campo_nivel_acesso',
                type: 'select',
                options: [
                    { value: 'ADMINISTRADOR', label: 'cadastros.administrador' },
                    { value: 'EDITOR', label: 'cadastros.editor' }
                ]
            },
            {
                id: 'cad-professor-usuario',
                label: 'cadastros.campo_professor_vinculado',
                type: 'select',
                hint: 'cadastros.dica_professor_vinculado',
                opcional: true,
                carregarOpcoes: async () => {
                    const [usuarios, responsaveis] = await Promise.all([usuariosApi.listarUsuarios(), responsaveisApi.listarResponsaveis()]);
                    return [{ value: '', label: t('cadastros.professor_nenhum') }, ...opcoesProfessorVinculado(usuarios, responsaveis)];
                }
            }
        ]
    },
    categorias: {
        titulo: 'cadastros.titulo_categorias',
        descricao: 'cadastros.desc_categorias',
        novo: 'cadastros.nova_categoria',
        icone: 'category',
        iconeClasse: 'info',
        listar: () => categoriasApi.listarCategorias(),
        criar: (valores) => categoriasApi.criarCategoria(valores['cad-nome-categoria']),
        formatarItem: (item: Categoria) => item.nome,
        campos: [
            { id: 'cad-nome-categoria', label: 'cadastros.campo_nome_categoria', type: 'text', placeholder: 'cadastros.placeholder_nome_categoria' }
        ]
    }
};

export function getConfig(tipo: string | null | undefined): CadastroConfig | null {
    if (!tipo || !(tipo in CADASTRO_CONFIG)) return null;
    return CADASTRO_CONFIG[tipo as TipoCadastro];
}

export async function listarRegistros(tipo: string | null): Promise<unknown[]> {
    const config = getConfig(tipo);
    if (!config) return [];

    try {
        return await config.listar();
    } catch (erro) {
        throw new Error(erro instanceof ApiError ? erro.message : t('cadastros.erro_carregar_registros'));
    }
}

export async function criarRegistro(tipo: string | null, valores: Record<string, string>): Promise<unknown> {
    const config = getConfig(tipo);
    if (!config) throw new Error('Tipo de cadastro inválido.');

    try {
        return await config.criar(valores);
    } catch (erro) {
        throw new Error(erro instanceof ApiError ? erro.message : t('cadastros.erro_salvar'));
    }
}

export async function carregarOpcoesCampo(campo: CampoCadastro): Promise<CampoOpcao[] | null> {
    if (campo.type !== 'select') return null;

    const opcoesBrutas: Array<CampoOpcao | string> = campo.carregarOpcoes
        ? await campo.carregarOpcoes()
        : (campo.options ?? []).map((op) =>
            typeof op === 'object' ? { ...op, label: t(op.label) } : op
          );

    return opcoesBrutas.map((op) => (typeof op === 'object' ? op : { value: op, label: op }));
}

export function formatarItem(tipo: string | null, item: unknown): string {
    const config = getConfig(tipo);
    return config ? config.formatarItem(item) : '';
}

export async function gerarCartaoRfid(usuarioId: number): Promise<{ token: string }> {
    try {
        return await usuariosApi.gerarTokenRfid(usuarioId);
    } catch (erro) {
        throw new Error(erro instanceof ApiError ? erro.message : t('feedback.erro_gerar_token'));
    }
}

export async function revogarCartaoRfid(usuarioId: number): Promise<void> {
    try {
        await usuariosApi.revogarTokenRfid(usuarioId);
    } catch (erro) {
        throw new Error(erro instanceof ApiError ? erro.message : t('feedback.erro_revogar_cartao'));
    }
}
/* ===== Redefinição administrativa de senha ===== */

/** Mirrors the API password policy (usuario.schema.ts `senhaForte`). Returns an i18n key or null. */
export function validarNovaSenha(senha: string, confirmacao: string): string | null {
    if (!senha || !confirmacao) return 'validation.seguranca.preencha_campos';
    if (senha !== confirmacao) return 'validation.seguranca.confirmacao_incorreta';
    return senhaAtendeRegras(senha) ? null : 'validation.cadastros.senha_fraca';
}

export async function redefinirSenhaUsuario(usuarioId: number, senha: string): Promise<void> {
    try {
        await usuariosApi.redefinirSenhaUsuario(usuarioId, senha);
    } catch (erro) {
        throw new Error(erro instanceof ApiError ? erro.message : 'feedback.erro_redefinir_senha');
    }
}

/* ===== Edição de usuários e ajuste de estoque ===== */

export async function atualizarUsuario(usuarioId: number, dados: UsuarioUpdatePayload): Promise<Usuario> {
    try {
        return await usuariosApi.atualizarUsuario(usuarioId, dados);
    } catch (erro) {
        throw new Error(erro instanceof ApiError ? erro.message : 'feedback.erro_atualizar_usuario');
    }
}

/** Sends only what changed (name and/or total); the API adjusts the available quantity atomically. */
export async function editarEquipamento(
    equipamentoId: number,
    payload: { modelo?: string; quantidadeTotal?: number; ativo?: boolean }
): Promise<void> {
    try {
        await atualizarEquipamentoPorId(equipamentoId, payload);
    } catch (erro) {
        // Kept as ApiError so the caller can place a duplicate-name error under the field.
        throw erro instanceof ApiError ? erro : new Error('feedback.erro_ajustar_total');
    }
}

export async function reenviarConvite(usuarioId: number): Promise<{ conviteEnviado: boolean }> {
    try {
        return await usuariosApi.reenviarConvite(usuarioId);
    } catch (erro) {
        throw new Error(erro instanceof ApiError ? erro.message : 'feedback.erro_reenviar_convite');
    }
}

/** A teacher account reads as "Professor". */
export function papelUsuario(usuario: Usuario): string {
    if (usuario.nivelAcesso === 'ADMINISTRADOR') return 'cadastros.administrador';
    return usuario.responsavelId != null ? 'cadastros.professor' : 'cadastros.editor';
}

export function textoBuscaUsuario(usuario: Usuario): string {
    return [usuario.nome, usuario.login, t(papelUsuario(usuario)),
        usuario.ativo === false && t('cadastros.inativo'), usuario.convitePendente && t('cadastros.convite_pendente')].filter(Boolean).join(' ');
}


/* ===== Texto pesquisável (e subtítulo da edição) ===== */

export function textoEquipamento(eq: Equipamento): string {
    return `${eq.categoria?.nome ?? '—'} — ${eq.modelo} (${eq.quantidadeDisponivel}/${eq.quantidadeTotal})`;
}

export function textoCategoria(c: Categoria): string {
    return c.nome;
}

export function textoResponsavel(r: Responsavel): string {
    const cargo = cargoVisivel(r);
    return `${r.nome}${cargo ? ` — ${cargo}` : ''}${r.ativo === false ? ` ${t('cadastros.inativo')}` : ''}`;
}

/* ===== Categorias e responsáveis: edição ===== */

export async function renomearCategoria(categoriaId: number, nome: string): Promise<Categoria> {
    return atualizarCategoria(categoriaId, { nome });
}

export async function atualizarCategoria(categoriaId: number, dados: { nome?: string; ativo?: boolean }): Promise<Categoria> {
    try {
        return await categoriasApi.atualizarCategoria(categoriaId, dados);
    } catch (erro) {
        throw new Error(erro instanceof ApiError ? erro.message : 'feedback.erro_renomear_categoria');
    }
}

export async function atualizarResponsavel(responsavelId: number, dados: ResponsavelUpdatePayload): Promise<Responsavel> {
    try {
        return await responsaveisApi.atualizarResponsavel(responsavelId, dados);
    } catch (erro) {
        throw new Error(erro instanceof ApiError ? erro.message : 'feedback.erro_atualizar_responsavel');
    }
}
