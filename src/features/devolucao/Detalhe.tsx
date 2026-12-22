import { useEffect, useRef, useState, type RefObject } from 'react';
import { bloquearSeConvidado } from '../../core/auth/guestGate.js';
import { getUsuario } from '../../core/state/authStore.js';
import { getEquipamentos } from '../../core/state/equipamentoStore.js';
import { t } from '../../core/state/i18nStore.js';
import { getLoansAbertos } from '../../core/state/loanStore.js';
import { aoTrocarSessao } from '../../core/state/sessionChange.js';
import { showToast } from '../../core/ui/index.js';
import { getEquipamentoIcon } from '../../core/utils/equipamentoIcons.js';
import { formatarErroEstoque } from '../../core/utils/erroEstoque.js';
import { podeCorrigirEmprestimo, podeExcluirEmprestimo } from '../../core/utils/exclusaoEmprestimo.js';
import { limparErroCampo, sinalizarErroCampo } from '../../shared/forms/fieldErrors.js';
import { autoriaEmprestimo, BlocoAutoria } from '../../shared/react/Autoria.js';
import { Botao } from '../../shared/react/Botao.js';
import { cx } from '../../shared/react/classes.js';
import { Icone } from '../../shared/react/Icone.js';
import { Opcoes } from '../../shared/react/Opcoes.js';
import { PessoaProtegida } from '../../shared/react/Pessoa.js';
import { estadoAgendamento, formatarJanela, textoLiberacaoAgendamento } from './agendamento.js';
import { acaoPrincipalAgendamento, editarAgendamentoComModal, excluirAgendamentoComConfirmacao, excluirEmprestimoComConfirmacao, papelAcaoAgendamento } from './agendamentoAcoes.js';
import { useAlturaDetalhe } from './alturaDetalhe.js';
import { editarDadosComModal } from './editarDados.js';
import { estenderPrazoComModal } from './estenderPrazo.js';
import { resumoParcial } from './quantidades.js';
import { adicionarItemDetalheComValidacao, atualizarQuantidadeComValidacao, removerItemPorId, salvarItensEmprestimo, type ResultadoAjusteItem } from './service.js';
import { UnidadesDevolvidas } from './UnidadesDevolvidas.js';
import { formatarDataCard } from './utils.js';
import type { LoanItemUI, LoanUI } from '../../types/index.js';

interface DetalheProps {
    loan: LoanUI | undefined;
    /** Items being edited; null outside the edit mode. */
    rascunho: LoanItemUI[] | null;
    aoEditar: (rascunho: LoanItemUI[] | null) => void;
    /** Stacked layout: the panel is over the list. */
    sobreposto: boolean;
    referencia: Date;
    refConteudo: RefObject<HTMLDivElement | null>;
    aoFechar: () => void;
    aoReabrir: (loan: LoanUI) => void;
    /** `comProblema` opens the return with a unit to describe. */
    aoDevolver: (loan: LoanUI, comProblema?: boolean) => void;
}

