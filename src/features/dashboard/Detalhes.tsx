import { formatarDataHoraCurta, getLocale, t } from '../../core/state/i18nStore.js';
import { getEquipamentoIcon } from '../../core/utils/equipamentoIcons.js';
import { AUTORIA_EQUIPAMENTO, BlocoAutoria, autoriaEmprestimo } from '../../shared/react/Autoria.js';
import { Icone } from '../../shared/react/Icone.js';
import { PessoaProtegida } from '../../shared/react/Pessoa.js';
import { pendente } from '../devolucao/quantidades.js';
import { calcularEmprestado, calcularManutencao } from './service.js';
import type { Equipamento, LoanItemUI, LoanUI } from '../../types/index.js';

/**
 * Read-only data reads as a ledger (label left, figure right), not as disabled form fields.
 * The panel title already names the model, so only the category is repeated here.
 */
export function DetalheEquipamento({ equipamento }: { equipamento: Equipamento }) {
    const metricas = [
        ['col-total', 'devices', 'dashboard.total', equipamento.quantidadeTotal],
        ['col-disponivel', 'check_circle', 'dashboard.disponiveis', equipamento.quantidadeDisponivel],
        ['col-emprestado', 'schedule', 'dashboard.emprestados', calcularEmprestado(equipamento)],
        ['col-manutencao', 'build', 'dashboard.manutencao', calcularManutencao(equipamento)],
        ['col-quebrado', 'warning', 'dashboard.quebrados', equipamento.quantidadeQuebrada]
    ] as const;
    return (
        <>
            <p className="inspetor-sub">{equipamento.categoria?.nome ?? ''}</p>
            <h4 className="inspetor-secao">{t('dashboard.resumo_da_categoria')}</h4>
            <dl className="inspetor-metricas">
                {metricas.map(([classe, icone, rotulo, valor]) => (
                    <div key={classe} className={`inspetor-metrica ${classe}`}>
                        <dt><span className="metric-icon-wrap"><Icone nome={icone} /></span>{t(rotulo)}</dt>
                        <dd className="metric-readonly-value">{valor}</dd>
                    </div>
                ))}
            </dl>
            <BlocoAutoria obj={equipamento} linhas={AUTORIA_EQUIPAMENTO} />
        </>
    );
}

/**
 * Linha de retirada do detalhe: agendamento já retirado mostra "Agendado para {data} · Retirado às {hora}";
 * os demais (inclusive o agendamento ainda pendente) mostram a data de retirada.
 */
export function textoRetiradaDetalhe(loan: LoanUI): string {
    // Never picked up: only the scheduled start is true.
    if (loan.status === 'nao_retirado') return `${t('devolucao.agendado_para')} ${formatarDataHoraCurta(loan.dataAgendada ?? loan.data)}`;
    if (loan.dataAgendada && loan.status !== 'agendado') {
        const retirada = new Date(loan.data);
        const hora = Number.isNaN(retirada.getTime())
            ? ''
            : retirada.toLocaleTimeString(getLocale(), { hour: '2-digit', minute: '2-digit' });
        return t('devolucao.detalhe_agendado_retirado')
            .replace('{data}', formatarDataHoraCurta(loan.dataAgendada))
            .replace('{hora}', hora);
    }
    return `${t('dashboard.retirada_em')} ${formatarDataHoraCurta(loan.data)}`;
}

export function DetalheEmprestimo({ loan }: { loan: LoanUI }) {
    return (
        <>
            <div className="devolucao-detalhe-pessoa">
                <div className="devolucao-detalhe-resp">
                    <span className="devolucao-papel-icon devolucao-papel-icon-sm"><Icone nome="badge" /></span>
                    <div className="devolucao-detalhe-pessoa-info">
                        <span className="devolucao-detalhe-rotulo">{t('devolucao.responsavel')}</span>
                        <span className="info-resp"><PessoaProtegida valor={loan.responsavel} restrito={loan.restrito} /></span>
                    </div>
                </div>
                <div className="devolucao-detalhe-solicitante">
                    <span className="devolucao-detalhe-rotulo">{t('shell.solicitante')}</span>
                    <span className="info-value"><PessoaProtegida valor={loan.aluno} restrito={loan.restrito} /></span>
                </div>
                <span className="devolucao-detalhe-pessoa-data">{textoRetiradaDetalhe(loan)}</span>
                {loan.dataPrevistaDevolucao && (
                    <span className="devolucao-detalhe-pessoa-data">{`${t('emprestimo.devolucao_prevista')}: ${formatarDataHoraCurta(loan.dataPrevistaDevolucao)}`}</span>
                )}
                <span className="devolucao-detalhe-pessoa-data">{`${t('shell.devolucao')}: ${formatarDataHoraCurta(loan.dataDevolucao) || '—'}`}</span>
            </div>

            <div className="devolucao-detalhe-secao">
                <div className="devolucao-detalhe-secao-header">
                    <span>{t('dashboard.itens_emprestados')}</span>
                    <span className="devolucao-detalhe-contagem">{`(${loan.itens.length})`}</span>
                </div>
                <ul className="detalhe-emprestimo-lista">
                    {loan.itens.map((item, i) => (
                        <li key={i}>
                            <span className="icon-badge icon-badge--sm icon-badge--primary"><Icone nome={getEquipamentoIcon(item.id)} /></span>
                            <span className="detalhe-item-nome"><span className="detalhe-item-qtd-num">{`${item.quantidade}x`}</span>{` ${item.nome}`}</span>
                            <Devolvidos item={item} />
                        </li>
                    ))}
                </ul>
            </div>

            {loan.observacao && <Nota rotulo="dashboard.observacao" texto={loan.observacao} />}
            {/* Note left by whoever resolved an expired schedule (Não retirado / Retirado sem confirmação). */}
            {loan.notaResolucao && <Nota rotulo="dashboard.nota_resolucao" texto={loan.notaResolucao} />}

            <BlocoAutoria obj={loan} linhas={autoriaEmprestimo(loan.status)} />
        </>
    );
}

/** "27 de 28 devolvidos" under an item that came back in part; nothing otherwise. */
function Devolvidos({ item }: { item: LoanItemUI }) {
    const devolvidas = item.quantidade - pendente(item);
    if (devolvidas <= 0) return null;
    return (
        <span className="detalhe-item-devolvidos">
            {t('devolucao.devolvidos_de').replace('{n}', String(devolvidas)).replace('{total}', String(item.quantidade))}
        </span>
    );
}

function Nota({ rotulo, texto }: { rotulo: string; texto: string }) {
    return (
        <div className="devolucao-detalhe-secao devolucao-detalhe-obs">
            <span className="detalhe-emprestimo-obs-label">{t(rotulo)}</span>
            <p>{texto}</p>
        </div>
    );
}
