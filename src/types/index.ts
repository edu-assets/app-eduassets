/* ===== Enums ===== */

export type NivelAcesso = 'ADMINISTRADOR' | 'EDITOR';
export type StatusEmprestimo = 'AGENDADO' | 'ABERTO' | 'DEVOLVIDO' | 'NAO_RETIRADO';
export type TipoOcorrencia = 'OBSERVACAO' | 'MANUTENCAO' | 'QUEBRADO';
export type StatusOcorrencia = 'ABERTO' | 'RESOLVIDO';
/** How a broken or maintenance unit was closed: back on the shelf, or written off (total −1, admin only). */
export type DesfechoOcorrencia = 'CONSERTADO' | 'BAIXA';

/* ===== Entidades ===== */

/** Autor de um registro. Só vem da API para usuários autenticados; `null` quando o usuário foi removido. */
export interface Autor {
    id: number;
    nome: string;
}

/** Campos de autoria opcionais: ausentes nos dados de convidado. */
export interface AutoriaCampos {
    criadoPor?: Autor | null;
    atualizadoPor?: Autor | null;
}

export interface Categoria {
    id: number;
    nome: string;
    /** false = desativada (some do campo Categoria); ausente em APIs antigas = ativa. */
    ativo?: boolean;
    criadoPor?: Autor | null;
}

export interface Equipamento extends AutoriaCampos {
    id: number;
    categoriaId: number;
    modelo: string;
    quantidadeTotal: number;
    quantidadeDisponivel: number;
    quantidadeQuebrada: number;
    /** false = desativado (fora de Novo empréstimo, agendamento e totais); ausente em APIs antigas = ativo. */
    ativo?: boolean;
    createdAt: string;
    updatedAt: string;
    categoria?: Categoria;
}

export interface Responsavel {
    id: number;
    nome: string;
    cargo: string;
    ativo?: boolean;
    criadoPor?: Autor | null;
    atualizadoPor?: Autor | null;
    /** Only in the response of an edit: the linked account, which keeps signing in after its person is deactivated. */
    usuario?: { id: number; nome: string; ativo: boolean } | null;
}

export interface Usuario {
    id: number;
    nome: string;
    login: string;
    nivelAcesso: NivelAcesso;
    createdAt: string;
    possuiCartaoRfid: boolean;
    /** Absent on older API versions: treat as active. */
    ativo?: boolean;
    /** Teacher account: the responsible person this login lends as (null = operator). */
    responsavelId?: number | null;
    responsavel?: { id: number; nome: string } | null;
    /** Invited by email and without a password yet. */
    convitePendente?: boolean;
    /** Only in the answer of a request that sent (or tried to send) the invitation. */
    conviteEnviado?: boolean;
    criadoPor?: Autor | null;
    atualizadoPor?: Autor | null;
}

export interface UsuarioUpdatePayload {
    nome?: string;
    login?: string;
    nivelAcesso?: NivelAcesso;
    ativo?: boolean;
    responsavelId?: number | null;
}

export interface ItemEmprestimo {
    id: number;
    emprestimoId: number;
    equipamentoId: number;
    quantidade: number;
    /** Units already back on the shelf (partial return); the loan closes when it reaches quantidade. */
    quantidadeDevolvida?: number;
    equipamento?: Equipamento;
}

export interface Emprestimo extends AutoriaCampos {
    /** Only in the response of PATCH /devolver: what came back in that call (per equipment). */
    devolvidosAgora?: ItemEmprestimoPayload[];
    /** Only in the response of PATCH /devolver: occurrences opened by "devolver com problema". */
    ocorrencias?: Ocorrencia[];
    devolvidoPor?: Autor | null;
    atualizadoEm?: string | null;
    id: number;
    solicitanteNome: string;
    /** null in a masked loan (Guest Mode, or someone else's loan seen by a teacher account). */
    responsavelId: number | null;
    status: StatusEmprestimo;
    /** Início da janela enquanto AGENDADO; depois de confirmada a retirada, é o horário real da retirada. */
    dataRetirada: string;
    /** Início agendado (preenchido em empréstimos que nasceram como agendamento). */
    dataAgendada?: string | null;
    /** Fim previsto da janela de uso (obrigatório em agendamentos). */
    dataPrevistaDevolucao?: string | null;
    dataDevolucao: string | null;
    observacao: string | null;
    /** Nota de quem resolveu um agendamento expirado (Não retirado / Retirado sem confirmação). */
    notaResolucao?: string | null;
    createdAt: string;
    responsavel?: Responsavel;
    itens: ItemEmprestimo[];
}