export function Detalhe({ loan, rascunho, aoEditar, sobreposto, referencia, refConteudo, aoFechar, aoReabrir, aoDevolver }: DetalheProps) {
    const painel = useRef<HTMLElement>(null);
    // Here, not in EditorItens: what was picked survives a canceled edit.
    const [novo, setNovo] = useState(NOVO_ITEM);
    useEffect(() => aoTrocarSessao(() => setNovo(NOVO_ITEM)), []);
    const agendamento = loan?.status === 'agendado';
    const classe = cx('devolucao-detalhe-painel', !loan && 'is-vazio', agendamento && 'is-agendamento', loan?.restrito && 'is-restrito',
        rascunho && 'is-editando', sobreposto && 'mobile-aberto');
    useAlturaDetalhe(painel, classe);
    return (
        <>
            <div className={cx('devolucao-detalhe-backdrop', sobreposto && 'active')} id="devolucao-detalhe-backdrop" onClick={aoFechar} />
            <aside className={classe} ref={painel}>
                {!loan
                    ? <div className="devolucao-detalhe-empty" id="devolucao-detalhe-empty">
                        <span className="icon-badge icon-badge--lg icon-badge--neutral"><Icone nome="touch_app" /></span>
                        <p>{t('shell.selecione_um_emprestimo_na_lista_para_ve')}</p>
                    </div>
                    : <div className="devolucao-detalhe-conteudo" id="devolucao-detalhe-conteudo" ref={refConteudo}>
                        <div className="devolucao-detalhe-header">
                            <h3 id="devolucao-detalhe-titulo">{t(agendamento ? 'devolucao.detalhes_agendamento' : 'shell.detalhes_do_emprestimo')}</h3>
                            <button type="button" className="devolucao-detalhe-fechar" id="btn-detalhe-fechar" aria-label={t('dashboard.fechar')} onClick={aoFechar}>
                                <Icone nome="close" />
                            </button>
                        </div>
                        <Pessoas loan={loan} editavel={!rascunho && !loan.restrito && podeCorrigirEmprestimo(loan, getUsuario()?.nivelAcesso, referencia)} />
                        <AvisoParcial itens={rascunho ?? loan.itens} />
                        <div className="pb-4 mb-4 border-b border-b-line max-640:pb-3.5 max-640:mb-3.5 baixa-1024:pb-1.5 baixa-1024:mb-1.5">
                            <div className="devolucao-detalhe-secao-header">
                                <span>{t('dashboard.itens_emprestados')}</span>
                                <span className="tabular-nums" id="detalhe-itens-contagem">{`(${(rascunho ?? loan.itens).length})`}</span>
                                {!rascunho && !agendamento && !loan.restrito && (
                                    <button type="button" className="devolucao-detalhe-editar-btn" id="btn-detalhe-editar" data-requires-auth="" aria-label={t('shell.editar_itens')}
                                        onClick={() => { if (!bloquearSeConvidado()) aoEditar(loan.itens); }}>
                                        <Icone nome="edit" />
                                    </button>
                                )}
                            </div>
                            {rascunho
                                ? <EditorItens itens={rascunho} originais={loan.itens} aoMudar={aoEditar} novo={novo} aoMudarNovo={setNovo} />
                                : <ListaItens itens={loan.itens} />}
                        </div>
                        {loan.observacao && (
                            <div className="pb-4 mb-4 border-b border-b-line max-640:pb-3.5 max-640:mb-3.5 baixa-1024:pb-1.5 baixa-1024:mb-1.5 devolucao-detalhe-obs" id="detalhe-emprestimo-obs">
                                <span className="block font-inherit text-sm normal-case tracking-normal font-semibold text-ink mb-1">{t('devolucao.observacao')}</span><p>{loan.observacao}</p>
                            </div>
                        )}
                        {!loan.restrito && (
                            <div className="devolucao-detalhe-acoes">
                                {agendamento
                                    ? <AcoesAgendamento loan={loan} referencia={referencia} />
                                    : rascunho
                                        ? <AcoesEdicao id={loan.id} itens={rascunho} aoSair={() => aoEditar(null)} />
                                        : <AcoesEmprestimo loan={loan} referencia={referencia} aoFechar={aoFechar} aoReabrir={aoReabrir} aoDevolver={aoDevolver} />}
                            </div>
                        )}
                    </div>}
            </aside>
        </>
    );
}

function textoData(loan: LoanUI): string {
    if (loan.status === 'agendado') {
        const { inicio, fim } = estadoAgendamento(loan);
        return `${t('devolucao.agendado_para')} ${formatarJanela(inicio, fim)}`;
    }
    const realizado = t('devolucao.emprestimo_realizado_em').replace('{data}', formatarDataCard(loan.createdAt));
    return loan.dataPrevistaDevolucao
        ? `${realizado} · ${t('devolucao.devolver_ate').replace('{data}', formatarDataCard(new Date(loan.dataPrevistaDevolucao)))}`
        : realizado;
}

