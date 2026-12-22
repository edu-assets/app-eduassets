import { useLayoutEffect, useRef, type KeyboardEvent as TeclaReact } from 'react';
import { t, traduzirTexto } from '../../core/state/i18nStore.js';
import { gerarIniciais } from '../../core/utils/iniciais.js';
import { caminhoIconeEquipamento } from '../../shared/components/kitVisual.js';
import { Botao } from '../../shared/react/Botao.js';
import { cx } from '../../shared/react/classes.js';
import { AvatarUsuario, IconeEquipamento, SemResultados } from '../../shared/react/estados.js';
import { useEvento } from '../../shared/react/hooks.js';
import { Icone } from '../../shared/react/Icone.js';
import { cargoVisivel, filtrarPorBusca, loginPareceEmail, partesAutoria, type ItemComAutoria } from './logic.js';
import { papelUsuario, textoBuscaUsuario, textoCategoria, textoEquipamento, textoResponsavel, type TipoCadastro } from './service.js';
import type { Categoria, Equipamento, Responsavel, Usuario } from '../../types/index.js';

export interface Acoes {
    editarUsuario(u: Usuario): void;
    alternarUsuario(u: Usuario): void;
    redefinirSenha(u: Usuario): void;
    reenviarConvite(u: Usuario): void;
    cartaoRfid(u: Usuario): void;
    editarEquipamento(e: Equipamento): void;
    renomearCategoria(c: Categoria): void;
    alternarCatalogo(tipo: 'equipamento' | 'categoria', item: Equipamento | Categoria): void;
    editarResponsavel(r: Responsavel): void;
    alternarResponsavel(r: Responsavel): void;
}

export interface PropsLinhas {
    acoes: Acoes;
    /** Keys of the deactivate/reactivate requests running (spinner on that row's button). */
    carregando: string[];
    /** Signed-in user: self-deactivation is not offered (the API also refuses it). */
    usuarioAtualId: number | null;
    /** User whose "Mais opções" menu is open. */
    menuAberto: number | null;
    aoMenu(id: number | null): void;
}

interface Props extends PropsLinhas {
    tipo: TipoCadastro;
    itens: unknown[];
    termo: string;
    aoLimpar(): void;
}

export function Registros({ tipo, itens, termo, aoLimpar, ...linhas }: Props) {
    const filtrar = <T,>(texto: (item: T) => string): T[] => filtrarPorBusca(itens as T[], termo, texto);
    const registros = tipo === 'usuarios' ? filtrar(textoBuscaUsuario).map((u) => <LinhaUsuario key={u.id} usuario={u} {...linhas} />)
        : tipo === 'equipamentos' ? filtrar(textoEquipamento).map((e) => <LinhaEquipamento key={e.id} eq={e} {...linhas} />)
        : tipo === 'categorias' ? filtrar(textoCategoria).map((c) => <LinhaCategoria key={c.id} categoria={c} {...linhas} />)
        : filtrar(textoResponsavel).map((r) => <LinhaResponsavel key={r.id} responsavel={r} {...linhas} />);
    if (registros.length) return registros;
    // An active search says "no results" (with Limpar busca) instead of "nothing registered".
    return termo.trim()
        ? <SemResultados className="cadastro-modal-empty" consulta={termo} aoLimpar={aoLimpar} />
        : <div className="cadastro-modal-empty">{t('cadastros.nenhum_registro_cadastrado')}</div>;
}

/** Compact secondary line: "Label X · Label Y". Nothing when there is nothing to show. */
function Autoria({ item, criado, atualizado }: { item: ItemComAutoria; criado: string; atualizado?: string }) {
    const partes = partesAutoria(item, criado, atualizado);
    return partes.length ? <span className="cadastro-autoria">{partes.map((p) => `${t(p.chave)} ${p.nome}`).join(' · ')}</span> : null;
}

interface PropsAcao {
    icone: string;
    texto: string;
    carregando?: boolean;
    onClick(): void;
    [dado: `data-${string}`]: number;
}

function Acao({ icone, texto, ...resto }: PropsAcao) {
    return (
        <Botao className="cadastro-usuario-acao cadastro-usuario-acao--texto" {...resto}>
            <Icone nome={icone} />{texto}
        </Botao>
    );
}

