// Simulated API for the end-to-end tests: fictitious names only, served by Playwright route interception.
// The clock is fixed (school time zone) so every date on screen is the same on any day and machine.
export const AGORA = '2026-12-15T14:00:00-03:00';
const DIA = 86_400_000;
const relogio = () => new Date(AGORA);
const iso = (h, m = 0, dayOffset = 0) => new Date(Date.parse(`2026-12-15T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00-03:00`) + dayOffset * DIA).toISOString();
const cat = (id, nome, ativo = true) => ({ id, nome, ativo });
export const categorias = [cat(1, 'Notebook'), cat(2, 'Tablet'), cat(3, 'Projetor'), cat(4, 'Caixa de som'), cat(5, 'Mouse'), cat(6, 'Carregador'), cat(7, 'Webcams', false)];
const eq = (id, categoriaId, modelo, total, disp, queb = 0, ativo = true) => ({ id, categoriaId, ativo, modelo, quantidadeTotal: total, quantidadeDisponivel: disp, quantidadeQuebrada: queb, createdAt: iso(8, 0, -60), updatedAt: iso(8, 0, -1), categoria: categorias[categoriaId - 1] });
// Stock agrees with the API rule: disponivel = total - quebrado - open MANUTENCAO - units out on ABERTO loans (F5).
export const equipamentos = [
  eq(1, 1, 'Positivo Master N3150', 40, 24, 2),
  eq(2, 2, 'Positivo T2072D', 60, 19, 3),
  eq(3, 3, 'Epson PowerLite X49', 4, 0, 0),
  eq(4, 4, 'JBL Go 3', 6, 2, 1),
  eq(5, 5, 'Logitech M90', 30, 16, 0),
  eq(6, 6, 'Carregador USB-C 45 W', 25, 7, 1),
  eq(7, 5, 'Mouse PS/2 antigo', 8, 8, 0, false),
];
export const responsaveis = [
  { id: 1, nome: 'Marina Souza', cargo: 'Professora', ativo: true },
  { id: 2, nome: 'Rafael Lima', cargo: 'Professor', ativo: true },
  { id: 3, nome: 'Coordenação', cargo: 'Coordenação', ativo: true },
];
const item = (id, emprestimoId, equipamentoId, quantidade) => ({ id, emprestimoId, equipamentoId, quantidade, equipamento: equipamentos[equipamentoId - 1] });
const loan = (id, solicitanteNome, responsavelId, status, dataRetirada, itens, extra = {}) => ({
  id, solicitanteNome, responsavelId, status, dataRetirada, dataDevolucao: null, observacao: null, createdAt: dataRetirada,
  responsavel: responsaveis[responsavelId - 1], itens, criadoPor: id % 2 ? { id: 1, nome: 'Admin Demo' } : { id: 2, nome: 'Editor Demo' }, ...extra,
});
export const emprestimos = [
  loan(101, 'Turma 2º B', 1, 'ABERTO', iso(7, 40), [{ ...item(1, 101, 2, 28), quantidadeDevolvida: 10 }, item(2, 101, 6, 4)]),
  loan(102, 'Aluno', 2, 'ABERTO', iso(8, 15), [item(3, 102, 1, 1)], { observacao: 'Tela com risco no canto' }),
  loan(103, 'Ana Beatriz Costa', 1, 'ABERTO', iso(9, 5), [item(4, 103, 3, 1), item(5, 103, 4, 1), item(6, 103, 5, 2), item(7, 103, 6, 1)], { dataPrevistaDevolucao: iso(15, 30) }),
  loan(109, 'Turma 3º A', 2, 'ABERTO', iso(10, 20), [item(20, 109, 1, 12), item(21, 109, 2, 18), item(22, 109, 3, 3), item(23, 109, 4, 2), item(24, 109, 5, 12), item(25, 109, 6, 12)], { observacao: 'Feira de ciências no pátio: devolver tudo até o fim da tarde.', dataPrevistaDevolucao: iso(17, 0) }),
  loan(104, 'Turma 1º A', 2, 'AGENDADO', iso(13, 30), [item(8, 104, 2, 15)], { dataAgendada: iso(13, 30), dataPrevistaDevolucao: iso(15, 10) }),
  loan(105, 'Aluno', 3, 'AGENDADO', iso(10, 0, 1), [item(9, 105, 3, 1), item(10, 105, 4, 1)], { dataAgendada: iso(10, 0, 1), dataPrevistaDevolucao: iso(11, 40, 1) }),
  loan(106, 'Turma 3º C', 1, 'AGENDADO', iso(7, 0), [item(11, 106, 1, 20)], { dataAgendada: iso(7, 0), dataPrevistaDevolucao: iso(9, 0) }),
  loan(107, 'Pedro Henrique Alves', 2, 'DEVOLVIDO', iso(9, 0, -1), [item(12, 107, 2, 1)], { dataDevolucao: iso(11, 30, -1) }),
  loan(108, 'Turma 2º A', 1, 'DEVOLVIDO', iso(13, 0, -1), [item(13, 107, 1, 25)], { dataDevolucao: iso(16, 0, -1) }),
  loan(110, 'Turma 1º C', 2, 'NAO_RETIRADO', iso(8, 0, -2), [item(14, 110, 2, 20)], { dataAgendada: iso(8, 0, -2), dataPrevistaDevolucao: iso(9, 40, -2), notaResolucao: 'Aula cancelada por falta de energia; professor avisou depois.' }),
];

