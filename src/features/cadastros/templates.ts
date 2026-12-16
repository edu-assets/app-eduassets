import { html, raw } from '../../core/utils/html.js';
import { renderEmptyState, renderEmptyStateSemResultados } from '../../shared/components/emptyState.js';
import { renderAvatarUsuario, renderIconeEquipamento } from '../../shared/components/kitVisual.js';
import { t } from '../../core/state/i18nStore.js';
import { gerarIniciais } from '../../core/utils/iniciais.js';
import { cargoVisivel, loginPareceEmail, partesAutoria } from './logic.js';
import type { ItemComAutoria } from './logic.js';
import type { CampoCadastro, CampoOpcao } from './service.js';
import type { Categoria, Equipamento, Responsavel, Usuario } from '../../types/index.js';

export function renderCampo(campo: CampoCadastro, opcoes: CampoOpcao[] | null): string {
    return campo.type === 'select' ? renderCampoSelect(campo, opcoes || []) : renderCampoTexto(campo);
}

/** Inline error slot for a field; filled by `mostrarErroCampo` in render.ts. */
function renderErroCampo(id: string): string {
    return html`<span class="form-error" id="${id}-erro" role="alert" hidden></span>`;
}

function renderCampoTexto(campo: CampoCadastro): string {
    const dica = campo.hint ? html`<small class="form-hint" id="${campo.id}-dica">${t(campo.hint)}</small>` : '';
    const descritoPor = campo.hint ? `${campo.id}-dica ${campo.id}-erro` : `${campo.id}-erro`;
    const extra = campo.type === 'email'
        ? ' autocomplete="off" inputmode="email"'
        : campo.type === 'password' ? ' autocomplete="new-password"' : '';
    return html`
        <div class="form-group">
            <label for="${campo.id}">${t(campo.label)}</label>
            <input type="${campo.type}" id="${campo.id}" placeholder="${t(campo.placeholder || '')}" aria-describedby="${descritoPor}"${raw(extra)}>
            ${raw(dica)}
            ${raw(renderErroCampo(campo.id))}
        </div>
    `;
}

function renderCampoSelect(campo: CampoCadastro, opcoes: CampoOpcao[]): string {
    const opcoesHtml = opcoes.map((op) => html`<option value="${op.value}">${op.label}</option>`).join('');
    const dica = campo.hint ? html`<small class="form-hint" id="${campo.id}-dica">${t(campo.hint)}</small>` : '';
    const descritoPor = campo.hint ? `${campo.id}-dica ${campo.id}-erro` : `${campo.id}-erro`;
    // An optional select starts on its first real option ("Nenhum"), not on the "Selecionar" prompt.
    const placeholder = campo.opcional ? '' : html`<option value="" disabled selected hidden>${t('cadastros.selecionar')}</option>`;

    return html`
        <div class="form-group">
            <label for="${campo.id}">${t(campo.label)}</label>
            <select id="${campo.id}" aria-describedby="${descritoPor}">
                ${raw(placeholder)}
                ${raw(opcoesHtml)}
            </select>
            ${raw(dica)}
            ${raw(renderErroCampo(campo.id))}
        </div>
    `;
}

/** Compact secondary line: "Label X · Label Y". Empty string when nothing to show. */
export function renderAutoria(item: ItemComAutoria, chaveCriado: string, chaveAtualizado?: string): string {
    const partes = partesAutoria(item, chaveCriado, chaveAtualizado);
    if (!partes.length) return '';
    return html`<span class="cadastro-autoria">${partes.map((p) => `${t(p.chave)} ${p.nome}`).join(' · ')}</span>`;
}

export function renderItemRegistro(texto: string, item?: ItemComAutoria): string {
    const autoria = item ? renderAutoria(item, 'autoria.cadastrado_por') : '';
    if (!autoria) return html`<div class="cadastro-modal-item">${texto}</div>`;
    return html`<div class="cadastro-modal-item cadastro-modal-item--autoria"><span>${texto}</span>${raw(autoria)}</div>`;
}

const NIVEL_LABEL: Record<string, string> = {
    ADMINISTRADOR: 'cadastros.administrador',
    EDITOR: 'cadastros.editor'
};

export interface OpcoesItemUsuario {
    /** Id of the signed-in user: self-deactivation is not offered (the API also refuses it). */
    usuarioAtualId?: number | null;
}

export function usuarioAtivo(usuario: Usuario): boolean {
    return usuario.ativo !== false;
}

