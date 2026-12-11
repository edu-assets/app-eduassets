import { openModal } from '../../core/ui/index.js';
import { renderAvatarUsuario } from '../../shared/components/kitVisual.js';
import { aprimorarCampoSenha } from '../../shared/components/passwordField.js';
import {
    renderCampo,
    renderItemRegistro,
    renderItemRegistroUsuario,
    renderItemRegistroEquipamento,
    renderItemRegistroCategoria,
    renderItemRegistroResponsavel,
    renderListaVazia,
    renderListaCarregando,
    renderListaErro
} from './templates.js';
import type { CadastroConfig, CampoCadastro, CampoOpcao } from './service.js';
import type { Categoria, Equipamento, Responsavel, Usuario } from '../../types/index.js';
import type { OpcoesItemUsuario } from './templates.js';
import type { ErrosCampos, ItemComAutoria } from './logic.js';
import { t } from '../../core/state/i18nStore.js';

export interface CampoComOpcoes {
    campo: CampoCadastro;
    opcoes: CampoOpcao[] | null;
}

export interface CadastroModalEls {
    titulo: HTMLElement;
    subtitulo: HTMLElement | null;
    headerIcone: HTMLElement | null;
    headerIconeSymbol: HTMLElement | null;
    camposWrap: HTMLElement;
    btnNovoTexto?: HTMLElement | null;
}

export interface CadastroListaEls {
    listaWrap: HTMLElement;
}

export interface RfidModalEls {
    overlay: HTMLElement;
    avatar: HTMLElement;
    nome: HTMLElement;
    login: HTMLElement;
    estadoVazio: HTMLElement;
    estadoToken: HTMLElement;
    estadoGravacao: HTMLElement;
    estadoVinculado: HTMLElement;
    tokenValor: HTMLElement;
    btnGerar: HTMLButtonElement;
    btnRegerar: HTMLButtonElement;
    btnRevogar: HTMLButtonElement;
    btnCopiar: HTMLButtonElement;
    btnFechar: HTMLElement;
}

function agruparCamposEmLinhas(camposComOpcoes: CampoComOpcoes[]): CampoComOpcoes[][] {
    const linhas: CampoComOpcoes[][] = [];
    for (let i = 0; i < camposComOpcoes.length; i += 2) {
        linhas.push(camposComOpcoes.slice(i, i + 2));
    }
    return linhas;
}

export function abrirModalCadastro(
    els: CadastroModalEls,
    config: CadastroConfig,
    camposComOpcoes: CampoComOpcoes[],
    descricaoLista = ''
): void {
    els.titulo.textContent = t(config.titulo);

    // The list view is described like the module's card ("Cadastre e gerencie..."); the create form keeps
    // config.descricao ("Adicione um novo...") as its own subtitle.
    if (els.subtitulo) els.subtitulo.textContent = descricaoLista || t(config.descricao) || '';
    if (els.btnNovoTexto) els.btnNovoTexto.textContent = t(config.novo);
    if (els.headerIcone) els.headerIcone.className = `modal-header-icon modal-header-icon-${config.iconeClasse || 'primary'}`;
    if (els.headerIconeSymbol) els.headerIconeSymbol.textContent = config.icone || 'list_alt';

    els.camposWrap.innerHTML = agruparCamposEmLinhas(camposComOpcoes)
        .map((linha) => {
            const camposHtml = linha.map(({ campo, opcoes }) => renderCampo(campo, opcoes)).join('');
            return linha.length > 1 ? `<div class="form-row">${camposHtml}</div>` : camposHtml;
        })
        .join('');

    const senhaNovoUsuario = document.getElementById('cad-senha-usuario');
    if (senhaNovoUsuario instanceof HTMLInputElement) aprimorarCampoSenha(senhaNovoUsuario, { checklist: true });

    openModal('modal-cadastro');
}

export function exibirListaCarregando(els: CadastroListaEls): void {
    els.listaWrap.innerHTML = renderListaCarregando();
}

export function exibirListaErro(els: CadastroListaEls): void {
    els.listaWrap.innerHTML = renderListaErro();
}

export function renderListaRegistros(els: CadastroListaEls, itensTexto: string[], itens?: ItemComAutoria[], termoBusca = ''): void {
    els.listaWrap.innerHTML = itensTexto.length
        ? itensTexto.map((texto, i) => renderItemRegistro(texto, itens?.[i])).join('')
        : renderListaVazia(termoBusca);
}

export function renderListaUsuarios(
    els: CadastroListaEls,
    usuarios: Usuario[],
    opcoes: OpcoesItemUsuario = {},
    termoBusca = ''
): void {
    els.listaWrap.innerHTML = usuarios.length
        ? usuarios.map((u) => renderItemRegistroUsuario(u, opcoes)).join('')
        : renderListaVazia(termoBusca);
}