// Controle: occurrences that agree with the stock above (QUEBRADO count = quantidadeQuebrada per model),
// cover every problem type and both authors, and include the edge cases the table must survive.
const admin = { id: 1, nome: 'Admin Demo' };
const editor = { id: 2, nome: 'Editor Demo' };
const oc = (id, equipamentoId, tipo, numero, problema, descricao, createdAt, criadoPor, extra = {}) => ({
  id, equipamentoId, tipo, status: 'ABERTO', numero, problema, descricao, createdAt, criadoPor,
  resolvidoEm: null, medidasTomadas: null, equipamento: equipamentos[equipamentoId - 1], ...extra,
});
const resolvida = (dias, medidasTomadas, resolvidoPor) => ({ status: 'RESOLVIDO', resolvidoEm: iso(15, 20, dias), medidasTomadas, resolvidoPor });
export const ocorrencias = [
  // Observação: notes that do not take the unit out of circulation.
  oc(1, 1, 'OBSERVACAO', 'NB-014', 'tela', 'Tela com risco no canto inferior direito. Não atrapalha o uso.', iso(8, 20), editor),
  oc(2, 2, 'OBSERVACAO', 'TB-031', 'carcaca', 'Capa de silicone rasgada na lateral.', iso(10, 5, -1), editor),
  oc(3, 4, 'OBSERVACAO', 'CX-02', 'audio', 'Volume máximo mais baixo que as outras caixas.', iso(14, 40, -3), admin),
  oc(4, 5, 'OBSERVACAO', null, 'outro', 'Mouse sem etiqueta de patrimônio: identificar e etiquetar na próxima conferência do estoque.', iso(9, 0, -6), admin),
  // Manutenção: reduces capacity, so kept to a few units of models that still have stock.
  oc(5, 1, 'MANUTENCAO', 'NB-007', 'teclado', 'Teclas A e S falhando. Enviado para a assistência técnica com previsão de retorno em 10 dias úteis; acompanhar pelo protocolo 48213.', iso(11, 10, -2), admin),
  oc(6, 2, 'MANUTENCAO', 'TB-012', 'bateria', 'Bateria descarrega em menos de uma hora.', iso(16, 0, -4), editor),
  oc(7, 2, 'MANUTENCAO', 'TB-044', 'touch', 'Toque não responde na faixa superior da tela.', iso(7, 50, -9), editor),
  // Quebrado: 2 notebooks, 3 tablets, 1 speaker, 1 charger, matching quantidadeQuebrada.
  oc(8, 1, 'QUEBRADO', 'NB-021', 'tela', 'Tela trincada após queda da mesa.', iso(13, 15, -1), editor),
  oc(9, 1, 'QUEBRADO', 'NB-033', 'outro', 'Não liga. Fonte testada em outro notebook e funciona.', iso(9, 30, -12), admin),
  oc(10, 2, 'QUEBRADO', 'TB-005', 'tela', 'Tela quebrada.', iso(10, 45, -5), editor),
  oc(11, 2, 'QUEBRADO', 'TB-019', 'botao', 'Botão de ligar afundado, não volta.', iso(15, 5, -8), editor),
  oc(12, 2, 'QUEBRADO', 'TB-058', 'carcaca', 'Carcaça empenada, tela descolando.', iso(8, 10, -20), admin),
  oc(13, 4, 'QUEBRADO', 'CX-05', 'audio', 'Sem som em nenhum volume.', iso(12, 0, -15), admin),
  oc(14, 6, 'QUEBRADO', 'CR-09', 'cabo', 'Cabo partido rente ao conector.', iso(11, 25, -3), editor),
  // Resolvidos: closed history with the action taken and who closed it.
  oc(19, 2, 'QUEBRADO', 'TB-040', 'tela', 'Não acende depois da troca da tela.', iso(13, 10, -7), editor, { ...resolvida(-1, 'Orçamento maior que o preço de um novo.', admin), desfecho: 'BAIXA', emprestimo: { id: 107, solicitanteNome: 'Pedro Henrique Alves', responsavel: { id: 2, nome: 'Rafael Lima' } } }),
  oc(15, 1, 'MANUTENCAO', 'NB-002', 'bateria', 'Bateria estufada.', iso(9, 0, -30), admin, resolvida(-22, 'Bateria trocada pela assistência técnica (garantia).', admin)),
  oc(16, 2, 'QUEBRADO', 'TB-027', 'tela', 'Tela trincada.', iso(14, 0, -25), editor, resolvida(-11, 'Tela substituída. Custo pago pela escola.', admin)),
  oc(17, 3, 'MANUTENCAO', 'PJ-01', 'outro', 'Imagem amarelada.', iso(10, 30, -18), editor, resolvida(-16, 'Filtro de ar limpo; cor normalizada.', editor)),
  oc(18, 6, 'OBSERVACAO', 'CR-03', 'cabo', 'Cabo com mau contato.', iso(8, 45, -10), editor, resolvida(-2, 'Cabo trocado por um novo do estoque.', admin)),
];