export interface Ocorrencia extends AutoriaCampos {
    resolvidoPor?: Autor | null;
    atualizadoEm?: string | null;
    id: number;
    equipamentoId: number;
    numero: string | null;
    tipo: TipoOcorrencia;
    status: StatusOcorrencia;
    problema: string;
    descricao: string;
    resolvidoEm: string | null;
    medidasTomadas: string | null;
    desfecho?: DesfechoOcorrencia | null;
    /** Loan the unit came back from ("devolver com problema"). */
    emprestimo?: { id: number; solicitanteNome: string; responsavel: { id: number; nome: string } } | null;
    createdAt: string;
    equipamento?: Equipamento;
    /** Só na resposta de criação: agendamentos que ficaram sem unidades por causa desta ocorrência. */
    agendamentosAfetados?: AgendamentoAfetado[];
}

export interface AuthUser {
    id: number;
    nome: string;
    login: string;
    nivelAcesso: NivelAcesso;
    /** Teacher account (EDITOR linked to a responsible person); null or absent for staff. */
    responsavelId?: number | null;
    /** ISO timestamp of the last password change; absent or null when never recorded. */
    senhaAlteradaEm?: string | null;
}

export interface LoginResponse {
    user: AuthUser;
}

/* ===== Payloads = */

export interface EquipamentoCreatePayload {
    categoriaId: number;
    modelo: string;
    quantidadeTotal: number;
}

export interface EquipamentoUpdatePayload {
    modelo?: string;
    ativo?: boolean;
    quantidadeTotal?: number;
}

export interface ResponsavelUpdatePayload {
    nome?: string;
    cargo?: string;
    ativo?: boolean;
}

export interface ResponsavelCreatePayload {
    nome: string;
    cargo: string;
}

export interface UsuarioCreatePayload {
    nome: string;
    login: string;
    /** Without it the person is invited by email to choose one. */
    senha?: string;
    nivelAcesso: NivelAcesso;
    responsavelId?: number | null;
}

export interface ItemEmprestimoPayload {
    equipamentoId: number;
    quantidade: number;
}

export interface EmprestimoCreatePayload {
    solicitanteNome: string;
    responsavelId: number;
    dataRetirada?: string;
    /** ISO com fuso. Obrigatória quando `dataRetirada` está no futuro (agendamento). */
    dataPrevistaDevolucao?: string;
    observacao?: string;
    itens: ItemEmprestimoPayload[];
    /** Igual ao repetir um envio que ficou sem resposta: o servidor registra uma vez só. */
    chaveEnvio?: string;
}

export interface OcorrenciaCreatePayload {
    equipamentoId: number;
    tipo: TipoOcorrencia;
    problema: string;
    descricao: string;
    numeros: string[];
}

/** A unit that came back with a problem (PATCH /emprestimos/:id/devolver). */
export interface ProblemaDevolucao {
    equipamentoId: number;
    tipo: TipoOcorrencia;
    numero?: string;
    problema: string;
    descricao: string;
}

export interface OcorrenciaUpdatePayload {
    tipo?: TipoOcorrencia;
    problema?: string;
    descricao?: string;
    numero?: string;
    medidasTomadas?: string;
}

/* UI formats */

export type LoanItemUI = {
    id: string | number;
    nome: string;
    quantidade: number;
    /** Units already returned (partial return). Absent or 0: none yet. */
    devolvida?: number;
};

export type StatusLoanUI = 'aberto' | 'devolvido' | 'agendado' | 'nao_retirado';