/** Who has it, since when and who registered it. Another teacher's loan (masked by the API) shows the lock. */
function Pessoas({ loan, editavel }: { loan: LoanUI; editavel: boolean }) {
    const nome = (valor: string) => (loan.restrito ? <PessoaProtegida valor={valor} restrito /> : valor);
    // Who holds the equipment is what the desk checks first: the responsável leads the panel.
    return (
        <div className="pb-4 mb-4 border-b border-b-line flex flex-col gap-2.5 max-640:gap-2 max-640:pb-3 max-640:mb-3 baixa-1024:pb-1.5 baixa-1024:mb-1.5">
            <div className="devolucao-detalhe-resp">
                <span className="devolucao-papel-icon" id="detalhe-papel-icon"><Icone nome="badge" /></span>
                <div className="flex flex-col gap-0.5 min-w-0 flex-1 max-640:pt-0.25">
                    <span className="devolucao-detalhe-rotulo">{t('devolucao.responsavel')}</span>
                    <span className="text-lg text-ink inline-block font-semibold tracking-tight leading-tight min-w-0 wrap-anywhere" id="detalhe-emprestimo-resp">{nome(loan.responsavel)}</span>
                </div>
                {editavel && (
                    <button type="button" className="devolucao-detalhe-editar-btn" id="btn-detalhe-editar-dados" data-requires-auth=""
                        aria-label={t('devolucao.editar_dados')} title={t('devolucao.editar_dados')} onClick={() => { void editarDadosComModal(loan); }}>
                        <Icone nome="edit" />
                    </button>
                )}
            </div>
            <div className="flex items-baseline flex-wrap gap-y-1 gap-x-2.5 py-0 px-0.5">
                <span className="devolucao-detalhe-rotulo">{t('shell.solicitante')}</span>
                <span className="text-base text-ink font-medium inline-block min-w-0 wrap-anywhere" id="detalhe-emprestimo-aluno">{nome(loan.aluno)}</span>
            </div>
            <span className="devolucao-detalhe-pessoa-data" id="detalhe-emprestimo-data">{textoData(loan)}</span>
            <BlocoAutoria obj={loan} linhas={autoriaEmprestimo(loan.status)} className="autoria-bloco mt-2" />
        </div>
    );
}

function AvisoParcial({ itens }: { itens: LoanItemUI[] }) {
    const parcial = resumoParcial(itens);
    return (
        <div className={cx('modal-callout modal-callout-warning devolucao-parcial-aviso', !parcial && 'is-hidden')} id="detalhe-parcial-aviso" role="status">
            <Icone nome="pending_actions" />
            <span>
                <strong>{t('devolucao.parcial_titulo')}</strong>
                {' '}
                <span data-parcial-texto="">
                    {parcial && t('devolucao.parcial_detalhe').replace('{devolvidas}', String(parcial.devolvidas))
                        .replace('{total}', String(parcial.total)).replace('{n}', String(parcial.faltam))}
                </span>
            </span>
        </div>
    );
}

// Every item of an open loan is pending until the return: the panel says it once (title and action), not per row.
function ListaItens({ itens }: { itens: LoanItemUI[] }) {
    return (
        <ul className="detalhe-emprestimo-lista" id="detalhe-emprestimo-lista">
            {itens.map((item, i) => (
                <li key={`${item.id}-${i}`}>
                    <span className="icon-badge icon-badge--sm icon-badge--primary"><Icone nome={getEquipamentoIcon(item.id)} /></span>
                    <span className="detalhe-item-nome" title={`${item.quantidade}x ${item.nome}`}>
                        <span className="font-mono font-medium tabular-nums">{`${item.quantidade}x`}</span>{` ${item.nome}`}
                    </span>
                    <UnidadesDevolvidas item={item} />
                </li>
            ))}
        </ul>
    );
}

const NOVO_ITEM = { id: '', quantidade: '1' };

interface EditorProps {
    itens: LoanItemUI[];
    originais: LoanItemUI[];
    aoMudar: (itens: LoanItemUI[]) => void;
    novo: typeof NOVO_ITEM;
    aoMudarNovo: (novo: typeof NOVO_ITEM) => void;
}