let ADMIN = false;
export const usuarios = [];
// Teacher account (ADMIN === 'professor'): Marina Souza, linked to responsável 1. The API masks everyone else's loans.
const PROFESSOR = { id: 3, nome: 'Marina Souza', login: 'marina.souza', nivelAcesso: 'EDITOR', responsavelId: 1, senhaAlteradaEm: relogio().toISOString() };
const mascarar = (e) => (ADMIN !== 'professor' || e.responsavelId === PROFESSOR.responsavelId ? e : {
  ...e, solicitanteNome: 'Convidado', responsavelId: null, responsavel: null, observacao: null, notaResolucao: null, criadoPor: undefined,
  dataPrevistaDevolucao: e.status === 'ABERTO' && e.dataPrevistaDevolucao && Date.parse(e.dataPrevistaDevolucao) < relogio().getTime() ? null : e.dataPrevistaDevolucao,
});
const CONTAS = [
  { id: 1, nome: 'Admin Demo', login: 'admin.demo', nivelAcesso: 'ADMINISTRADOR', ativo: true, responsavelId: null, responsavel: null },
  { id: 2, nome: 'Editor Demo', login: 'editor.demo', nivelAcesso: 'EDITOR', ativo: true, responsavelId: null, responsavel: null },
  { ...PROFESSOR, ativo: true, responsavel: { id: 1, nome: 'Marina Souza' } },
  { id: 4, nome: 'Rafael Lima', login: 'rafael.lima@escola.example', nivelAcesso: 'EDITOR', ativo: true, responsavelId: 2, responsavel: { id: 2, nome: 'Rafael Lima' }, convitePendente: true },
];
const aud = (id, horas, ator, acao, entidade, entidadeId, campos, detalhes = null) => ({ id, criadoEm: new Date(relogio().getTime() - horas * 3_600_000).toISOString(), ator, acao, entidade, entidadeId, campos, detalhes });
const auditoria = [
  aud(40, 0.2, admin, 'UPDATE', 'Emprestimo', 101, ['itens'], { antes: { itens: [{ equipamentoId: 2, quantidade: 30 }] }, depois: { itens: [{ equipamentoId: 2, quantidade: 28 }, { equipamentoId: 6, quantidade: 4 }] } }),
  aud(39, 1, editor, 'RETURN', 'Emprestimo', 108, ['status'], { antes: { status: 'ABERTO' }, depois: { status: 'DEVOLVIDO' } }),
  aud(38, 3, admin, 'WRITE_OFF', 'Equipamento', 2, ['quantidadeTotal'], { antes: { quantidadeTotal: 61 }, depois: { quantidadeTotal: 60 } }),
  aud(37, 20, admin, 'UPDATE', 'Equipamento', 1, ['quantidadeTotal'], { antes: { quantidadeTotal: 38 }, depois: { quantidadeTotal: 40 } }),
  aud(36, 22, admin, 'INVITE', 'Usuario', 4, []),
  aud(35, 23, admin, 'CREATE', 'Usuario', 4, ['nome', 'login', 'nivelAcesso', 'responsavelId']),
  aud(34, 26, editor, 'CREATE', 'Emprestimo', 107, ['itens'], { depois: { itens: [{ equipamentoId: 2, quantidade: 1 }] } }),
  aud(33, 30, editor, 'UPDATE', 'Emprestimo', 105, ['dataAgendada', 'dataPrevistaDevolucao'], { antes: { dataAgendada: iso(8, 0, 1), dataPrevistaDevolucao: iso(9, 40, 1) }, depois: { dataAgendada: iso(10, 0, 1), dataPrevistaDevolucao: iso(11, 40, 1) } }),
  aud(32, 49, admin, 'UPDATE', 'Responsavel', 3, ['ativo'], { antes: { ativo: false }, depois: { ativo: true } }),
  aud(31, 52, admin, 'DELETE', 'Emprestimo', 90, []),
  aud(30, 70, admin, 'PASSWORD_CHANGE', 'Usuario', 1, []),
];
const NOMES_AUDITORIA = { Emprestimo: { 101: 'Turma 2º B', 105: 'Aluno', 107: 'Pedro Henrique Alves', 108: 'Turma 2º A' }, Ocorrencia: { 19: 'Positivo T2072D · TB-040' },
  Equipamento: { 1: 'Positivo Master N3150', 2: 'Positivo T2072D', 6: 'Carregador USB-C 45 W' }, Categoria: {}, Responsavel: { 1: 'Marina Souza', 2: 'Rafael Lima', 3: 'Coordenação' }, Usuario: { 1: 'Admin Demo', 4: 'Rafael Lima' } };