function renderBotaoAcaoTexto(atributo: string, id: number, icone: string, texto: string): string {
    return html`<button type="button" class="cadastro-usuario-acao cadastro-usuario-acao--texto" ${raw(atributo)}="${id}">
            <span class="material-symbols-outlined" aria-hidden="true">${icone}</span>${texto}
        </button>`;
}

/** Id of the edit form hosted in the Cadastros sheet's detail view; the pinned footer submit targets it via `form=`. */
export const ID_FORM_EDICAO = 'cadastro-edicao-form';

/** Footer of the detail view: only Salvar, submitting `ID_FORM_EDICAO`; the header's Voltar is the one exit (F28). */
export function renderRodapeEdicao(): string {
    return html`
        <button type="submit" class="btn btn-success" form="${ID_FORM_EDICAO}" data-edicao-salvar>
            <span class="material-symbols-outlined" aria-hidden="true">save</span>${t('shell.salvar')}
        </button>
    `;
}

export function renderFormEdicaoUsuario(usuario: Usuario, ehProprio: boolean, professores: CampoOpcao[] = []): string {
    const opcoes = Object.entries(NIVEL_LABEL)
        .map(([valor, chave]) => html`<option value="${valor}"${raw(valor === usuario.nivelAcesso ? ' selected' : '')}>${t(chave)}</option>`)
        .join('');
    const vinculo = usuario.responsavelId == null ? '' : String(usuario.responsavelId);
    const opcoesProfessor = [{ value: '', label: t('cadastros.professor_nenhum') }, ...professores]
        .map((op) => html`<option value="${op.value}"${raw(String(op.value) === vinculo ? ' selected' : '')}>${op.label}</option>`)
        .join('');
    return html`
        <form class="cadastro-edicao-form" id="${ID_FORM_EDICAO}" data-editar-usuario-form="${usuario.id}" novalidate>
            <div class="form-group">
                <label for="edit-usuario-nome">${t('cadastros.campo_nome')}</label>
                <input type="text" id="edit-usuario-nome" value="${usuario.nome}" autocomplete="off" aria-describedby="edit-usuario-nome-erro">
                <span class="form-error" id="edit-usuario-nome-erro" role="alert" hidden></span>
            </div>
            <div class="form-group">
                <label for="edit-usuario-login">${t('cadastros.campo_email_login')}</label>
                <input type="email" id="edit-usuario-login" value="${usuario.login}" autocomplete="off" inputmode="email" autocapitalize="off" spellcheck="false" aria-describedby="edit-usuario-login-erro">
                <span class="form-error" id="edit-usuario-login-erro" role="alert" hidden></span>
            </div>
            <div class="form-group">
                <label for="edit-usuario-nivel">${t('cadastros.campo_nivel_acesso')}</label>
                <select id="edit-usuario-nivel"${raw(ehProprio ? ' disabled aria-describedby="edit-usuario-nivel-dica"' : '')}>${raw(opcoes)}</select>
                ${raw(ehProprio ? html`<span class="form-hint" id="edit-usuario-nivel-dica">${t('cadastros.nivel_proprio')}</span>` : '')}
            </div>
            <div class="form-group">
                <label for="edit-usuario-professor">${t('cadastros.campo_professor_vinculado')}</label>
                <select id="edit-usuario-professor" aria-describedby="edit-usuario-professor-dica edit-usuario-professor-erro">${raw(opcoesProfessor)}</select>
                <span class="form-hint" id="edit-usuario-professor-dica">${t('cadastros.dica_professor_vinculado')}</span>
                <span class="form-error" id="edit-usuario-professor-erro" role="alert" hidden></span>
            </div>
        </form>
    `;
}