/** Desativar/Reativar for equipment and categories (same text buttons as Responsáveis). */
function AcaoAtivo({ tipo, item, carregando, acoes }: { tipo: 'equipamento' | 'categoria'; item: Equipamento | Categoria } & Pick<PropsLinhas, 'carregando' | 'acoes'>) {
    const ativo = item.ativo !== false;
    return (
        <Acao {...{ [`data-${ativo ? 'desativar' : 'reativar'}-${tipo}-id`]: item.id }} carregando={carregando.includes(`ativo-${tipo}-${item.id}`)}
            icone={ativo ? 'block' : 'check_circle'} texto={t(ativo ? 'cadastros.desativar' : 'cadastros.reativar')}
            onClick={() => acoes.alternarCatalogo(tipo, item)} />
    );
}

/** Category picture; neutral icon for names without one (and for people without an image of their own). */
function Midia({ categoria, reserva }: { categoria: string | undefined; reserva: string }) {
    return caminhoIconeEquipamento(categoria)
        ? <IconeEquipamento categoria={categoria} className="cadastro-registro-midia cadastro-item-icone" />
        : <span className="cadastro-registro-midia icon-badge icon-badge--md icon-badge--neutral"><Icone nome={reserva} /></span>;
}

const classeItem = (ativo: boolean): string => cx('cadastro-registro cadastro-modal-item cadastro-modal-item--acao', !ativo && 'cadastro-usuario-row--inativo');

export function LinhaUsuario({ usuario, ...props }: { usuario: Usuario } & PropsLinhas) {
    const { acoes, carregando, usuarioAtualId, menuAberto, aoMenu } = props;
    const ativo = usuario.ativo !== false;
    // A teacher account reads as "Professor", with the linked name as title when it differs from the account's.
    const professor = usuario.nivelAcesso === 'EDITOR' && usuario.responsavelId != null;
    // E-mail numa linha só (title com o texto inteiro); ações numa linha própria, abaixo do texto.
    return (
        <div className={cx('cadastro-registro cadastro-usuario-row', !ativo && 'cadastro-usuario-row--inativo')}>
            <AvatarUsuario id={usuario.id} className="cadastro-registro-midia cadastro-usuario-avatar" />
            <div className="flex flex-col gap-0.75 min-w-0 cadastro-usuario-info">
                <span className="flex flex-wrap items-center gap-y-1 gap-x-2 min-w-0">
                    <span className="cadastro-registro-titulo cadastro-usuario-nome">{usuario.nome}</span>
                    <span className={`cadastro-badge cadastro-badge--${usuario.nivelAcesso === 'ADMINISTRADOR' ? 'admin' : 'editor'}`}
                        title={(professor && usuario.responsavel?.nome) || undefined}>{t(papelUsuario(usuario))}</span>
                    {usuario.convitePendente && ativo && <span className="cadastro-badge cadastro-badge--aviso text-warn"><Icone nome="mail" />{t('cadastros.convite_pendente')}</span>}
                    {!ativo && <span className="cadastro-badge cadastro-badge--inativo text-muted">{t('cadastros.inativo')}</span>}
                    {usuario.possuiCartaoRfid && <span className="cadastro-badge cadastro-badge--info"><Icone nome="contactless" />{t('cadastros.cartao_vinculado')}</span>}
                    {!loginPareceEmail(usuario.login) && (
                        <span className="cadastro-badge cadastro-badge--aviso text-warn" title={t('cadastros.sem_email_valido')}>
                            <Icone nome="warning" />{t('cadastros.sem_email')}<span className="visually-hidden">{`: ${t('cadastros.sem_email_valido')}`}</span>
                        </span>
                    )}
                </span>
                <span className="cadastro-registro-sub cadastro-registro-email" title={usuario.login}>{usuario.login}</span>
                <Autoria item={usuario} criado="cadastros.criado_por" atualizado="autoria.atualizado_por" />
            </div>
            <div className="cadastro-registro-acoes cadastro-usuario-acoes">
                <Acao data-editar-usuario-id={usuario.id} icone="edit" texto={t('cadastros.editar')} onClick={() => acoes.editarUsuario(usuario)} />
                {usuario.id !== usuarioAtualId && (
                    <Acao {...{ [`data-${ativo ? 'desativar' : 'reativar'}-usuario-id`]: usuario.id }} carregando={carregando.includes(`ativo-${usuario.id}`)}
                        icone={ativo ? 'person_off' : 'person_check'} texto={t(ativo ? 'cadastros.desativar' : 'cadastros.reativar')}
                        onClick={() => acoes.alternarUsuario(usuario)} />
                )}
                <Menu usuario={usuario} aberto={menuAberto === usuario.id} aoMenu={aoMenu} acoes={acoes} />
            </div>
        </div>
    );
}