const RELATORIO = {
  totais: { emprestimos: 48, unidades: 612, emUso: 4, atrasos: 5, naoRetirados: 2, mediaMinutos: 96 },
  ocorrencias: { observacoes: 4, manutencoes: 5, quebrados: 7, baixas: 1 },
  porModelo: [[2, 21, 380, 6, 1], [1, 14, 160, 4, 0], [5, 6, 40, 0, 0], [6, 4, 22, 1, 0], [4, 2, 6, 1, 0], [3, 1, 4, 0, 0]].map(([id, e, u, p, b]) =>
    ({ equipamentoId: id, modelo: equipamentos[id - 1].modelo, categoria: equipamentos[id - 1].categoria.nome, emprestimos: e, unidades: u, problemas: p, baixas: b })),
  porResponsavel: [{ responsavelId: 1, nome: 'Marina Souza', emprestimos: 26, unidades: 340, atrasos: 1 }, { responsavelId: 2, nome: 'Rafael Lima', emprestimos: 18, unidades: 244, atrasos: 4 }, { responsavelId: 3, nome: 'Coordenação', emprestimos: 4, unidades: 28, atrasos: 0 }],
  porHora: [[7, 12], [8, 9], [9, 6], [10, 5], [13, 8], [14, 4], [15, 3], [19, 1]].map(([hora, n]) => ({ hora, emprestimos: n })),
};
const GRADE = { fuso: 'America/Sao_Paulo', turnos: [
  { id: 'manha', aulas: [['07:00', '07:50'], ['07:50', '08:40'], ['08:40', '09:30'], ['09:30', '10:20'], ['10:40', '11:30'], ['11:30', '12:20']].map(([inicio, fim]) => ({ inicio, fim })) },
  { id: 'tarde', aulas: [['13:00', '13:50'], ['13:50', '14:40'], ['14:40', '15:30'], ['15:30', '16:20'], ['16:40', '17:30'], ['17:30', '18:20']].map(([inicio, fim]) => ({ inicio, fim })) },
  { id: 'noite', aulas: [['19:00', '19:50'], ['19:50', '20:40'], ['21:00', '21:50'], ['21:50', '22:40']].map(([inicio, fim]) => ({ inicio, fim })) }] };
