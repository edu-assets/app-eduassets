import { formatarDataHoraCurta, getLocale, t } from '../../core/state/i18nStore.js';
import { getEquipamentoIcon } from '../../core/utils/equipamentoIcons.js';
import { AUTORIA_EQUIPAMENTO, BlocoAutoria, autoriaEmprestimo } from '../../shared/react/Autoria.js';
import { Icone } from '../../shared/react/Icone.js';
import { PessoaProtegida } from '../../shared/react/Pessoa.js';
import { UnidadesDevolvidas } from '../devolucao/UnidadesDevolvidas.js';
import { calcularEmprestado, calcularManutencao } from './service.js';
import type { Equipamento, LoanUI } from '../../types/index.js';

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
            <p className="-mt-2 mx-0 mb-5 text-sm text-muted">{equipamento.categoria?.nome ?? ''}</p>
            <h4 className="mt-0 mx-0 mb-1 text-xs font-semibold text-muted">{t('dashboard.resumo_da_categoria')}</h4>
            <dl className="m-0 border-t border-t-line">
                {metricas.map(([classe, icone, rotulo, valor]) => (
                    <div key={classe} className={`inspetor-metrica ${classe}`}>
                        <dt><span className="metric-icon-wrap"><Icone nome={icone} /></span>{t(rotulo)}</dt>
                        <dd className="tabular-nums">{valor}</dd>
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
            <div className="pb-4 mb-4 border-b border-b-line flex flex-col gap-2.5 max-640:gap-2 max-640:pb-3 max-640:mb-3 baixa-1024:pb-1.5 baixa-1024:mb-1.5">
                <div className="devolucao-detalhe-resp">
                    <span className="devolucao-papel-icon devolucao-papel-icon-sm"><Icone nome="badge" /></span>
                    <div className="flex flex-col gap-0.5 min-w-0 flex-1 max-640:pt-0.25">
                        <span className="devolucao-detalhe-rotulo">{t('devolucao.responsavel')}</span>
                        <span className="text-lg text-ink inline-block font-semibold tracking-tight leading-tight min-w-0 wrap-anywhere"><PessoaProtegida valor={loan.responsavel} restrito={loan.restrito} /></span>
                    </div>
                </div>
                <div className="flex items-baseline flex-wrap gap-y-1 gap-x-2.5 py-0 px-0.5">
                    <span className="devolucao-detalhe-rotulo">{t('shell.solicitante')}</span>
                    <span className="text-base text-ink font-medium inline-block min-w-0 wrap-anywhere"><PessoaProtegida valor={loan.aluno} restrito={loan.restrito} /></span>
                </div>
                <span className="devolucao-detalhe-pessoa-data">{textoRetiradaDetalhe(loan)}</span>
                {loan.dataPrevistaDevolucao && (
                    <span className="devolucao-detalhe-pessoa-data">{`${t('emprestimo.devolucao_prevista')}: ${formatarDataHoraCurta(loan.dataPrevistaDevolucao)}`}</span>
                )}
                <span className="devolucao-detalhe-pessoa-data">{`${t('shell.devolucao')}: ${formatarDataHoraCurta(loan.dataDevolucao) || '—'}`}</span>
            </div>

            <div className="pb-4 mb-4 border-b border-b-line max-640:pb-3.5 max-640:mb-3.5 baixa-1024:pb-1.5 baixa-1024:mb-1.5">
                <div className="devolucao-detalhe-secao-header">
                    <span>{t('dashboard.itens_emprestados')}</span>
                    <span className="tabular-nums">{`(${loan.itens.length})`}</span>
                </div>
                <ul className="detalhe-emprestimo-lista">
                    {loan.itens.map((item, i) => (
                        <li key={i}>
                            <span className="icon-badge icon-badge--sm icon-badge--primary"><Icone nome={getEquipamentoIcon(item.id)} /></span>
                            <span className="detalhe-item-nome"><span className="font-mono font-medium tabular-nums">{`${item.quantidade}x`}</span>{` ${item.nome}`}</span>
                            <UnidadesDevolvidas item={item} />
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

function Nota({ rotulo, texto }: { rotulo: string; texto: string }) {
    return (
        <div className="pb-4 mb-4 border-b border-b-line max-640:pb-3.5 max-640:mb-3.5 baixa-1024:pb-1.5 baixa-1024:mb-1.5 devolucao-detalhe-obs">
            <span className="block font-inherit text-sm normal-case tracking-normal font-semibold text-ink mb-1">{t(rotulo)}</span>
            <p>{texto}</p>
        </div>
    );
}