export function renderListaCategorias(els: CadastroListaEls, categorias: Categoria[], termoBusca = ''): void {
    els.listaWrap.innerHTML = categorias.length
        ? categorias.map((c) => renderItemRegistroCategoria(c)).join('')
        : renderListaVazia(termoBusca);
}

export function renderListaResponsaveis(els: CadastroListaEls, responsaveis: Responsavel[], termoBusca = ''): void {
    els.listaWrap.innerHTML = responsaveis.length
        ? responsaveis.map((r) => renderItemRegistroResponsavel(r)).join('')
        : renderListaVazia(termoBusca);
}

export function renderListaEquipamentos(els: CadastroListaEls, equipamentos: Equipamento[], termoBusca = ''): void {
    els.listaWrap.innerHTML = equipamentos.length
        ? equipamentos.map((e) => renderItemRegistroEquipamento(e)).join('')
        : renderListaVazia(termoBusca);
}

/* ===== Inline field errors ===== */

export function mostrarErroCampo(id: string, chave: string | null): void {
    const campo = document.getElementById(id);
    const erro = document.getElementById(`${id}-erro`);
    if (campo) {
        if (chave) campo.setAttribute('aria-invalid', 'true');
        else campo.removeAttribute('aria-invalid');
    }
    if (erro) {
        erro.textContent = chave ? t(chave) : '';
        erro.hidden = !chave;
    }
}

export function limparErrosCampos(ids: string[]): void {
    ids.forEach((id) => mostrarErroCampo(id, null));
}

/** Shows the errors and focuses the first invalid field (in `ordem`). */
export function aplicarErrosCampos(ordem: string[], erros: ErrosCampos): void {
    ordem.forEach((id) => mostrarErroCampo(id, erros[id] ?? null));
    const primeiro = ordem.find((id) => erros[id]);
    if (primeiro) document.getElementById(primeiro)?.focus();
}

export function limparCamposFormulario(campos: CampoCadastro[]): void {
    campos.forEach((campo) => {
        const el = document.getElementById(campo.id) as HTMLInputElement | HTMLSelectElement | null;
        if (el) el.value = '';
        mostrarErroCampo(campo.id, null);
    });
}

/* ===== Modal Cartão RFID ===== */

type EstadoRfid = 'vazio' | 'token' | 'gravacao' | 'vinculado';

function mostrarEstadoRfid(els: RfidModalEls, estado: EstadoRfid): void {
    els.estadoVazio.style.display = estado === 'vazio' ? 'flex' : 'none';
    els.estadoToken.style.display = estado === 'token' ? 'flex' : 'none';
    els.estadoGravacao.style.display = estado === 'gravacao' ? 'flex' : 'none';
    els.estadoVinculado.style.display = estado === 'vinculado' ? 'flex' : 'none';
}

/** Fills the RFID panel; it is shown inside the Cadastros sheet (detail view), not as a stacked modal. */
export function prepararPainelRfid(els: RfidModalEls, usuario: Usuario): void {
    els.avatar.innerHTML = renderAvatarUsuario(usuario.id, 'avatar-img');
    els.nome.textContent = usuario.nome;
    els.login.textContent = usuario.login;

    mostrarEstadoRfid(els, usuario.possuiCartaoRfid ? 'vinculado' : 'vazio');
}

export function exibirModoGravacao(els: RfidModalEls): void {
    mostrarEstadoRfid(els, 'gravacao');
}

export function exibirCartaoRevogado(els: RfidModalEls): void {
    mostrarEstadoRfid(els, 'vazio');
}

/* ===== Modal Redefinir senha ===== */

export interface ResetSenhaModalEls {
    form: HTMLFormElement;
    avatar: HTMLElement;
    nome: HTMLElement;
    login: HTMLElement;
    novaSenha: HTMLInputElement;
    confirmarSenha: HTMLInputElement;
    btnSalvar: HTMLButtonElement;
    btnCancelar: HTMLElement;
}

/** Fills the reset-password form; it is shown inside the Cadastros sheet (detail view), not as a stacked modal. */
export function prepararResetSenha(els: ResetSenhaModalEls, usuario: Usuario): void {
    els.avatar.innerHTML = renderAvatarUsuario(usuario.id, 'avatar-img');
    els.nome.textContent = usuario.nome;
    els.login.textContent = usuario.login;
    limparResetSenha(els);
}

/** Clears the passwords (and the checklist / reveal state) so nothing leaks to the next user. */
export function limparResetSenha(els: ResetSenhaModalEls): void {
    els.novaSenha.value = '';
    els.confirmarSenha.value = '';
    els.novaSenha.dispatchEvent(new Event('input'));
    [els.novaSenha, els.confirmarSenha].forEach((campo) => campo.dispatchEvent(new CustomEvent('passwordfield:reset')));
}