// Mutations, so the review browser can show the action feedback (return, pick-up, new record, resolve, delete).
function mutar(method, path, dados = {}) {
  let m;
  if (method === 'POST' && path === '/auth/login') {
    if (dados.password !== 'senha-demo') return { status: 401, json: { error: 'backend.auth.credenciais_invalidas' } };
    ADMIN = true; return { status: 200, json: { user: body('/auth/me', '').json } };
  }
  if (method === 'POST' && path === '/auth/logout') { ADMIN = false; return { status: 204, json: null }; }
  const agoraIso = relogio().toISOString();
  const novaOcorrencia = (equipamentoId, tipo, numero, problema, descricao, extra = {}) => {
    const novo = oc(Math.max(...ocorrencias.map((x) => x.id)) + 1, Number(equipamentoId), tipo, numero ?? null, problema, descricao, agoraIso, admin, extra);
    ocorrencias.push(novo); return novo;
  };
  if (method === 'PATCH' && (m = path.match(/^\/emprestimos\/(\d+)\/devolver$/))) {
    const e = emprestimos.find((x) => x.id === Number(m[1])); if (!e) return { status: 404, json: {} };
    if (e.status !== 'ABERTO') return { status: 409, json: { error: 'backend.emprestimos.ja_devolvido' } };
    const pend = (it) => it.quantidade - (it.quantidadeDevolvida || 0);
    const agora = [];
    const abertas = (dados.problemas ?? []).map((p) => ({ ...novaOcorrencia(p.equipamentoId, p.tipo, p.numero, p.problema, p.descricao,
      { emprestimo: { id: e.id, solicitanteNome: e.solicitanteNome, responsavel: e.responsavel } }), agendamentosAfetados: [] }));
    if (dados.itens?.length) {
      for (const pedido of dados.itens) {
        let resta = pedido.quantidade;
        for (const it of e.itens.filter((x) => x.equipamentoId === Number(pedido.equipamentoId))) {
          const parte = Math.min(resta, pend(it)); if (parte <= 0) continue;
          it.quantidadeDevolvida = (it.quantidadeDevolvida || 0) + parte; resta -= parte;
        }
        agora.push({ equipamentoId: Number(pedido.equipamentoId), quantidade: pedido.quantidade - resta });
      }
      if (e.itens.some((it) => pend(it) > 0)) return { status: 200, json: { ...e, devolvidosAgora: agora, ocorrencias: abertas } };
    } else {
      e.itens.forEach((it) => { if (pend(it) > 0) agora.push({ equipamentoId: it.equipamentoId, quantidade: pend(it) }); });
    }
    e.itens.forEach((it) => { it.quantidadeDevolvida = it.quantidade; });
    Object.assign(e, { status: 'DEVOLVIDO', dataDevolucao: dados.dataDevolucao || agoraIso }); return { status: 200, json: { ...e, devolvidosAgora: agora, ocorrencias: abertas } };
  }
  if (method === 'PATCH' && (m = path.match(/^\/emprestimos\/(\d+)\/reabrir$/))) {
    const e = emprestimos.find((x) => x.id === Number(m[1])); if (!e) return { status: 404, json: {} };
    if (dados.itens?.length) {
      for (const pedido of dados.itens) {
        let resta = pedido.quantidade;
        for (const it of e.itens.filter((x) => x.equipamentoId === Number(pedido.equipamentoId))) {
          const parte = Math.min(resta, it.quantidadeDevolvida || 0); it.quantidadeDevolvida = (it.quantidadeDevolvida || 0) - parte; resta -= parte;
        }
      }
    } else e.itens.forEach((it) => { it.quantidadeDevolvida = 0; });
    Object.assign(e, { status: 'ABERTO', dataDevolucao: null }); return { status: 200, json: e };
  }
  if (method === 'PATCH' && (m = path.match(/^\/emprestimos\/(\d+)\/dados$/))) {
    const e = emprestimos.find((x) => x.id === Number(m[1])); if (!e) return { status: 404, json: {} };
    Object.assign(e, dados, dados.responsavelId ? { responsavel: responsaveis.find((r) => r.id === dados.responsavelId) } : {});
    return { status: 200, json: e };
  }
  if (method === 'PATCH' && (m = path.match(/^\/emprestimos\/(\d+)\/agendamento$/))) {
    const e = emprestimos.find((x) => x.id === Number(m[1])); if (!e) return { status: 404, json: {} };
    Object.assign(e, { dataRetirada: dados.dataRetirada, dataAgendada: dados.dataRetirada, dataPrevistaDevolucao: dados.dataPrevistaDevolucao,
      itens: dados.itens.map((it, n) => item(9000 + n, e.id, Number(it.equipamentoId), it.quantidade)) });
    return { status: 200, json: e };
  }
  if (method === 'PATCH' && (m = path.match(/^\/ocorrencias\/(\d+)$/))) {
    const o = ocorrencias.find((x) => x.id === Number(m[1])); if (!o) return { status: 404, json: {} };
    Object.assign(o, dados); return { status: 200, json: { ...o, agendamentosAfetados: [] } };
  }
  if (method === 'POST' && path === '/usuarios') {
    const novo = { id: Math.max(...usuarios.map((x) => x.id)) + 1, responsavelId: null, ativo: true, ...dados, convitePendente: !dados.senha };
    novo.responsavel = responsaveis.find((r) => r.id === novo.responsavelId) ?? null;
    usuarios.push(novo); return { status: 201, json: { ...novo, senha: undefined, conviteEnviado: !dados.senha } };
  }
  if (method === 'POST' && path === '/usuarios/lote') {
    return { status: 201, json: { resultado: dados.pessoas.map(({ nome, login }) => {
      if (usuarios.some((x) => x.login === login)) return { nome, login, usuarioId: null, conviteEnviado: false, erro: 'backend.geral.registro_duplicado' };
      const id = Math.max(...usuarios.map((x) => x.id)) + 1;
      usuarios.push({ id, nome, login, nivelAcesso: 'EDITOR', ativo: true, responsavelId: 100 + id, responsavel: { id: 100 + id, nome }, convitePendente: true });
      return { nome, login, usuarioId: id, conviteEnviado: true, erro: null };
    }) } };
  }
  if (method === 'POST' && /^\/usuarios\/\d+\/convite$/.test(path)) return { status: 200, json: { conviteEnviado: true } };
  if (method === 'PATCH' && (m = path.match(/^\/responsaveis\/(\d+)$/))) {
    const r = responsaveis.find((x) => x.id === Number(m[1])); if (!r) return { status: 404, json: {} };
    if (dados.ativo === false && emprestimos.some((l) => (l.status === 'ABERTO' || l.status === 'AGENDADO') && l.responsavelId === r.id))
      return { status: 409, json: { erro: 'backend.responsaveis.desativar_em_uso' } };
    Object.assign(r, dados); const conta = usuarios.find((x) => x.responsavelId === r.id);
    return { status: 200, json: { ...r, usuario: conta ? { id: conta.id, nome: conta.nome, ativo: conta.ativo } : null } };
  }
  if (method === 'PATCH' && (m = path.match(/^\/emprestimos\/(\d+)\/prazo$/))) {
    const e = emprestimos.find((x) => x.id === Number(m[1])); if (!e) return { status: 404, json: {} };
    e.dataPrevistaDevolucao = dados.dataPrevistaDevolucao; return { status: 200, json: e };
  }
  if (method === 'PATCH' && (m = path.match(/^\/emprestimos\/(\d+)\/confirmar-retirada$/))) {
    const e = emprestimos.find((x) => x.id === Number(m[1])); if (!e) return { status: 404, json: {} };
    Object.assign(e, { status: 'ABERTO', dataRetirada: agoraIso }); return { status: 200, json: e };
  }
  if (method === 'PATCH' && (m = path.match(/^\/emprestimos\/(\d+)\/resolver-expirado$/))) {
    const e = emprestimos.find((x) => x.id === Number(m[1])); if (!e) return { status: 404, json: {} };
    if (dados.resolucao === 'NAO_RETIRADO') Object.assign(e, { status: 'NAO_RETIRADO', notaResolucao: dados.nota });
    else Object.assign(e, { status: 'ABERTO', dataRetirada: dados.dataRetirada, notaResolucao: dados.nota });
    return { status: 200, json: e };
  }
  if (method === 'PATCH' && (m = path.match(/^\/equipamentos\/(\d+)$/))) {
    const e = equipamentos.find((x) => x.id === Number(m[1])); if (!e) return { status: 404, json: {} };
    const norm = (v) => String(v).trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');
    if (dados.modelo && equipamentos.some((x) => x.id !== e.id && x.categoriaId === e.categoriaId && norm(x.modelo) === norm(dados.modelo)))
      return { status: 409, json: { erro: 'backend.equipamentos.modelo_duplicado' } };
    if (dados.ativo === false && emprestimos.some((l) => (l.status === 'ABERTO' || l.status === 'AGENDADO') && l.itens.some((it) => it.equipamentoId === e.id)))
      return { status: 409, json: { erro: 'backend.equipamentos.desativar_em_uso' } };
    if (dados.modelo) e.modelo = dados.modelo;
    if (dados.ativo !== undefined) e.ativo = dados.ativo;
    if (dados.quantidadeTotal !== undefined) { e.quantidadeDisponivel += dados.quantidadeTotal - e.quantidadeTotal; e.quantidadeTotal = dados.quantidadeTotal; }
    return { status: 200, json: e };
  }
  if (method === 'PATCH' && (m = path.match(/^\/categorias\/(\d+)$/))) {
    const c = categorias.find((x) => x.id === Number(m[1])); if (!c) return { status: 404, json: {} };
    if (dados.ativo === false && equipamentos.some((x) => x.categoriaId === c.id && x.ativo !== false))
      return { status: 409, json: { erro: 'backend.categorias.desativar_com_equipamentos' } };
    if (dados.nome) c.nome = dados.nome;
    if (dados.ativo !== undefined) c.ativo = dados.ativo;
    return { status: 200, json: c };
  }
  if (method === 'DELETE' && (m = path.match(/^\/emprestimos\/(\d+)$/))) {
    const i = emprestimos.findIndex((x) => x.id === Number(m[1])); if (i >= 0) emprestimos.splice(i, 1); return { status: 204, json: null };
  }
  if (method === 'POST' && path === '/emprestimos') {
    const id = Math.max(...emprestimos.map((x) => x.id)) + 1;
    const futuro = dados.dataRetirada && new Date(dados.dataRetirada) > relogio();
    const itens = (dados.itens || []).map((it, n) => item(1000 + id * 10 + n, id, Number(it.equipamentoId), it.quantidade));
    const novo = loan(id, dados.solicitanteNome || 'Aluno', Number(dados.responsavelId) || 1, futuro ? 'AGENDADO' : 'ABERTO', dados.dataRetirada || agoraIso, itens,
      { observacao: dados.observacao || null, dataPrevistaDevolucao: dados.dataPrevistaDevolucao ?? null, ...(futuro ? { dataAgendada: dados.dataRetirada } : {}) });
    novo.criadoPor = { id: 1, nome: 'Admin Demo' }; emprestimos.push(novo); return { status: 201, json: novo };
  }
  if (method === 'PATCH' && (m = path.match(/^\/ocorrencias\/(\d+)\/resolver$/))) {
    const o = ocorrencias.find((x) => x.id === Number(m[1])); if (!o) return { status: 404, json: {} };
    Object.assign(o, { status: 'RESOLVIDO', resolvidoEm: agoraIso, medidasTomadas: dados.medidasTomadas, desfecho: dados.desfecho ?? 'CONSERTADO', resolvidoPor: admin }); return { status: 200, json: o };
  }
  if (method === 'DELETE' && (m = path.match(/^\/ocorrencias\/(\d+)$/))) {
    const i = ocorrencias.findIndex((x) => x.id === Number(m[1])); if (i >= 0) ocorrencias.splice(i, 1); return { status: 204, json: null };
  }
  if (method === 'POST' && path === '/ocorrencias') {
    const numeros = dados.numeros && dados.numeros.length ? dados.numeros : [null];
    const criadas = numeros.map((numero) => novaOcorrencia(dados.equipamentoId, dados.tipo, numero, dados.problema, dados.descricao));
    return { status: 201, json: criadas };
  }
  return null;
}
/** Saved counts; `estoqueMudou` makes the next save find another quantity on the shelf (someone lent meanwhile). */
const conferenciasIniciais = () => [
  { id: 2, criadoEm: iso(16, 30, -7), criadoPor: editor, itens: [
    { equipamentoId: 5, modelo: 'Logitech M90', categoria: 'Mouse', esperado: 16, contado: 16, totalAntes: null, totalDepois: null },
    { equipamentoId: 2, modelo: 'Positivo T2072D', categoria: 'Tablet', esperado: 21, contado: 19, totalAntes: 62, totalDepois: 60 }] },
  { id: 1, criadoEm: iso(9, 10, -40), criadoPor: admin, itens: [{ equipamentoId: 4, modelo: 'JBL Go 3', categoria: 'Caixa de som', esperado: 2, contado: 2, totalAntes: null, totalDepois: null }] },
];
let conferencias = conferenciasIniciais();
let grade = null;
export const simulado = { estoqueMudou: null, reservasForaDaGrade: 0 };
const gradeEditavel = () => ({ turnos: grade ?? GRADE.turnos, padrao: GRADE.turnos, atualizadoEm: grade && relogio().toISOString(), atualizadoPor: grade && admin });
function operacao(method, path, dados) {
  if (path === '/grade-horaria') {
    if (method === 'PUT') {
      if (simulado.reservasForaDaGrade && !dados.confirmar) return { status: 409, json: { erro: 'backend.grade.reservas_fora_da_grade', reservas: simulado.reservasForaDaGrade } };
      grade = dados.turnos;
    }
    return { status: 200, json: gradeEditavel() };
  }
  if (path !== '/conferencias') return null;
  if (method === 'GET') return { status: 200, json: { itens: conferencias, proximoCursor: null } };
  if (simulado.estoqueMudou) { equipamentos.find((e) => e.id === simulado.estoqueMudou).quantidadeDisponivel -= 1; simulado.estoqueMudou = null; }
  const de = (id) => equipamentos.find((e) => e.id === id);
  const mudaram = dados.itens.filter((i) => de(i.equipamentoId).quantidadeDisponivel !== i.esperado).map((i) => ({ equipamentoId: i.equipamentoId, disponivel: de(i.equipamentoId).quantidadeDisponivel }));
  if (mudaram.length) return { status: 409, json: { erro: 'backend.conferencias.estoque_mudou', itens: mudaram } };
  const itens = dados.itens.map(({ equipamentoId, esperado, contado, corrigir }) => {
    const e = de(equipamentoId); const totalAntes = e.quantidadeTotal;
    if (corrigir) { e.quantidadeTotal += contado - esperado; e.quantidadeDisponivel = contado; }
    return { equipamentoId, modelo: e.modelo, categoria: e.categoria.nome, esperado, contado, totalAntes: corrigir ? totalAntes : null, totalDepois: corrigir ? e.quantidadeTotal : null };
  });
  conferencias = [{ id: conferencias[0].id + 1, criadoEm: relogio().toISOString(), criadoPor: admin, itens }, ...conferencias];
  return { status: 201, json: conferencias[0] };
}
function body(path, search) {
  // The app calibrates its clock from /sync/estado (serverClock.registrarAmostra).
  if (path === '/sync/estado') return { status: 200, json: { serverTime: relogio().toISOString(), cursor: '0', entidades: [] } };
  if (path === '/ready' || path === '/health') return { status: 200, json: { status: 'ok' } };
  if (path === '/auth/session-capabilities') return { status: 200, json: { cookieSession: true, passwordRecovery: false, pushNotifications: false, gradeHoraria: { ...GRADE, turnos: grade ?? GRADE.turnos } } };
  if (path === '/auth/me' && ADMIN === 'professor') return { status: 200, json: PROFESSOR };
  if (path === '/auth/me' && ADMIN === 'editor') return { status: 200, json: { id: 2, nome: 'Editor Demo', login: 'editor.demo', nivelAcesso: 'EDITOR', senhaAlteradaEm: relogio().toISOString() } };
  if (path === '/auth/me') return ADMIN
    ? { status: 200, json: { id: 1, nome: 'Admin Demo', login: 'admin.demo', nivelAcesso: 'ADMINISTRADOR', senhaAlteradaEm: relogio().toISOString() } }
    : { status: 401, json: { message: 'unauthenticated' } };
  if (path === '/usuarios') return { status: 200, json: usuarios };
  if (path === '/auditoria') {
    const p = new URLSearchParams(search);
    const itens = auditoria.filter((a) => (!p.get('entidade') || a.entidade === p.get('entidade')) && (!p.get('ator') || a.ator.id === Number(p.get('ator'))));
    const inicio = p.get('cursor') ? itens.findIndex((a) => a.id < Number(p.get('cursor'))) : 0;
    const pagina = itens.slice(inicio, inicio + 8);
    return { status: 200, json: { itens: pagina, proximoCursor: inicio + 8 < itens.length ? pagina.at(-1).id : null, nomes: NOMES_AUDITORIA } };
  }
  if (path === '/relatorios/uso') return { status: 200, json: { de: new URLSearchParams(search).get('de'), ate: new URLSearchParams(search).get('ate'), ...RELATORIO } };
  if (path === '/equipamentos') return { status: 200, json: equipamentos };
  if (path === '/categorias') return { status: 200, json: categorias };
  if (path === '/responsaveis') return { status: 200, json: ADMIN === 'professor' ? responsaveis.filter((r) => r.id === PROFESSOR.responsavelId) : responsaveis };
  if (path === '/ocorrencias') return { status: 200, json: ocorrencias };
  if (path.startsWith('/emprestimos')) {
    const p = new URLSearchParams(search); const st = p.get('status');
    let items = emprestimos;
    if (st === 'ATIVO') items = emprestimos.filter((e) => e.status !== 'DEVOLVIDO');
    else if (st) items = emprestimos.filter((e) => e.status === st);
    // Like the API: the paginated history comes in dataRetirada desc, id desc.
    const desc = (e) => Date.parse(e.dataRetirada ?? e.dataAgendada ?? 0) || 0;
    const paginado = p.has('paginado') || p.has('limit') || p.has('cursor');
    if (paginado) items = [...items].sort((a, b) => (desc(b) - desc(a)) || (b.id - a.id));
    items = items.map(mascarar);
    return { status: 200, json: paginado ? { items, nextCursor: null, limit: 50 } : items };
  }
  return { status: 200, json: [] };
}

