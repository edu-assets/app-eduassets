import { formatarQuandoRelativo } from '../../core/utils/quandoRelativo.js';
import { t } from '../../core/state/i18nStore.js';
import type { EntidadeAuditoria, PaginaAuditoria, RegistroAuditoria } from '../../core/api/consultas.js';

export type NomesAtividade = PaginaAuditoria['nomes'];

export const ENTIDADES: Array<{ valor: EntidadeAuditoria; icone: string; rotulo: string }> = [
    { valor: 'Emprestimo', icone: 'laptop_chromebook', rotulo: 'atividade.emprestimos' },
    { valor: 'Ocorrencia', icone: 'build', rotulo: 'atividade.ocorrencias' },
    { valor: 'Equipamento', icone: 'devices', rotulo: 'exportar.equipamentos' },
    { valor: 'Categoria', icone: 'category', rotulo: 'shell.categorias' },
    { valor: 'Responsavel', icone: 'badge', rotulo: 'shell.responsaveis' },
    { valor: 'Usuario', icone: 'group', rotulo: 'shell.usuarios' },
    { valor: 'Conferencia', icone: 'fact_check', rotulo: 'conferencia.titulo' },
    { valor: 'GradeHoraria', icone: 'schedule', rotulo: 'grade.titulo' },
];

/** Actions with their own sentence, whatever the record is. */
const ACOES_PROPRIAS: Record<string, string> = {
    WRITE_OFF: 'baixa', INVITE: 'convite', PASSWORD_CHANGE: 'senha_alterada', PASSWORD_RESET: 'senha_redefinida',
    PASSWORD_RESET_SELF: 'senha_recuperada', PASSWORD_RESET_REQUEST: 'senha_pedido', LOGOUT: 'saiu', LOGOUT_ALL: 'saiu_todos',
    RFID_PROVISION: 'cartao_vinculado', RFID_REVOKE: 'cartao_revogado', REOPEN: 'devolucao_desfeita', CONFIRM: 'retirada', RESOLVE: 'ocorrencia_resolvida',
};
const VERBOS: Record<string, string> = { CREATE: 'criado', UPDATE: 'alterado', DELETE: 'excluido' };

/** i18n key of what happened, e.g. "Empréstimo alterado". */
function chaveTitulo({ acao, entidade, campos, detalhes }: RegistroAuditoria): string {
    const antes = detalhes?.antes ?? {};
    const depois = detalhes?.depois ?? {};
    if (ACOES_PROPRIAS[acao]) return `atividade.${ACOES_PROPRIAS[acao]}`;
    if (acao === 'RETURN') return depois.status === 'ABERTO' ? 'atividade.devolucao_parcial' : 'atividade.devolucao';
    if (acao === 'UPDATE' && depois.status === 'NAO_RETIRADO') return 'atividade.nao_retirado';
    if (acao === 'UPDATE' && typeof depois.ativo === 'boolean' && antes.ativo !== depois.ativo) {
        return `atividade.${entidade.toLowerCase()}_${depois.ativo ? 'reativado' : 'desativado'}`;
    }
    const agendamento = entidade === 'Emprestimo' && (antes.status === 'AGENDADO' || depois.status === 'AGENDADO' || campos.includes('dataAgendada'));
    return `atividade.${agendamento ? 'agendamento' : entidade.toLowerCase()}_${VERBOS[acao] ?? 'alterado'}`;
}

/** Field names worth telling the administrator; the others say nothing useful. */
const CAMPOS: Record<string, string> = {
    nome: 'cadastros.campo_nome', login: 'cadastros.campo_email_login', nivelAcesso: 'cadastros.campo_nivel_acesso', responsavelId: 'devolucao.responsavel',
    cargo: 'cadastros.campo_cargo', modelo: 'cadastros.campo_modelo', categoriaId: 'atividade.campo_categoria', solicitanteNome: 'shell.solicitante',
    observacoes: 'devolucao.observacao', tipo: 'controle.tipo', problema: 'atividade.campo_problema', descricao: 'atividade.campo_descricao',
    numero: 'atividade.campo_numero', equipamentoId: 'atividade.campo_equipamento', itens: 'shell.itens', quantidadeTotal: 'atividade.campo_total',
    dataAgendada: 'shell.retirada', dataRetirada: 'shell.retirada', dataPrevistaDevolucao: 'shell.devolucao',
};
const DATAS = ['dataAgendada', 'dataRetirada', 'dataPrevistaDevolucao'];
const TIPOS: Record<string, string> = { OBSERVACAO: 'dashboard.observacao', MANUTENCAO: 'shell.manutencao', QUEBRADO: 'dashboard.quebrado' };