export interface LoanUI extends AutoriaCampos {
    devolvidoPor?: Autor | null;
    atualizadoEm?: string | null;
    id: number;
    numero: number;
    aluno: string;
    responsavel: string;
    responsavelId: number | null;
    /** Masked by the API (no names, no note): shown with the restricted-data treatment and without actions. */
    restrito?: boolean;
    status: StatusLoanUI;
    data: string;
    /** Início agendado (ISO) ou null. Com status 'agendado', `data` é o mesmo instante. */
    dataAgendada: string | null;
    /** Fim previsto da janela (ISO) ou null. */
    dataPrevistaDevolucao: string | null;
    dataDevolucao: string | null;
    observacao: string;
    /** Nota da resolução de um agendamento expirado ('' quando não houve). */
    notaResolucao?: string;
    createdAt: Date;
    itens: LoanItemUI[];
}

// loan draft is a temporary representation of a loan that is being created or edited, before it is finalized and sent to the backend.
export interface LoanDraft {
    aluno: string;
    responsavelId: string | number;
    dataRetiradaISO?: string;
    dataPrevistaDevolucaoISO?: string;
    observacao?: string;
    itens: LoanItemUI[];
}

export interface LoanUpdate {
    itens?: LoanItemUI[];
}

export type StatusOcorrenciaUI = 'aberto' | 'resolvidos';

export interface OcorrenciaUI extends AutoriaCampos {
    resolvidoPor?: Autor | null;
    atualizadoEm?: string | null;
    id: number;
    equipamentoId: number;
    tipo: string;
    status: StatusOcorrenciaUI;
    categoria: string;
    modelo: string;
    numero: string;
    problema: string;
    descricao: string;
    registradoEm: string;
    resolvidoEm: string;
    medidas: string;
    desfecho: DesfechoOcorrencia | null;
    /** Who had the unit: "responsável · solicitante", '' when it did not come from a return. */
    devolvidoPorPessoa: string;
}

export interface AuthState {
    autenticado: boolean;
    usuario: AuthUser | null;
}

export interface CategoriaResumoDados {
    id: number;
    modelo: string;
    categoria: string;
    total: number;
    disponivel: number;
    emprestado: number;
    manutencao: number;
    quebrado: number;
}

export interface ResumoDashboard {
    total: number;
    disponivel: number;
    emprestado: number;
    manutencao: number;
    quebrado: number;
}

export interface ControleRegistroDados {
    categoria: string;
    modelo: string;
    numero: string;
    problema: string;
    descricao: string;
    medidas?: string;
}

export type FormatoExportacao = 'csv' | 'excel' | 'pdf';
export type TipoDadosExportacao = 'equipamentos' | 'devolucoes';

export interface FiltrosExportacao {
    tipoDados: string;
    dataInicial: string;
    dataFinal: string;
    formato: string;
    equipamentoIds: string[];
    observacao: string;
}

export interface ControleRegistroDados {
    categoria: string;
    modelo: string;
    equipamentoId?: string | number;
    numero: string;
    problema: string;
    descricao: string;
    medidas?: string;
}

export interface ItemEstoqueInsuficiente {
    equipamentoId: number;
    nome: string;
    categoria: string;
    solicitado: number;
    disponivel: number;
}


/** Agendamento afetado por uma ocorrência (campo `agendamentosAfetados` de cada ocorrência criada em POST /ocorrencias). */
export interface AgendamentoAfetado {
    id: number;
    /** null for a teacher, on someone else's schedule. */
    solicitanteNome: string | null;
    dataAgendada: string;
    dataPrevistaDevolucao: string;
}

/** Corpo (`ApiError.payload`) do 400 de estoque insuficiente em POST /emprestimos. */
export interface PayloadEstoqueInsuficiente {
    itens: ItemEstoqueInsuficiente[];
    /** true quando a quantidade cabe na capacidade total (só falta janela livre): dá para agendar. */
    agendavel?: boolean;
    /** Sugestão (ISO) do próximo horário em que tudo estará livre; null se não houver. */
    proximoHorarioLivre?: string | null;
}

/** Empréstimo pendente que impede confirmar a retirada (payload do 409 `unidades_nao_devolvidas`). */
export interface EmprestimoPendenteDevolucao {
    id: number;
    solicitanteNome: string;
    dataPrevistaDevolucao: string | null;
}