export function renderItemRegistroUsuario(usuario: Usuario, opcoes: OpcoesItemUsuario = {}): string {
    const ehProprio = usuario.id === opcoes.usuarioAtualId;
    const ativo = usuarioAtivo(usuario);

    // A linked card stays visible as a badge; the card tools and password reset are rare: "Mais opções".
    const badgeCartao = usuario.possuiCartaoRfid
        ? html`<span class="cadastro-badge cadastro-badge--info"><span class="material-symbols-outlined" aria-hidden="true">contactless</span>${t('cadastros.cartao_vinculado')}</span>`
        : '';
    const menu = html`
        <span class="registros-row-menu-wrap">
            <button type="button" class="registros-row-menu-btn" data-menu-usuario-id="${usuario.id}" aria-label="${t('controle.mais_opcoes')}" aria-haspopup="menu" aria-expanded="false">
                <span class="material-symbols-outlined" aria-hidden="true">more_horiz</span>
            </button>
            <div class="registros-row-menu" role="menu">
                <button type="button" role="menuitem" class="registros-row-menu-opcao" data-reset-senha-usuario-id="${usuario.id}">${t('cadastros.redefinir_senha')}</button>
                <button type="button" role="menuitem" class="registros-row-menu-opcao" data-rfid-usuario-id="${usuario.id}">${t('shell.cartao_rfid')}</button>
            </div>
        </span>`;

    const badgeInativo = ativo ? '' : html`<span class="cadastro-badge cadastro-badge--inativo">${t('cadastros.inativo')}</span>`;
    const badgeEmail = loginPareceEmail(usuario.login)
        ? ''
        : html`<span class="cadastro-badge cadastro-badge--aviso" title="${t('cadastros.sem_email_valido')}"><span class="material-symbols-outlined" aria-hidden="true">warning</span>${t('cadastros.sem_email')}<span class="visually-hidden">: ${t('cadastros.sem_email_valido')}</span></span>`;
    const papel = usuario.nivelAcesso === 'ADMINISTRADOR' ? 'admin' : 'editor';
    // A teacher account reads as "Professor", with the linked name as title when it differs from the account's.
    const professor = usuario.nivelAcesso === 'EDITOR' && usuario.responsavelId != null;
    const rotuloPapel = professor ? t('cadastros.professor') : t(NIVEL_LABEL[usuario.nivelAcesso] ?? usuario.nivelAcesso);
    const tituloPapel = professor && usuario.responsavel?.nome ? html` title="${usuario.responsavel.nome}"` : '';
    const badgePapel = html`<span class="cadastro-badge cadastro-badge--${papel}"${raw(tituloPapel)}>${rotuloPapel}</span>`;

    const botaoStatus = ehProprio
        ? ''
        : ativo
            ? renderBotaoAcaoTexto('data-desativar-usuario-id', usuario.id, 'person_off', t('cadastros.desativar'))
            : renderBotaoAcaoTexto('data-reativar-usuario-id', usuario.id, 'person_check', t('cadastros.reativar'));

    // E-mail numa linha só (title com o texto inteiro); ações numa linha própria, abaixo do texto.
    return html`
        <div class="cadastro-registro cadastro-usuario-row${raw(ativo ? '' : ' cadastro-usuario-row--inativo')}">
            ${raw(renderAvatarUsuario(usuario.id, 'cadastro-registro-midia cadastro-usuario-avatar'))}
            <div class="cadastro-registro-info cadastro-usuario-info">
                <span class="cadastro-registro-titulo-linha">
                    <span class="cadastro-registro-titulo cadastro-usuario-nome">${usuario.nome}</span>
                    ${raw(badgePapel)}${raw(badgeInativo)}${raw(badgeCartao)}${raw(badgeEmail)}
                </span>
                <span class="cadastro-registro-sub cadastro-registro-email" title="${usuario.login}">${usuario.login}</span>
                ${raw(renderAutoria(usuario, 'cadastros.criado_por', 'autoria.atualizado_por'))}
            </div>
            <div class="cadastro-registro-acoes cadastro-usuario-acoes">
                ${raw(renderBotaoAcaoTexto('data-editar-usuario-id', usuario.id, 'edit', t('cadastros.editar')))}
                ${raw(botaoStatus)}
                ${raw(menu)}
            </div>
        </div>
    `;
}

/** Ícone neutro para registros sem imagem própria (categoria, responsável, equipamento sem ícone de categoria). */
function renderMidiaIcone(icone: string): string {
    return html`<span class="cadastro-registro-midia icon-badge icon-badge--md icon-badge--neutral"><span class="material-symbols-outlined" aria-hidden="true">${icone}</span></span>`;
}

export function textoEquipamento(eq: Equipamento): string {
    return `${eq.categoria?.nome ?? '—'} — ${eq.modelo} (${eq.quantidadeDisponivel}/${eq.quantidadeTotal})`;
}

