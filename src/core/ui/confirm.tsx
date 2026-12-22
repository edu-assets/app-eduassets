import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { t, traduzirTexto } from '../state/i18nStore.js';
import { Icone } from '../../shared/react/Icone.js';
import { Modal, ModalCabecalho } from '../../shared/react/Modal.js';
import { useIdioma } from '../../shared/react/hooks.js';
import { montar } from '../../shared/react/montar.js';

const ID_MODAL = 'modal-confirmar-exclusao';

export type VarianteConfirmacao = 'info' | 'warning' | 'error';

/** Campos próprios dentro do modal (ex.: data e hora de um agendamento). */
export interface ConteudoConfirmacao<T = never> {
    /** Campos em React, não controlados: `validar` e `coletar` leem os valores do container. */
    elemento?: ReactNode;
    /** Marcação dos campos. Valores dinâmicos devem passar por `html` (escapados). */
    html?: string;
    /** Chamado depois de o HTML ser inserido (ligar pickers/eventos). Pode devolver uma função de limpeza. */
    aoAbrir?: (container: HTMLElement) => void | (() => void);
    /** Chamado ao confirmar; devolva false para manter o modal aberto (a validação mostra seus próprios erros). */
    validar?: (container: HTMLElement) => boolean;
    /** Valores devolvidos pela Promise ao confirmar (lidos antes de o modal fechar). */
    coletar?: (container: HTMLElement) => T;
}

export interface ConfirmarAcaoOpcoes<T = never> {
    /** Texto em português ou chave i18n. */
    titulo: string;
    mensagem: string;
    detalhes?: ReactNode;
    /** HTML dos detalhes (já escapado pelo chamador). */
    detalhesHtml?: string;
    /** Chave i18n do botão de confirmar. */
    rotuloConfirmar: string;
    /** Chave i18n do botão de cancelar (padrão: 'shell.cancelar'). */
    rotuloCancelar?: string;
    variante: VarianteConfirmacao;
    /** Nome do ícone Material Symbols (cabeçalho e botão de confirmar). */
    icone: string;
    /** Frase de atenção em destaque (callout) abaixo dos detalhes. */
    textoAtencao?: string;
    conteudo?: ConteudoConfirmacao<T>;
}

interface ConfirmarExclusaoOpcoes {
    titulo?: string;
    mensagem?: string;
    detalhes?: ReactNode;
    detalhesHtml?: string;
    textoAtencao?: string;
    /** i18n key of the confirm button label (default: 'shell.excluir_registro'). */
    chaveConfirmar?: string;
    /** Material Symbols icon name for the confirm button (default: 'delete'). */
    iconeConfirmar?: string;
}

interface Pendente {
    id: number;
    opcoes: ConfirmarAcaoOpcoes<unknown>;
    resolver: (valor: unknown) => void;
}

const TOM: Record<VarianteConfirmacao, { botao: string; callout: string }> = {
    error: { botao: 'btn-danger', callout: 'modal-callout-error' },
    warning: { botao: 'btn-warning', callout: 'modal-callout-warning' },
    info: { botao: 'btn-primary', callout: 'modal-callout-info' }
};

/** `ultima` keeps its texts on screen while the dialog fades out; `pendente` is null once it was answered. */
let estado: { pendente: Pendente | null; ultima: Pendente | null } = { pendente: null, ultima: null };
let montado = false;
let contador = 0;
const ouvintes = new Set<() => void>();

function definir(pendente: Pendente | null): void {
    estado = { pendente, ultima: pendente ?? estado.ultima };
    // Synchronous, so the dialog is on screen (and focused) when the caller goes on.
    flushSync(() => ouvintes.forEach((ouvinte) => ouvinte()));
}

/** Fecha o modal e resolve a Promise pendente (confirmado + valores coletados quando houver `coletar`). */
function finalizar(confirmado: boolean, container: HTMLElement | null): void {
    const { pendente } = estado;
    if (!pendente) return;
    const { conteudo } = pendente.opcoes;
    let valor: unknown = confirmado;
    if (confirmado && conteudo && container) {
        if (conteudo.validar && !conteudo.validar(container)) return;
        if (conteudo.coletar) valor = conteudo.coletar(container);
    } else if (conteudo?.coletar) {
        valor = null;
    }
    definir(null);
    pendente.resolver(valor);
}

/** The caller's own fields, alive only while the question is open. */
function Conteudo({ conteudo, refContainer }: { conteudo: ConteudoConfirmacao<unknown>; refContainer: { current: HTMLDivElement | null } }) {
    const el = useRef<HTMLDivElement>(null);
    useEffect(() => {
        refContainer.current = el.current;
        const limpeza = conteudo.aoAbrir?.(el.current!);
        return () => {
            refContainer.current = null;
            if (typeof limpeza === 'function') limpeza();
        };
    }, [conteudo, refContainer]);
    return conteudo.elemento !== undefined
        ? <div id="confirmar-exclusao-conteudo" ref={el}>{conteudo.elemento}</div>
        : <div id="confirmar-exclusao-conteudo" ref={el} dangerouslySetInnerHTML={{ __html: conteudo.html ?? '' }} />;
}