function EditorItens({ itens, originais, aoMudar, novo, aoMudarNovo }: EditorProps) {
    const select = useRef<HTMLSelectElement>(null);
    // Adding to an open loan follows the same rule as a new loan: no inactive equipment.
    const opcoes = getEquipamentos().filter((eq) => eq.ativo !== false).map((eq) => ({ id: eq.id, label: `${eq.modelo} — ${eq.categoria?.nome ?? ''}`.trim() }));
    const escolhido = opcoes.find((o) => String(o.id) === novo.id);

    const aplicar = (resultado: ResultadoAjusteItem): boolean => {
        if (resultado.ok) aoMudar(resultado.itens);
        else showToast(resultado.erro ?? t('feedback.estoque_insuficiente'), 'warning');
        return resultado.ok;
    };
    const adicionar = (): void => {
        if (!escolhido) {
            sinalizarErroCampo(select.current!, t('devolucao.erro_selecione_equipamento'));
            return;
        }
        const item = { id: novo.id, nome: escolhido.label, quantidade: Number(novo.quantidade) || 1 };
        if (!aplicar(adicionarItemDetalheComValidacao(itens, originais, item))) return;
        limparErroCampo(select.current!);
        aoMudarNovo(NOVO_ITEM);
    };

    return (
        <>
            <ul className="detalhe-emprestimo-lista" id="detalhe-emprestimo-lista">
                {itens.map((item, i) => (
                    <li key={`${item.id}-${i}`} className="detalhe-emprestimo-item-edit">
                        <input type="number" min={Math.max(1, item.devolvida ?? 0)} className="detalhe-item-qtd" value={String(item.quantidade)} data-id={item.id}
                            onChange={(e) => aplicar(atualizarQuantidadeComValidacao(itens, originais, item.id, Number(e.target.value) || 1))} />
                        <span className="detalhe-item-nome" title={item.nome}>{item.nome}</span>
                        <button type="button" className="item-emprestimo-remover detalhe-item-remover" data-id={item.id}
                            aria-label={`${t('devolucao.remover')}: ${item.nome}`} title={t('devolucao.remover')} onClick={() => aoMudar(removerItemPorId(itens, item.id))}>
                            <Icone nome="close" />
                        </button>
                    </li>
                ))}
            </ul>
            <div className="detalhe-emprestimo-edit" id="detalhe-emprestimo-edit">
                <div className="form-row">
                    <div className="form-group">
                        <label htmlFor="detalhe-equipamento">{t('shell.equipamento')}</label>
                        <select id="detalhe-equipamento" name="detalhe-equipamento" ref={select} value={escolhido ? novo.id : ''}
                            onChange={(e) => aoMudarNovo({ ...novo, id: e.target.value })}>
                            <Opcoes placeholder={t('shell.selecionar_equipamento')} opcoes={opcoes} />
                        </select>
                    </div>
                    <div className="form-group detalhe-qtd-group">
                        <label htmlFor="detalhe-quantidade">{t('shell.quantidade')}</label>
                        <input type="number" id="detalhe-quantidade" name="detalhe-quantidade" autoComplete="off" min="1" value={novo.quantidade}
                            onChange={(e) => aoMudarNovo({ ...novo, quantidade: e.target.value })} />
                    </div>
                </div>
                <button type="button" className="btn btn-neutral btn-block" id="btn-detalhe-adicionar-item" onClick={adicionar}>
                    <Icone nome="add" />
                    {` ${t('shell.adicionar')}`}
                </button>
            </div>
        </>
    );
}

// Outside editing, the header's close button already dismisses the panel; "Cancelar" exists only here.
function AcoesEdicao({ id, itens, aoSair }: { id: number; itens: LoanItemUI[]; aoSair: () => void }) {
    const [salvando, setSalvando] = useState(false);
    const salvar = async (): Promise<void> => {
        if (bloquearSeConvidado()) return;
        setSalvando(true);
        try {
            await salvarItensEmprestimo(id, itens);
            showToast(t('feedback.emprestimo_atualizado'), 'success');
            aoSair();
        } catch (erro) {
            showToast(formatarErroEstoque(erro, 'feedback.erro_atualizar_emprestimo'), 'error');
        } finally {
            setSalvando(false);
        }
    };
    return (
        <>
            <Botao className="btn btn-success btn-block" id="btn-detalhe-salvar" data-requires-auth="" carregando={salvando} onClick={() => { void salvar(); }}>
                {t('shell.salvar_alteracoes')}
            </Botao>
            <button type="button" className="btn btn-neutral btn-block" id="btn-detalhe-cancelar" onClick={aoSair}>{t('devolucao.cancelar_edicao')}</button>
        </>
    );
}