/** Rare actions (Redefinir senha, Cartão RFID) live in the row's "Mais opções" menu. */
function Menu({ usuario, aberto, aoMenu, acoes }: { usuario: Usuario; aberto: boolean } & Pick<PropsLinhas, 'aoMenu' | 'acoes'>) {
    const gatilho = useRef<HTMLButtonElement>(null);
    const menu = useRef<HTMLDivElement>(null);
    const itens = (): HTMLElement[] => Array.from(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);

    useLayoutEffect(() => {
        if (aberto) itens()[0]?.focus();
    }, [aberto]);

    /** True when the key was the menu's. */
    const tecla = (e: KeyboardEvent | TeclaReact): boolean => {
        if (!aberto) return false;
        if (e.key === 'Escape' || e.key === 'Tab') {
            aoMenu(null);
            if (e.key === 'Escape') {
                e.preventDefault();
                gatilho.current?.focus();
            }
            return true;
        }
        const lista = itens();
        const i = lista.indexOf(e.target as HTMLElement);
        if (i < 0) return false;
        const proximo = { ArrowDown: (i + 1) % lista.length, ArrowUp: (i - 1 + lista.length) % lista.length, Home: 0, End: lista.length - 1 }[e.key];
        if (proximo === undefined) return false;
        e.preventDefault();
        lista[proximo].focus();
        return true;
    };
    useEvento<KeyboardEvent>(document, 'keydown', (e) => { tecla(e); });
    useEvento(document, 'click', (e) => { if (aberto && e.target !== menu.current) aoMenu(null); });

    const escolher = (acao: (u: Usuario) => void) => (): void => {
        aoMenu(null);
        acao(usuario);
    };
    return (
        <span className="registros-row-menu-wrap" onKeyDown={(e) => { if (tecla(e)) e.stopPropagation(); }}>
            <button type="button" className="registros-row-menu-btn" ref={gatilho} data-menu-usuario-id={usuario.id} aria-label={t('controle.mais_opcoes')}
                aria-haspopup="menu" aria-expanded={aberto} onClick={(e) => { e.stopPropagation(); aoMenu(aberto ? null : usuario.id); }}>
                <Icone nome="more_horiz" />
            </button>
            <div className={cx('registros-row-menu', aberto && 'active')} role="menu" ref={menu}>
                {usuario.convitePendente && usuario.ativo !== false && (
                    <button type="button" role="menuitem" className="registros-row-menu-opcao" data-convite-usuario-id={usuario.id}
                        onClick={escolher(acoes.reenviarConvite)}>{t('cadastros.reenviar_convite')}</button>
                )}
                <button type="button" role="menuitem" className="registros-row-menu-opcao" data-reset-senha-usuario-id={usuario.id}
                    onClick={escolher(acoes.redefinirSenha)}>{t('cadastros.redefinir_senha')}</button>
                <button type="button" role="menuitem" className="registros-row-menu-opcao" data-rfid-usuario-id={usuario.id}
                    onClick={escolher(acoes.cartaoRfid)}>{t('shell.cartao_rfid')}</button>
            </div>
        </span>
    );
}