/** Mutations edit the sample data in place; every page starts again from the original copy. */
const ORIGINAL = structuredClone({ categorias, equipamentos, responsaveis, emprestimos, ocorrencias });
function reiniciarDados() {
  const copia = structuredClone(ORIGINAL);
  categorias.splice(0, Infinity, ...copia.categorias);
  equipamentos.splice(0, Infinity, ...copia.equipamentos);
  responsaveis.splice(0, Infinity, ...copia.responsaveis);
  emprestimos.splice(0, Infinity, ...copia.emprestimos);
  ocorrencias.splice(0, Infinity, ...copia.ocorrencias);
  usuarios.splice(0, Infinity, ...structuredClone(CONTAS));
  conferencias = conferenciasIniciais();
  grade = null;
  Object.assign(simulado, { estoqueMudou: null, reservasForaDaGrade: 0 });
}

/** perfil: false (guest), true (administrator), 'editor' or 'professor' (editor linked to a responsible person). */
export async function mockApi(page, perfil = false) {
  ADMIN = perfil;
  reiniciarDados();
  await page.route('http://localhost:3000/**', async (route) => {
    const req = route.request(); const u = new URL(req.url());
    const headers = { 'access-control-allow-origin': req.headers().origin ?? '*', 'access-control-allow-credentials': 'true',
      'access-control-allow-headers': req.headers()['access-control-request-headers'] ?? '*', 'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS', 'content-type': 'application/json', date: relogio().toUTCString() };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    let dados = {}; try { dados = req.postDataJSON() || {}; } catch { /* no body */ }
    const r = operacao(req.method(), u.pathname, dados) || (req.method() !== 'GET' && mutar(req.method(), u.pathname, dados)) || body(u.pathname, u.search);
    return route.fulfill({ status: r.status, headers, body: r.status === 204 ? '' : JSON.stringify(r.json) });
  });
}