/** Editar equipamento: name and total. A rename reaches old records too, so a replaced model gets its own entry. */
export function renderFormAjusteTotal(eq: Equipamento): string {
    return html`
        <form class="cadastro-edicao-form" id="${ID_FORM_EDICAO}" data-ajustar-total-form="${eq.id}" novalidate>
            <div class="form-group">
                <label for="edit-equipamento-modelo">${t('cadastros.campo_modelo')}</label>
                <input type="text" id="edit-equipamento-modelo" value="${eq.modelo}" maxlength="150" autocomplete="off" aria-describedby="edit-equipamento-modelo-erro edit-equipamento-modelo-dica">
                <span class="form-hint" id="edit-equipamento-modelo-dica">${t('cadastros.dica_renomear_equipamento')}</span>
                <span class="form-error" id="edit-equipamento-modelo-erro" role="alert" hidden></span>
            </div>
            <div class="form-group">
                <label for="ajuste-total-valor">${t('cadastros.novo_total')}</label>
                <input type="number" id="ajuste-total-valor" min="1" step="1" inputmode="numeric" value="${eq.quantidadeTotal}" aria-describedby="ajuste-total-valor-erro">
                <span class="form-error" id="ajuste-total-valor-erro" role="alert" hidden></span>
            </div>
        </form>
    `;
}

/** Desativar/Reativar for equipment and categories (same text buttons as Responsáveis). */
function renderBotaoAtivo(tipo: 'equipamento' | 'categoria', id: number, ativo: boolean): string {
    return ativo
        ? renderBotaoAcaoTexto(`data-desativar-${tipo}-id`, id, 'block', t('cadastros.desativar'))
        : renderBotaoAcaoTexto(`data-reativar-${tipo}-id`, id, 'check_circle', t('cadastros.reativar'));
}

function renderBadgeDesativado(ativo: boolean): string {
    return ativo ? '' : html`<span class="cadastro-badge cadastro-badge--inativo">${t('cadastros.desativado')}</span>`;
}

export function renderItemRegistroEquipamento(eq: Equipamento): string {
    const ativo = eq.ativo !== false;
    const icone = renderIconeEquipamento(eq.categoria?.nome, 'cadastro-registro-midia cadastro-item-icone') || renderMidiaIcone('devices_other');
    const disponiveis = t('cadastros.disponiveis_de_total')
        .replace('{disp}', String(eq.quantidadeDisponivel)).replace('{total}', String(eq.quantidadeTotal));
    const sub = eq.categoria?.nome ? `${eq.categoria.nome} · ${disponiveis}` : disponiveis;
    return html`
        <div class="cadastro-registro cadastro-modal-item cadastro-modal-item--acao${raw(ativo ? '' : ' cadastro-usuario-row--inativo')}">
            ${raw(icone)}
            <div class="cadastro-registro-info cadastro-item-texto">
                <span class="cadastro-registro-titulo-linha"><span class="cadastro-registro-titulo">${eq.modelo}</span>${raw(renderBadgeDesativado(ativo))}</span>
                <span class="cadastro-registro-sub">${sub}</span>
                ${raw(renderAutoria(eq, 'autoria.cadastrado_por', 'autoria.atualizado_por'))}
            </div>
            <span class="cadastro-registro-acoes cadastro-item-acoes">
                ${raw(renderBotaoAcaoTexto('data-ajustar-total-id', eq.id, 'edit', t('cadastros.editar')))}
                ${raw(renderBotaoAtivo('equipamento', eq.id, ativo))}
            </span>
        </div>
    `;
}

/* ===== Categorias (rename) e responsáveis (edit/deactivate) ===== */

export function responsavelAtivo(r: Responsavel): boolean {
    return r.ativo !== false;
}

export function textoCategoria(c: Categoria): string {
    return c.nome;
}

export function textoResponsavel(r: Responsavel): string {
    const cargo = cargoVisivel(r);
    return `${r.nome}${cargo ? ` — ${cargo}` : ''}${responsavelAtivo(r) ? '' : ` ${t('cadastros.inativo')}`}`;
}

export function renderFormRenomearCategoria(c: Categoria): string {
    return html`
        <form class="cadastro-edicao-form" id="${ID_FORM_EDICAO}" data-renomear-categoria-form="${c.id}" novalidate>
            <div class="form-group">
                <label for="edit-categoria-nome">${t('cadastros.campo_nome_categoria_novo')}</label>
                <input type="text" id="edit-categoria-nome" value="${c.nome}" autocomplete="off" aria-describedby="edit-categoria-nome-erro">
                <span class="form-error" id="edit-categoria-nome-erro" role="alert" hidden></span>
            </div>
        </form>
    `;
}