export function Confirmacao() {
    useIdioma();
    const { pendente, ultima } = useSyncExternalStore((aviso) => { ouvintes.add(aviso); return () => ouvintes.delete(aviso); }, () => estado);
    const container = useRef<HTMLDivElement | null>(null);
    const cancelar = (): void => finalizar(false, container.current);
    const o = (pendente ?? ultima)?.opcoes;
    const tom = TOM[o?.variante ?? 'error'];
    return (
        <Modal id={ID_MODAL} aberto={!!pendente} aoFechar={cancelar} caixaClass="modal-box--md">
            {o && <>
                <ModalCabecalho modalId={ID_MODAL} titulo={traduzirTexto(o.titulo)} subtitulo={o.mensagem && traduzirTexto(o.mensagem)}
                    icone={o.icone} tom={o.variante} aoFechar={cancelar} />
                <div className="modal-body">
                    {o.detalhes ? <div id="confirmar-exclusao-detalhes">{o.detalhes}</div>
                        : o.detalhesHtml && <div id="confirmar-exclusao-detalhes" dangerouslySetInnerHTML={{ __html: o.detalhesHtml }} />}
                    {pendente && o.conteudo && <Conteudo key={pendente.id} conteudo={o.conteudo} refContainer={container} />}
                    {o.textoAtencao && (
                        <div className={`modal-callout ${tom.callout}`} id="confirmar-exclusao-callout">
                            <span className="icon-badge icon-badge--sm icon-badge--warning"><Icone nome="warning" /></span>
                            <span>{traduzirTexto(o.textoAtencao)}</span>
                        </div>
                    )}
                </div>
                <div className="modal-footer">
                    <button className="btn btn-neutral" id="confirmar-exclusao-cancelar" type="button" onClick={cancelar}>{t(o.rotuloCancelar ?? 'shell.cancelar')}</button>
                    <button className={`btn ${tom.botao}`} id="confirmar-exclusao-btn" type="button" onClick={() => finalizar(true, container.current)}>
                        <Icone nome={o.icone} /> {t(o.rotuloConfirmar)}
                    </button>
                </div>
            </>}
        </Modal>
    );
}

export function initConfirm(): void {
    montado = Boolean(document.getElementById('raiz-confirmacao'));
    montar('raiz-confirmacao', Confirmacao);
}

export function confirmarAcao(opcoes: ConfirmarAcaoOpcoes<never> & { conteudo?: ConteudoConfirmacao<never> }): Promise<boolean>;
export function confirmarAcao<T>(opcoes: ConfirmarAcaoOpcoes<T> & { conteudo: ConteudoConfirmacao<T> & { coletar: (container: HTMLElement) => T } }): Promise<T | null>;
/**
 * Modal de confirmação genérico. Sem `conteudo.coletar` resolve `true` (confirmou) ou `false` (cancelou, Esc, fundo ou
 * "X"). Com `conteudo.coletar` resolve os valores coletados ou `null` ao cancelar.
 */
export function confirmarAcao<T>(opcoes: ConfirmarAcaoOpcoes<T>): Promise<boolean | T | null> {
    if (!montado) return Promise.resolve(opcoes.conteudo?.coletar ? null : window.confirm(traduzirTexto(opcoes.mensagem)));
    // Uma confirmação nova cancela a anterior que ficou pendente.
    if (estado.pendente) finalizar(false, null);
    return new Promise((resolve) => {
        definir({ id: ++contador, opcoes: opcoes as ConfirmarAcaoOpcoes<unknown>, resolver: resolve as (valor: unknown) => void });
    });
}

/** Modal de exclusão (variante de erro, ícone de lixeira). Atalho de `confirmarAcao`. */
export function confirmarExclusao(
    { titulo = 'Confirmar exclusão', mensagem = 'Esta ação não pode ser desfeita.', detalhes, detalhesHtml, textoAtencao, chaveConfirmar = 'shell.excluir_registro', iconeConfirmar = 'delete' }: ConfirmarExclusaoOpcoes = {}
): Promise<boolean> {
    return confirmarAcao({
        titulo,
        mensagem,
        detalhes,
        detalhesHtml,
        textoAtencao,
        rotuloConfirmar: chaveConfirmar,
        variante: 'error',
        icone: iconeConfirmar
    });
}

/** Sets a button's label and icon; the i18n key is stored so the page translator keeps it on a language switch. */
export function definirRotuloConfirmar(botao: HTMLElement, chave: string, icone: string): void {
    botao.dataset.i18nKey = chave;
    const iconeEl = botao.querySelector<HTMLElement>('.material-symbols-outlined');
    if (iconeEl) iconeEl.textContent = icone;
    const texto = Array.from(botao.childNodes).find((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
    if (texto) texto.textContent = ` ${t(chave)} `;
    else botao.append(` ${t(chave)} `);
}