export function LinhaEquipamento({ eq, ...props }: { eq: Equipamento } & PropsLinhas) {
    const ativo = eq.ativo !== false;
    const disponiveis = t('cadastros.disponiveis_de_total')
        .replace('{disp}', String(eq.quantidadeDisponivel)).replace('{total}', String(eq.quantidadeTotal));
    return (
        <div className={classeItem(ativo)}>
            <Midia categoria={eq.categoria?.nome} reserva="devices_other" />
            <div className="flex flex-col gap-0.75 min-w-0 cadastro-item-texto">
                <span className="flex flex-wrap items-center gap-y-1 gap-x-2 min-w-0">
                    <span className="cadastro-registro-titulo">{eq.modelo}</span>
                    {!ativo && <span className="cadastro-badge cadastro-badge--inativo text-muted">{t('cadastros.desativado')}</span>}
                </span>
                <span className="cadastro-registro-sub">{eq.categoria?.nome ? `${eq.categoria.nome} · ${disponiveis}` : disponiveis}</span>
                <Autoria item={eq} criado="autoria.cadastrado_por" atualizado="autoria.atualizado_por" />
            </div>
            <span className="cadastro-registro-acoes cadastro-item-acoes">
                <Acao data-ajustar-total-id={eq.id} icone="edit" texto={t('cadastros.editar')} onClick={() => props.acoes.editarEquipamento(eq)} />
                <AcaoAtivo tipo="equipamento" item={eq} {...props} />
            </span>
        </div>
    );
}

export function LinhaCategoria({ categoria, ...props }: { categoria: Categoria } & PropsLinhas) {
    const ativo = categoria.ativo !== false;
    return (
        <div className={classeItem(ativo)}>
            {/* Same picture the category's equipment gets (Equipamentos tab, loans). */}
            <Midia categoria={categoria.nome} reserva="category" />
            <div className="flex flex-col gap-0.75 min-w-0 cadastro-item-texto">
                <span className="flex flex-wrap items-center gap-y-1 gap-x-2 min-w-0">
                    <span className="cadastro-registro-titulo">{categoria.nome}</span>
                    {!ativo && <span className="cadastro-badge cadastro-badge--inativo text-muted">{t('cadastros.desativado')}</span>}
                </span>
                <Autoria item={categoria} criado="autoria.cadastrado_por" />
            </div>
            <span className="cadastro-registro-acoes cadastro-item-acoes">
                <Acao data-renomear-categoria-id={categoria.id} icone="edit" texto={t('cadastros.editar')} onClick={() => props.acoes.renomearCategoria(categoria)} />
                <AcaoAtivo tipo="categoria" item={categoria} {...props} />
            </span>
        </div>
    );
}

export function LinhaResponsavel({ responsavel: r, acoes, carregando }: { responsavel: Responsavel } & PropsLinhas) {
    const ativo = r.ativo !== false;
    const cargo = cargoVisivel(r);
    return (
        <div className={classeItem(ativo)}>
            <span className="cadastro-registro-midia icon-badge icon-badge--md icon-badge--neutral cadastro-iniciais" aria-hidden="true">{gerarIniciais(r.nome)}</span>
            <div className="flex flex-col gap-0.75 min-w-0 cadastro-item-texto">
                <span className="flex flex-wrap items-center gap-y-1 gap-x-2 min-w-0">
                    <span className="cadastro-registro-titulo">{r.nome}</span>
                    {!ativo && <span className="cadastro-badge cadastro-badge--inativo text-muted">{t('cadastros.inativo')}</span>}
                </span>
                {/* 1.10 translated a role that matches an app text ("Professor" reads "Teacher" in English). */}
                {cargo && <span className="cadastro-registro-sub">{traduzirTexto(cargo)}</span>}
                <Autoria item={r} criado="autoria.cadastrado_por" atualizado="autoria.atualizado_por" />
            </div>
            <span className="cadastro-registro-acoes cadastro-item-acoes">
                <Acao data-editar-responsavel-id={r.id} icone="edit" texto={t('cadastros.editar')} onClick={() => acoes.editarResponsavel(r)} />
                <Acao {...{ [`data-${ativo ? 'desativar' : 'reativar'}-responsavel-id`]: r.id }} carregando={carregando.includes(`ativo-responsavel-${r.id}`)}
                    icone={ativo ? 'person_off' : 'person_check'} texto={t(ativo ? 'cadastros.desativar' : 'cadastros.reativar')}
                    onClick={() => acoes.alternarResponsavel(r)} />
            </span>
        </div>
    );
}
