import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { bloquearSeConvidado } from '../../core/auth/guestGate.js';
import { isAcessoConvidadoAutorizado } from '../../core/state/authStore.js';
import { t } from '../../core/state/i18nStore.js';
import { getEquipamentoIcon } from '../../core/utils/equipamentoIcons.js';
import { unidadesPendentes } from '../../core/utils/estoque.js';
import { BlocoAutoria, type LinhaAutoria } from '../../shared/react/Autoria.js';
import { cx } from '../../shared/react/classes.js';
import { useEvento } from '../../shared/react/hooks.js';
import { Icone } from '../../shared/react/Icone.js';
import { IniciaisProtegidas, PessoaProtegida } from '../../shared/react/Pessoa.js';
import type { SelecaoLote } from '../../shared/react/selecaoLote.js';
import { estadoAgendamento, partesQuando, textoLiberacaoAgendamento, type SituacaoAgendamento } from './agendamento.js';
import { acaoPrincipalAgendamento, excluirAgendamentoComConfirmacao, papelAcaoAgendamento } from './agendamentoAcoes.js';
import { resumoParcial, textoQuantidade } from './quantidades.js';
import { formatarHora, gerarIniciais } from './utils.js';
import type { LoanItemUI, LoanUI } from '../../types/index.js';

const LIMITE_ICONES_CARD = 3;
const AUTORIA_CARD: LinhaAutoria[] = [{ campo: 'criadoPor', chave: 'autoria.registrado_por' }];
/** Só o que pede atenção ganha palavra: "Atrasado" (vermelho) e "Expirado" (laranja, pendente de resolução). "Hoje" já está no dia. */
const ALERTA_SITUACAO: Partial<Record<SituacaoAgendamento, string>> = {
    atrasado: 'devolucao.badge_atrasado',
    expirado: 'devolucao.badge_expirado'
};

export function CabecalhoTabela({ agendamentos = false }: { agendamentos?: boolean }) {
    return (
        <div className={cx('devolucao-tabela-header', agendamentos && 'devolucao-tabela-header--agendamento')}>
            <span>{t('devolucao.responsavel')}</span>
            <span>{t('devolucao.equipamentos')}</span>
            <span>{t(agendamentos ? 'agendamento.quando' : 'devolucao.emprestimo')}</span>
            <span>{t('devolucao.acoes')}</span>
        </div>
    );
}

interface CartaoProps {
    loan: LoanUI;
    selecionado?: boolean;
    aoAbrir?: (loan: LoanUI) => void;
}

/** The whole card opens the detail panel, by click or by Enter/Space on the focused card; its own controls do not. */
function propsCartao({ loan, aoAbrir }: CartaoProps) {
    return {
        'data-id': loan.id,
        tabIndex: 0,
        onClick: (e: MouseEvent) => {
            if (!(e.target as HTMLElement).closest('button, .lote-selecionar')) aoAbrir?.(loan);
        },
        onKeyDown: (e: KeyboardEvent) => {
            if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
            e.preventDefault();
            aoAbrir?.(loan);
        }
    };
}

function ColunaResponsavel({ loan }: { loan: LoanUI }) {
    const { restrito } = loan;
    // The full name as tooltip, for when the cell cuts it; never for restricted data.
    const titulo = (valor: string) => (restrito || isAcessoConvidadoAutorizado() ? undefined : valor);
    return (
        <div className="devolucao-col-resp">
            <div className="w-10 h-10 rounded-full bg-soft border border-soft-line text-brand-ink flex items-center justify-center font-semibold text-sm shrink-0 baixa-1024:w-7 baixa-1024:h-7 baixa-1024:text-xs"><IniciaisProtegidas valor={gerarIniciais(loan.responsavel)} restrito={restrito} /></div>
            <div className="devolucao-textos-resp">
                <span className="info-resp-nome" title={titulo(loan.responsavel)}><PessoaProtegida valor={loan.responsavel} restrito={restrito} /></span>
                {!restrito && <span className="info-aluno-nome" title={titulo(loan.aluno)}><PessoaProtegida valor={loan.aluno} /></span>}
                <BlocoAutoria obj={loan} linhas={AUTORIA_CARD} />
            </div>
        </div>
    );
}