type Itens = Array<{ equipamentoId: number; quantidade: number }>;
const comoItens = (valor: unknown): Itens => (Array.isArray(valor) ? valor as Itens : []);

function linhasItens(antes: unknown, depois: unknown, nomes: NomesAtividade): string[] {
    const quantidade = (itens: Itens, id: number): number => itens.filter((i) => i.equipamentoId === id).reduce((soma, i) => soma + i.quantidade, 0);
    const a = comoItens(antes);
    const d = comoItens(depois);
    const nome = (id: number): string => nomes.Equipamento?.[id] ?? t('atividade.campo_equipamento');
    const ids = [...new Set([...a, ...d].map((i) => i.equipamentoId))];
    // Only one side (created, returned, deleted): the plain list. Both sides: only what changed.
    if (!antes || !depois) return [ids.map((id) => `${quantidade(a, id) + quantidade(d, id)}x ${nome(id)}`).join(', ')].filter(Boolean);
    return ids.filter((id) => quantidade(a, id) !== quantidade(d, id)).map((id) => mudanca(nome(id), quantidade(a, id), quantidade(d, id)));
}

const mudanca = (rotulo: string, de: unknown, para: unknown): string =>
    t('atividade.mudanca').replace('{campo}', () => rotulo).replace('{de}', () => String(de)).replace('{para}', () => String(para));

/** What the administrator reads about one entry: what happened, to which record, and what changed. */
export function descreverAtividade(registro: RegistroAuditoria, nomes: NomesAtividade): { titulo: string; nome: string; linhas: string[] } {
    const { acao, campos, detalhes, entidade, entidadeId } = registro;
    const antes = detalhes?.antes;
    const depois = detalhes?.depois;
    const linhas = linhasItens(antes?.itens, depois?.itens, nomes);
    const contados = new Set(['itens', 'ativo', 'status']);
    if (entidade === 'Conferencia') {
        linhas.push(t('atividade.conferencia_resumo').replace('{modelos}', String(depois?.modelos)).replace('{diferencas}', String(depois?.diferencas)));
    }
    if (entidade === 'GradeHoraria') {
        for (const turno of ['manha', 'tarde', 'noite']) {
            if (antes?.[turno] !== depois?.[turno]) linhas.push(mudanca(t(`grade.${turno}`), antes?.[turno] ?? t('grade.sem_aulas'), depois?.[turno] ?? t('grade.sem_aulas')));
        }
    }
    if (acao === 'UPDATE' || acao === 'WRITE_OFF') {
        for (const campo of [...DATAS, 'quantidadeTotal', 'tipo']) {
            const de = antes?.[campo];
            const para = depois?.[campo];
            if (de == null || para == null) continue;
            contados.add(campo);
            if (de === para) continue;
            const ler = (v: unknown): string => (DATAS.includes(campo) ? formatarQuandoRelativo(String(v)) : campo === 'tipo' ? t(TIPOS[String(v)] ?? 'controle.tipo') : String(v));
            linhas.push(mudanca(t(CAMPOS[campo]), ler(de), ler(para)));
        }
    }
    if (acao === 'UPDATE') {
        const outros = [...new Set(campos.filter((c) => CAMPOS[c] && !contados.has(c)).map((c) => t(CAMPOS[c])))];
        if (outros.length) linhas.push(t('atividade.campos_alterados').replace('{campos}', () => outros.join(', ')));
    }
    if (acao === 'RESOLVE' && depois?.desfecho === 'BAIXA') linhas.push(t('atividade.com_baixa'));
    return { titulo: t(chaveTitulo(registro)), nome: nomes[entidade]?.[entidadeId] ?? '', linhas };
}
