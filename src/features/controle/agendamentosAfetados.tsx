import { confirmarAcao } from '../../core/ui/index.js';
import { t, formatarDataHoraCurta } from '../../core/state/i18nStore.js';
import { Icone } from '../../shared/react/Icone.js';
import type { AgendamentoAfetado } from '../../types/index.js';

function formatarHoraFim(inicio: string, fim: string | null): string {
    if (!fim) return '—';
    const a = new Date(inicio);
    const b = new Date(fim);
    // Mesmo dia: só a hora no fim ("25/11/2026 09:00 – 10:00").
    if (!Number.isNaN(a.getTime()) && !Number.isNaN(b.getTime()) && a.toDateString() === b.toDateString()) {
        return b.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
    }
    return formatarDataHoraCurta(fim);
}

function ListaAfetados({ afetados }: { afetados: AgendamentoAfetado[] }) {
    return (
        <div className="modal-summary-panel">
            {afetados.map((a) => (
                <span className="modal-summary-row flex items-center gap-2.25 text-sm leading-cozy text-muted" key={a.id}>
                    <span className="icon-badge icon-badge--sm icon-badge--neutral"><Icone nome="event_busy" /></span>{' '}
                    <span>{t('controle.agendamento_afetado_item')
                        .replace('{solicitante}', a.solicitanteNome ?? t('controle.agendamento_de_outra_pessoa'))
                        .replace('{inicio}', formatarDataHoraCurta(a.dataAgendada))
                        .replace('{fim}', formatarHoraFim(a.dataAgendada, a.dataPrevistaDevolucao))}</span>
                </span>
            ))}
        </div>
    );
}

/**
 * Depois de criar uma ocorrência (manutenção/quebrado) que deixou agendamentos sem unidades suficientes, avisa quais
 * são. Modal de aviso (e não toast) porque a lista pode ter vários agendamentos e precisa ser lida com calma.
 * Sem agendamentos afetados não faz nada.
 */
export async function avisarAgendamentosAfetados(afetados: AgendamentoAfetado[]): Promise<void> {
    if (!afetados.length) return;
    await confirmarAcao({
        titulo: t('controle.agendamentos_afetados_titulo'),
        mensagem: t(afetados.length === 1 ? 'controle.agendamentos_afetados_um' : 'controle.agendamentos_afetados_varios')
            .replace('{n}', String(afetados.length)),
        detalhes: <ListaAfetados afetados={afetados} />,
        textoAtencao: t('controle.agendamentos_afetados_mensagem'),
        rotuloConfirmar: 'controle.entendi',
        variante: 'warning',
        icone: 'event_busy'
    });
}