// Items already back in full leave the card: the list is about what is still out.
function ColunaEquipamentos({ itens: todos }: { itens: LoanItemUI[] }) {
    const pendentes = todos.filter((item) => unidadesPendentes(item) > 0);
    const itens = pendentes.length ? pendentes : todos;
    const visiveis = itens.length <= LIMITE_ICONES_CARD ? itens : itens.slice(0, LIMITE_ICONES_CARD - 1);
    const restantes = itens.length - visiveis.length;
    return (
        <div className="devolucao-col-equip">
            <div className="flex-wrap items-center flex gap-2 w-full max-640:min-w-0">
                {visiveis.map((item, i) => {
                    const texto = textoQuantidade(item);
                    return (
                        <div key={`${item.id}-${i}`} className="devolucao-item-icon-pill" data-eq={item.id} title={texto}>
                            <span className="icon-badge icon-badge--sm icon-badge--primary"><Icone nome={getEquipamentoIcon(item.id)} /></span>
                            <span className="devolucao-item-icon-pill-texto">{texto}</span>
                        </div>
                    );
                })}
                {restantes > 0 && (
                    <div className="devolucao-item-icon-pill devolucao-item-icon-mais" title={`+${restantes} ${t(restantes > 1 ? 'devolucao.itens' : 'devolucao.item')}`}>{`+${restantes}`}</div>
                )}
            </div>
        </div>
    );
}

/** Another teacher's loan seen from a teacher account: no actions, only whether the units are out or reserved. */
function AcaoRestrita({ chave }: { chave: string }) {
    // Teacher accounts: another teacher's loan shows only its state, never an action.
    return <span className="text-xs text-muted whitespace-nowrap">{t(chave)}</span>;
}

interface CartaoEmprestimoProps extends CartaoProps {
    lote?: SelecaoLote;
    aoDevolver?: (loan: LoanUI) => void;
}

export function CartaoEmprestimo({ loan, selecionado, aoAbrir, lote, aoDevolver }: CartaoEmprestimoProps) {
    const parcial = resumoParcial(loan.itens);
    const marcado = !!lote?.tem(loan.id);
    return (
        <div className={cx('devolucao-item', parcial && 'devolucao-item--parcial', selecionado && 'selected', marcado && 'is-selecionado')} {...propsCartao({ loan, aoAbrir })}>
            {parcial && (
                <div className="devolucao-parcial-faixa">
                    <Icone nome="pending_actions" />
                    <strong>{t('devolucao.parcial_titulo')}</strong>
                    <span className="devolucao-parcial-faltam">
                        {t('devolucao.parcial_faltam').replace('{n}', String(parcial.faltam)).replace('{total}', String(parcial.total))}
                    </span>
                </div>
            )}
            <ColunaResponsavel loan={loan} />
            <ColunaEquipamentos itens={loan.itens} />
            <div className="devolucao-col-data">
                <span className="info-data-completa">
                    <span className="icon-badge icon-badge--sm icon-badge--neutral"><Icone nome="schedule" /></span>
                    {formatarHora(loan.createdAt)}
                </span>
                {loan.observacao && (
                    <span className="text-xs text-muted flex items-center gap-1 max-w-full min-w-0 whitespace-nowrap max-640:whitespace-normal">
                        <span className="icon-badge icon-badge--sm icon-badge--neutral"><Icone nome="sticky_note_2" /></span>
                        <span className="info-data-texto">{t('devolucao.com_observacao')}</span>
                    </span>
                )}
            </div>
            <div className="devolucao-col-acao">
                {loan.restrito ? <AcaoRestrita chave="devolucao.em_uso" /> : <>
                    <label className="lote-selecionar" title={t('lote.selecionar')}>
                        <input type="checkbox" className="lote-checkbox" data-lote-id={loan.id} aria-label={`${t('lote.selecionar')}: ${loan.responsavel}`}
                            checked={marcado} onChange={() => lote?.alternar(loan.id)} />
                    </label>
                    <button type="button" className="btn btn-primary btn-sm devolver-btn" data-id={loan.id} data-requires-auth=""
                        onClick={() => { if (!bloquearSeConvidado()) aoDevolver?.(loan); }}>
                        {t('devolucao.devolver')}
                    </button>
                </>}
            </div>
        </div>
    );
}

interface MenuProps {
    aberto: boolean;
    aoMudar: (aberto: boolean) => void;
    children: ReactNode;
}