export function renderItemRegistroCategoria(c: Categoria): string {
    const ativo = c.ativo !== false;
    // Same picture the category's equipment gets (Equipamentos tab, loans); unknown names keep the generic icon.
    const icone = renderIconeEquipamento(c.nome, 'cadastro-registro-midia cadastro-item-icone') || renderMidiaIcone('category');
    return html`
        <div class="cadastro-registro cadastro-modal-item cadastro-modal-item--acao${raw(ativo ? '' : ' cadastro-usuario-row--inativo')}">
            ${raw(icone)}
            <div class="cadastro-registro-info cadastro-item-texto">
                <span class="cadastro-registro-titulo-linha"><span class="cadastro-registro-titulo">${c.nome}</span>${raw(renderBadgeDesativado(ativo))}</span>
                ${raw(renderAutoria(c, 'autoria.cadastrado_por'))}
            </div>
            <span class="cadastro-registro-acoes cadastro-item-acoes">
                ${raw(renderBotaoAcaoTexto('data-renomear-categoria-id', c.id, 'edit', t('cadastros.editar')))}
                ${raw(renderBotaoAtivo('categoria', c.id, ativo))}
            </span>
        </div>
    `;
}

export function renderFormEdicaoResponsavel(r: Responsavel): string {
    return html`
        <form class="cadastro-edicao-form" id="${ID_FORM_EDICAO}" data-editar-responsavel-form="${r.id}" novalidate>
            <div class="form-group">
                <label for="edit-responsavel-nome">${t('cadastros.campo_nome')}</label>
                <input type="text" id="edit-responsavel-nome" value="${r.nome}" autocomplete="off" aria-describedby="edit-responsavel-nome-erro">
                <span class="form-error" id="edit-responsavel-nome-erro" role="alert" hidden></span>
            </div>
            <div class="form-group">
                <label for="edit-responsavel-cargo">${t('cadastros.campo_cargo')}</label>
                <input type="text" id="edit-responsavel-cargo" value="${r.cargo}" autocomplete="off" aria-describedby="edit-responsavel-cargo-erro">
                <span class="form-error" id="edit-responsavel-cargo-erro" role="alert" hidden></span>
            </div>
        </form>
    `;
}

export function renderItemRegistroResponsavel(r: Responsavel): string {
    const ativo = responsavelAtivo(r);
    const badge = ativo ? '' : html`<span class="cadastro-badge cadastro-badge--inativo">${t('cadastros.inativo')}</span>`;
    const botaoStatus = ativo
        ? renderBotaoAcaoTexto('data-desativar-responsavel-id', r.id, 'person_off', t('cadastros.desativar'))
        : renderBotaoAcaoTexto('data-reativar-responsavel-id', r.id, 'person_check', t('cadastros.reativar'));
    return html`
        <div class="cadastro-registro cadastro-modal-item cadastro-modal-item--acao${raw(ativo ? '' : ' cadastro-usuario-row--inativo')}">
            <span class="cadastro-registro-midia icon-badge icon-badge--md icon-badge--neutral cadastro-iniciais" aria-hidden="true">${gerarIniciais(r.nome)}</span>
            <div class="cadastro-registro-info cadastro-item-texto">
                <span class="cadastro-registro-titulo-linha"><span class="cadastro-registro-titulo">${r.nome}</span>${raw(badge)}</span>
                ${raw(cargoVisivel(r) ? html`<span class="cadastro-registro-sub">${cargoVisivel(r)}</span>` : '')}
                ${raw(renderAutoria(r, 'autoria.cadastrado_por', 'autoria.atualizado_por'))}
            </div>
            <span class="cadastro-registro-acoes cadastro-item-acoes">
                ${raw(renderBotaoAcaoTexto('data-editar-responsavel-id', r.id, 'edit', t('cadastros.editar')))}
                ${raw(botaoStatus)}
            </span>
        </div>
    `;
}

/** `termoBusca`: busca ativa que zerou a lista => "sem resultados" com Limpar busca (em vez de "nada cadastrado"). */
export function renderListaVazia(termoBusca = ''): string {
    if (termoBusca.trim()) {
        return renderEmptyStateSemResultados({ consulta: termoBusca, containerClass: 'cadastro-modal-empty', limpar: 'busca' });
    }
    return renderEmptyState({
        containerClass: 'cadastro-modal-empty',
        titulo: t('cadastros.nenhum_registro_cadastrado'),
        tituloTag: null
    });
}

export function renderListaCarregando(): string {
    return html`<div class="cadastro-modal-empty">${t('cadastros.carregando')}</div>`;
}

export function renderListaErro(): string {
    return html`<div class="cadastro-modal-empty">${t('cadastros.nao_foi_possivel_carregar_os_registros')}</div>`;
}