function AcoesEmprestimo({ loan, referencia, aoFechar, aoReabrir, aoDevolver }: Pick<DetalheProps, 'referencia' | 'aoFechar' | 'aoReabrir' | 'aoDevolver'> & { loan: LoanUI }) {
    const estender = async (): Promise<void> => {
        if (!await estenderPrazoComModal(loan)) return;
        const atualizado = getLoansAbertos().find((l) => l.id === loan.id);
        if (atualizado) aoReabrir(atualizado);
    };
    return (
        <>
            <button type="button" className="btn btn-primary btn-block" id="btn-confirmar-devolucao-painel" data-requires-auth="" onClick={() => aoDevolver(loan)}>
                <Icone nome="check" />
                {` ${t('shell.confirmar_devolucao')}`}
            </button>
            {/* Shown only when the local rule allows it; the server decides. */}
            {podeExcluirEmprestimo(loan, getUsuario()?.nivelAcesso, referencia) && (
                <button type="button" className="btn btn-neutral btn-neutral--danger btn-block detalhe-excluir-link" id="btn-detalhe-excluir-emprestimo" data-requires-auth=""
                    onClick={() => { void excluirEmprestimoComConfirmacao(loan).then((excluido) => { if (excluido) aoFechar(); }); }}>
                    <Icone nome="delete" />
                    {` ${t('devolucao.excluir_emprestimo')}`}
                </button>
            )}
            <button type="button" className="btn btn-neutral btn-block" id="btn-detalhe-estender" data-requires-auth="" onClick={() => { void estender(); }}>
                <Icone nome="more_time" />
                {` ${t('devolucao.estender_prazo')}`}
            </button>
            <button type="button" className="btn btn-neutral btn-block" id="btn-detalhe-registrar-problema" data-requires-auth="" onClick={() => aoDevolver(loan, true)}>
                <Icone nome="report" />
                {` ${t('devolucao.devolver_com_problema')}`}
            </button>
        </>
    );
}

function AcoesAgendamento({ loan, referencia }: { loan: LoanUI; referencia: Date }) {
    const estado = estadoAgendamento(loan, referencia);
    const papel = papelAcaoAgendamento(estado);
    return (
        <>
            <p className="devolucao-detalhe-pessoa-data detalhe-agendamento-hint" id="detalhe-agendamento-hint">{textoLiberacaoAgendamento(estado, referencia)}</p>
            <button type="button" className={`btn ${papel.classe} btn-block detalhe-agendamento-acao`} id="btn-detalhe-confirmar-retirada" data-requires-auth=""
                title={t(papel.titulo)} disabled={!papel.habilitado} onClick={() => { void acaoPrincipalAgendamento(loan); }}>
                <Icone nome={papel.icone} />
                {` ${t(papel.chave)}`}
            </button>
            {estado.situacao !== 'expirado' && (
                <button type="button" className="btn btn-neutral btn-block detalhe-agendamento-acao" id="btn-detalhe-editar-agendamento" data-requires-auth=""
                    onClick={() => { void editarAgendamentoComModal(loan); }}>
                    <Icone nome="edit_calendar" />
                    {` ${t('agendamento.editar')}`}
                </button>
            )}
            <button type="button" className="btn btn-neutral btn-neutral--danger btn-block detalhe-agendamento-acao" id="btn-detalhe-excluir-agendamento" data-requires-auth=""
                onClick={() => { void excluirAgendamentoComConfirmacao(loan); }}>
                <Icone nome="event_busy" />
                {` ${t('devolucao.excluir_agendamento')}`}
            </button>
        </>
    );
}