/** "⋯" of a row. Its only option takes the focus, so the arrow keys have nowhere to go. */
function MenuLinha({ aberto, aoMudar, children }: MenuProps) {
    const botao = useRef<HTMLButtonElement>(null);
    const menu = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (aberto) menu.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true });
    }, [aberto]);
    useEvento(document, 'click', () => { if (aberto) aoMudar(false); });
    useEvento<globalThis.KeyboardEvent>(document, 'keydown', (e) => {
        if (!aberto) return;
        if (e.key === 'Escape') {
            e.preventDefault();
            aoMudar(false);
            botao.current?.focus();
        } else if (e.key === 'Tab') {
            aoMudar(false);
        } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key) && menu.current?.contains(e.target as Node)) {
            e.preventDefault();
        }
    });
    return (
        <span className="registros-row-menu-wrap">
            <button type="button" className="registros-row-menu-btn devolucao-menu-btn w-9 h-9 border border-line-strong rounded-md" aria-label={t('controle.mais_opcoes')} aria-haspopup="menu" aria-expanded={aberto}
                ref={botao} onClick={(e) => { e.stopPropagation(); aoMudar(!aberto); }}>
                <Icone nome="more_horiz" />
            </button>
            <div className={cx('registros-row-menu', aberto && 'active')} role="menu" ref={menu}>{children}</div>
        </span>
    );
}

interface CartaoAgendamentoProps extends CartaoProps {
    referencia: Date;
    menuAberto?: boolean;
    aoMudarMenu?: (aberto: boolean) => void;
}

export function CartaoAgendamento({ loan, selecionado, aoAbrir, referencia, menuAberto = false, aoMudarMenu }: CartaoAgendamentoProps) {
    const estado = estadoAgendamento(loan, referencia);
    const papel = papelAcaoAgendamento(estado);
    const { dia, janela } = partesQuando(estado.inicio, estado.fim, referencia);
    // Someone else's schedule never reads as late or expired to a teacher (only whether it is reserved).
    const alerta = loan.restrito ? undefined : ALERTA_SITUACAO[estado.situacao];
    return (
        <div className={cx('devolucao-item devolucao-item--agendamento', selecionado && 'selected')} data-agendamento="1" {...propsCartao({ loan, aoAbrir })}>
            <ColunaResponsavel loan={loan} />
            <ColunaEquipamentos itens={loan.itens} />
            <div className="devolucao-col-data">
                {/* One line: the day leads, the hour window follows. Only a state that needs action adds a second line, in red. */}
                <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0"><span className="agendamento-dia font-semibold text-ink">{dia}</span><span className="agendamento-janela tabular-nums text-sm text-ink whitespace-nowrap">{janela}</span></span>
                {alerta && <span className={`agendamento-alerta agendamento-alerta--${estado.situacao}`}>{t(alerta)}</span>}
            </div>
            <div className="devolucao-col-acao">
                {loan.restrito ? <AcaoRestrita chave="devolucao.reservado" /> : <>
                    <button type="button" className={`btn ${papel.classe} btn-sm confirmar-retirada-btn`} data-id={loan.id} title={t(papel.titulo)} data-requires-auth=""
                        disabled={!papel.habilitado} onClick={() => { void acaoPrincipalAgendamento(loan); }}>
                        <Icone nome={papel.icone} /><span className="devolucao-acao-rotulo">{t(papel.chave)}</span>
                    </button>
                    <span className="agendamento-libera">{textoLiberacaoAgendamento(estado, referencia)}</span>
                    <MenuLinha aberto={menuAberto} aoMudar={(aberto) => aoMudarMenu?.(aberto)}>
                        <button type="button" role="menuitem" className="registros-row-menu-opcao registros-row-menu-opcao-danger excluir-agendamento-btn" data-id={loan.id} data-requires-auth=""
                            onClick={() => { aoMudarMenu?.(false); void excluirAgendamentoComConfirmacao(loan); }}>
                            {t('devolucao.excluir_agendamento')}
                        </button>
                    </MenuLinha>
                </>}
            </div>
        </div>
    );
}

interface AgendamentosProps {
    loans: LoanUI[];
    referencia: Date;
    idAberto: number | null;
    aoAbrir: (loan: LoanUI) => void;
}

/** Rows of the Agendamentos tab; one "⋯" menu open at a time. */
export function CartoesAgendamento({ loans, referencia, idAberto, aoAbrir }: AgendamentosProps) {
    const [menu, setMenu] = useState<number | null>(null);
    return (
        <>
            <CabecalhoTabela agendamentos />
            {loans.map((loan) => (
                <CartaoAgendamento key={loan.id} loan={loan} referencia={referencia} selecionado={loan.id === idAberto} aoAbrir={aoAbrir}
                    menuAberto={menu === loan.id} aoMudarMenu={(aberto) => setMenu((atual) => (aberto ? loan.id : atual === loan.id ? null : atual))} />
            ))}
        </>
    );
}
