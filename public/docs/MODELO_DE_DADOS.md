# Modelo de Dados do eduAssets

Descrevo aqui as tabelas, as regras e os limites do banco. Uso PostgreSQL com Prisma. Os campos escalares são não nulos, salvo quando o tipo do schema termina em `?`; os campos de relação abaixo são relações do Prisma, não colunas persistidas.

## Entidades e campos

### Categoria

| Campo | Tipo | Nulo? | Padrão / constraint |
|---|---|---:|---|
| `id` | `Int` | Não | Chave primária; `autoincrement()` |
| `nome` | `String` | Não | `@unique` |
| `ativo` | `Boolean` | Não | `@default(true)`; categoria inativa não recebe equipamento novo; só pode ser desativada sem equipamento ativo |
| `equipamentos` | `Equipamento[]` | Não | Relação Prisma, 1:N |
| `criadoPorId` | `Int` | Sim | Escalar de chave estrangeira para `Usuario.id`; `ON DELETE SET NULL` |
| `criadoPor` | `Usuario` | Sim | Relação Prisma, N:1 |

### Equipamento

| Campo | Tipo | Nulo? | Padrão / constraint |
|---|---|---:|---|
| `id` | `Int` | Não | Chave primária; `autoincrement()` |
| `categoriaId` | `Int` | Não | Escalar de chave estrangeira para `Categoria.id` |
| `modelo` | `String` | Não | — |
| `quantidadeTotal` | `Int` | Não | — |
| `quantidadeDisponivel` | `Int` | Não | — |
| `quantidadeQuebrada` | `Int` | Não | `@default(0)` |
| `ativo` | `Boolean` | Não | `@default(true)`; equipamento inativo continua no histórico e nas exportações, mas não pode ser emprestado nem agendado |
| `createdAt` | `DateTime` | Não | `@default(now())` |
| `updatedAt` | `DateTime` | Não | Comportamento Prisma `@updatedAt` |
| `categoria` | `Categoria` | Não | Relação Prisma, N:1 |
| `itensEmprestimo` | `ItemEmprestimo[]` | Não | Relação Prisma, 1:N |
| `ocorrencias` | `Ocorrencia[]` | Não | Relação Prisma, 1:N |
| `criadoPorId` | `Int` | Sim | Escalar de chave estrangeira para `Usuario.id`; `ON DELETE SET NULL` |
| `atualizadoPorId` | `Int` | Sim | Escalar de chave estrangeira para `Usuario.id`; `ON DELETE SET NULL` |
| `criadoPor` | `Usuario` | Sim | Relação Prisma, N:1 |
| `atualizadoPor` | `Usuario` | Sim | Relação Prisma, N:1 |

### Responsavel

| Campo | Tipo | Nulo? | Padrão / constraint |
|---|---|---:|---|
| `id` | `Int` | Não | Chave primária; `autoincrement()` |
| `nome` | `String` | Não | — |
| `cargo` | `String` | Não | — |
| `ativo` | `Boolean` | Não | `@default(true)`; responsáveis inativos não aparecem em `GET /responsaveis` (exceto para admin com `incluirInativos=true`) nem podem receber novos empréstimos |
| `emprestimos` | `Emprestimo[]` | Não | Relação Prisma, 1:N |
| `usuario` | `Usuario` | Sim | Relação Prisma, 1:1 (conta de professor ligada a este responsável) |
| `criadoPorId` | `Int` | Sim | Escalar de chave estrangeira para `Usuario.id`; `ON DELETE SET NULL` |
| `criadoPor` | `Usuario` | Sim | Relação Prisma, N:1 |

`Responsavel` é uma entidade de domínio referenciada pelos empréstimos. O schema não lhe atribui nível de acesso ao sistema; o acesso é representado separadamente por `Usuario`. A migration `20261114100000_loan_history_filters_responsavel_active` (aditiva) adiciona `Responsavel.ativo` (padrão `true`, então os registros existentes continuam ativos) e o índice `Emprestimo(dataRetirada, id)`.

### Usuario

| Campo | Tipo | Nulo? | Padrão / constraint |
|---|---|---:|---|
| `id` | `Int` | Não | Chave primária; `autoincrement()` |
| `nome` | `String` | Não | — |
| `login` | `String` | Não | `@unique` |
| `passwordHash` | `String` | Não | — |
| `nivelAcesso` | `NivelAcesso` | Não | Sem padrão no schema |
| `sessionVersion` | `Int` | Não | `@default(0)`; incrementado em "sair de todos os aparelhos" e troca ou redefinição de senha, para revogar JWTs anteriores |
| `rfidTokenHash` | `String` | Sim | `@unique`; `null` quando não há cartão provisionado |
| `convitePendente` | `Boolean` | Não | `@default(false)`; conta criada por convite que ainda não escolheu a senha |
| `responsavelId` | `Int` | Sim | `@unique`; chave estrangeira para `Responsavel.id`, `ON DELETE SET NULL`. Preenchido, com `nivelAcesso` `EDITOR`, define uma conta de professor |
| `responsavel` | `Responsavel` | Sim | Relação Prisma, 1:1 |
| `createdAt` | `DateTime` | Não | `@default(now())` |
| `pushSubscriptions` | `PushSubscription[]` | Não | Relação Prisma, 1:N |

`Usuario` é referenciado pelos campos de autoria das entidades de domínio (`criadoPorId`, `atualizadoPorId`, `devolvidoPorId`, `resolvidoPorId`), todos anuláveis; a relação `pushSubscriptions` liga o usuário às inscrições de notificação push. A migration aditiva `20261216120000_teacher_accounts` adiciona `Usuario.responsavelId` (anulável), o índice único `Usuario_responsavelId_key` e a FK para `Responsavel.id`; contas existentes ficam sem vínculo e mantêm o comportamento anterior.

### Emprestimo

| Campo | Tipo | Nulo? | Padrão / constraint |
|---|---|---:|---|
| `id` | `Int` | Não | Chave primária; `autoincrement()` |
| `solicitanteNome` | `String` | Não | — |
| `responsavelId` | `Int` | Não | Escalar de chave estrangeira para `Responsavel.id` |
| `status` | `StatusEmprestimo` | Não | `@default(ABERTO)` |
| `dataRetirada` | `DateTime` | Não | Sem padrão no schema; enquanto `AGENDADO`, igual a `dataAgendada`; após a confirmação da retirada, a hora real |
| `dataAgendada` | `DateTime` | Sim | Início agendado da retirada; preenchido em agendamentos e mantido após a confirmação. Índice composto `(status, dataAgendada)` |
| `dataPrevistaDevolucao` | `DateTime` | Sim | Devolução prevista, que também é o fim da janela reservada. CHECK: `NULL` ou posterior a `dataRetirada`; `AGENDADO` exige preenchimento |
| `dataDevolucao` | `DateTime` | Sim | — |
| `observacao` | `String` | Sim | — |
| `notaResolucao` | `String` | Sim | Nota obrigatória ao resolver um agendamento expirado (`PATCH /emprestimos/:id/resolver-expirado`) |
| `anonimizadoEm` | `DateTime` | Sim | Quando o nome do solicitante e os textos foram apagados pela retenção |
| `createdAt` | `DateTime` | Não | `@default(now())` |
| `responsavel` | `Responsavel` | Não | Relação Prisma, N:1 |
| `itens` | `ItemEmprestimo[]` | Não | Relação Prisma, 1:N |
| `criadoPorId` | `Int` | Sim | Escalar de chave estrangeira para `Usuario.id`; `ON DELETE SET NULL` |
| `atualizadoPorId` | `Int` | Sim | Escalar de chave estrangeira para `Usuario.id`; `ON DELETE SET NULL` |
| `atualizadoEm` | `DateTime` | Sim | Data da última alteração |
| `devolvidoPorId` | `Int` | Sim | Escalar de chave estrangeira para `Usuario.id`; `ON DELETE SET NULL` |
| `criadoPor` | `Usuario` | Sim | Relação Prisma, N:1 |
| `atualizadoPor` | `Usuario` | Sim | Relação Prisma, N:1 |
| `devolvidoPor` | `Usuario` | Sim | Relação Prisma, N:1 |
| `ocorrencias` | `Ocorrencia[]` | Não | Relação Prisma, 1:N (unidades devolvidas com problema) |

### ItemEmprestimo

| Campo | Tipo | Nulo? | Padrão / constraint |
|---|---|---:|---|
| `id` | `Int` | Não | Chave primária; `autoincrement()` |
| `emprestimoId` | `Int` | Não | Escalar de chave estrangeira para `Emprestimo.id` |
| `equipamentoId` | `Int` | Não | Escalar de chave estrangeira para `Equipamento.id` |
| `quantidade` | `Int` | Não | — |
| `quantidadeDevolvida` | `Int` | Não | `0`; unidades que já voltaram (devolução parcial); `CHECK` entre `0` e `quantidade` |
| `emprestimo` | `Emprestimo` | Não | Relação Prisma, N:1 |
| `equipamento` | `Equipamento` | Não | Relação Prisma, N:1 |

`ItemEmprestimo` é a entidade de associação entre um empréstimo e um equipamento. O schema não declara constraint de unicidade composta para `(emprestimoId, equipamentoId)`.

### Ocorrencia

| Campo | Tipo | Nulo? | Padrão / constraint |
|---|---|---:|---|
| `id` | `Int` | Não | Chave primária; `autoincrement()` |
| `equipamentoId` | `Int` | Não | Escalar de chave estrangeira para `Equipamento.id` |
| `numero` | `String` | Sim | — |
| `tipo` | `TipoOcorrencia` | Não | Sem padrão no schema |
| `status` | `StatusOcorrencia` | Não | `@default(ABERTO)` |
| `problema` | `String` | Não | — |
| `descricao` | `String` | Não | — |
| `resolvidoEm` | `DateTime` | Sim | — |
| `medidasTomadas` | `String` | Sim | — |
| `emprestimoId` | `Int` | Sim | Empréstimo de onde a unidade voltou; `ON DELETE SET NULL` |
| `desfecho` | `DesfechoOcorrencia` | Sim | `CONSERTADO` ou `BAIXA`, ao resolver manutenção ou quebra |
| `createdAt` | `DateTime` | Não | `@default(now())` |
| `equipamento` | `Equipamento` | Não | Relação Prisma, N:1 |
| `criadoPorId` | `Int` | Sim | Escalar de chave estrangeira para `Usuario.id`; `ON DELETE SET NULL` |
| `atualizadoPorId` | `Int` | Sim | Escalar de chave estrangeira para `Usuario.id`; `ON DELETE SET NULL` |
| `atualizadoEm` | `DateTime` | Sim | Data da última alteração |
| `resolvidoPorId` | `Int` | Sim | Escalar de chave estrangeira para `Usuario.id`; `ON DELETE SET NULL` |
| `criadoPor` | `Usuario` | Sim | Relação Prisma, N:1 |
| `atualizadoPor` | `Usuario` | Sim | Relação Prisma, N:1 |
| `resolvidoPor` | `Usuario` | Sim | Relação Prisma, N:1 |

### PushSubscription

| Campo | Tipo | Nulo? | Padrão / constraint |
|---|---|---:|---|
| `id` | `Int` | Não | Chave primária; `autoincrement()` |
| `usuarioId` | `Int` | Não | Escalar de chave estrangeira para `Usuario.id`; `ON DELETE CASCADE` |
| `endpoint` | `String` | Não | `@unique` |
| `p256dh` | `String` | Não | — |
| `auth` | `String` | Não | — |
| `notificarEmprestimo` | `Boolean` | Não | `@default(true)` |
| `notificarDevolucao` | `Boolean` | Não | `@default(true)` |
| `notificarOcorrencia` | `Boolean` | Não | `@default(true)` |
| `notificarPrazo` | `Boolean` | Não | `@default(true)`; avisos de horário |
| `createdAt` | `DateTime` | Não | `@default(now())` |
| `updatedAt` | `DateTime` | Não | Comportamento Prisma `@updatedAt` |
| `lastSuccessAt` | `DateTime` | Sim | — |
| `usuario` | `Usuario` | Não | Relação Prisma, N:1 |

Criada pela migration `20261113090000_push_subscriptions`, com índice em `usuarioId`. Não armazena endereço IP nem user agent.

### AuditLog

| Campo | Tipo | Nulo? | Padrão / constraint |
|---|---|---:|---|
| `id` | `Int` | Não | Chave primária; `autoincrement()` |
| `actorId` | `Int` | Não | FK para `Usuario.id`, `ON DELETE RESTRICT` |
| `action` | `String` | Não | Ação registrada |
| `entity` | `String` | Não | Tipo do registro |
| `entityId` | `String` | Não | Id do registro |
| `changedFields` | `String[]` | Não | Nomes dos campos alterados |
| `detalhes` | `Json` | Sim | Ids, quantidades, datas, status e marcas de antes e depois; nunca nomes nem textos livres |
| `createdAt` | `DateTime` | Não | `@default(now())` |

### SessaoEncerrada

| Campo | Tipo | Nulo? | Padrão / constraint |
|---|---|---:|---|
| `jti` | `String` | Não | Chave primária; identificador da sessão encerrada em um aparelho |
| `expiraEm` | `DateTime` | Não | Validade do token; depois disso a linha é apagada. Indexado |

### GradeHoraria

No máximo uma linha. Sem ela, vale a grade padrão do código (`backend/src/config/gradeHoraria.ts`).

| Campo | Tipo | Nulo? | Padrão / constraint |
|---|---|---:|---|
| `id` | `Int` | Não | Chave primária; padrão `1`; `CHECK (id = 1)` impede uma segunda linha |
| `turnos` | `Json` | Não | `[{ id, aulas: [{ inicio, fim }] }]`; validado pela API antes de gravar |
| `atualizadoEm` | `DateTime` | Não | Gravado pela API |
| `atualizadoPorId` | `Int` | Sim | FK para `Usuario.id`, `ON DELETE SET NULL` |

### Conferencia

| Campo | Tipo | Nulo? | Padrão / constraint |
|---|---|---:|---|
| `id` | `Int` | Não | Chave primária; `autoincrement()` |
| `createdAt` | `DateTime` | Não | `@default(now())` |
| `criadoPorId` | `Int` | Sim | FK para `Usuario.id`, `ON DELETE SET NULL` |

### ConferenciaItem

| Campo | Tipo | Nulo? | Padrão / constraint |
|---|---|---:|---|
| `conferenciaId` | `Int` | Não | FK para `Conferencia.id`, `ON DELETE CASCADE`; chave primária junto com `equipamentoId` |
| `equipamentoId` | `Int` | Não | FK para `Equipamento.id`, `ON DELETE RESTRICT`; indexado |
| `esperado` | `Int` | Não | Disponível no sistema na hora da contagem; `CHECK >= 0` |
| `contado` | `Int` | Não | Unidades na prateleira; `CHECK >= 0` |
| `totalAntes` | `Int` | Sim | Total antes da correção; nulo quando só foi registrado |
| `totalDepois` | `Int` | Sim | Total depois da correção; nulo quando só foi registrado |

## Enums

| Enum | Valores |
|---|---|
| `NivelAcesso` | `ADMINISTRADOR`, `EDITOR` |
| `StatusEmprestimo` | `AGENDADO`, `ABERTO`, `DEVOLVIDO`, `NAO_RETIRADO` |
| `TipoOcorrencia` | `OBSERVACAO`, `MANUTENCAO`, `QUEBRADO` |
| `StatusOcorrencia` | `ABERTO`, `RESOLVIDO` |
| `DesfechoOcorrencia` | `CONSERTADO`, `BAIXA` |

## Relacionamentos

```text
Categoria 1───N Equipamento
Responsavel 1───N Emprestimo
Emprestimo 1───N ItemEmprestimo N───1 Equipamento
Equipamento 1───N Ocorrencia
Emprestimo 0..1───N Ocorrencia (devolução com problema)
Usuario 1───N PushSubscription
Usuario 0..1───0..1 Responsavel (conta de professor)
Conferencia 1───N ConferenciaItem N───1 Equipamento
```

As relações com chave estrangeira são `Equipamento.categoriaId → Categoria.id`, `Emprestimo.responsavelId → Responsavel.id`, `ItemEmprestimo.emprestimoId → Emprestimo.id`, `ItemEmprestimo.equipamentoId → Equipamento.id` e `Ocorrencia.equipamentoId → Equipamento.id`. O schema Prisma não declara ações `onDelete`/`onUpdate`; entretanto, a migration inicial versionada cria as cinco FKs com `ON DELETE RESTRICT` e `ON UPDATE CASCADE`. Os campos de autoria (`criadoPorId`, `atualizadoPorId`, `devolvidoPorId`, `resolvidoPorId`) são FKs para `Usuario.id` com `ON DELETE SET NULL`, criadas pela migration aditiva `20261113150000_record_authorship`, que preenche os registros existentes a partir do `AuditLog`; registros sem linhas de auditoria permanecem com autor nulo. A FK `PushSubscription.usuarioId → Usuario.id` é criada pela migration `20261113090000_push_subscriptions` com `ON DELETE CASCADE`. A FK `Usuario.responsavelId → Responsavel.id` é criada pela migration `20261216120000_teacher_accounts` com `ON DELETE SET NULL` e `ON UPDATE CASCADE`. A migration aditiva `20261222120000_release_2_0` cria o enum `DesfechoOcorrencia`, a tabela `SessaoEncerrada`, as colunas `AuditLog.detalhes`, `Emprestimo.anonimizadoEm`, `Ocorrencia.desfecho` e `emprestimoId`, `PushSubscription.notificarPrazo` e `Usuario.convitePendente`, além dos índices `Ocorrencia(emprestimoId)` e `SessaoEncerrada(expiraEm)`. A migration `20261223120000_release_2_1` só cria as tabelas `GradeHoraria`, `Conferencia` e `ConferenciaItem`, com seus índices. A API e o app anteriores continuam funcionando com esse schema. Para conhecer o banco realmente migrado, considere as migrations SQL em conjunto com o schema Prisma.

## Padrões, chaves, unicidade e índices

- Todos os campos `@id` são chaves primárias inteiras com `autoincrement()`.
- `Equipamento.quantidadeQuebrada`, `Emprestimo.status` e `Ocorrencia.status` possuem padrões no schema (`0`, `ABERTO` e `ABERTO`, respectivamente).
- `createdAt` de `Equipamento`, `Usuario`, `Emprestimo` e `Ocorrencia` usa `@default(now())`.
- `Equipamento.updatedAt` usa `@updatedAt` do Prisma; não é declarado como campo nulo fornecido pelo usuário.
- As declarações únicas são `Categoria.nome`, `Usuario.login`, `Usuario.rfidTokenHash` (nulo), `Usuario.responsavelId` (nulo) e `PushSubscription.endpoint`. Elas geram enforcement/índices de unicidade para esses campos.
- Os índices secundários explícitos cobrem `Emprestimo.status`, `Ocorrencia.status`, quantidades disponível/quebrada do equipamento, `ItemEmprestimo.emprestimoId`, o composto `ItemEmprestimo(equipamentoId, emprestimoId)`, `Ocorrencia(equipamentoId, status, tipo)` e `PushSubscription.usuarioId`. `Emprestimo(dataRetirada, id)` sustenta a paginação do histórico (ordem `dataRetirada` e `id` decrescentes). `Emprestimo(status, dataAgendada)`, criado pela migration `20261123120000_loan_scheduling`, sustenta a busca de agendamentos.
- `ItemEmprestimo.emprestimoId` e `Ocorrencia.equipamentoId` agora têm índices explícitos para as consultas e referências usadas; o primeiro também integra índice composto para localizar empréstimos abertos por equipamento.

## Regras de negócio que apliquei nos serviços do backend

### Empréstimos e estoque

- `criarEmprestimo` recebe `dataRetirada` opcional na entrada do serviço; quando omitida, o serviço grava o instante atual. O campo do Prisma continua obrigatório e sem padrão no schema.
- A criação do empréstimo ocorre em transação. As quantidades dos itens são agrupadas por `equipamentoId`, a disponibilidade é validada, o empréstimo e seus itens são criados e, em retirada imediata, o estoque disponível é decrementado atomicamente. Um agendamento valida a janela de reserva e não altera `quantidadeDisponivel`.
- A validação considera equipamento inexistente como estoque insuficiente e lança `EstoqueInsuficienteError` quando alguma quantidade solicitada excede o estoque efetivo.
- `atualizarItensEmprestimo` só edita empréstimo com status `ABERTO`. Ela devolve as quantidades antigas ao estoque efetivo, substitui as linhas de itens e decrementa as novas quantidades agrupadas em uma única transação.
- `devolverEmprestimo` muda um empréstimo aberto para `DEVOLVIDO`, grava o timestamp offset-aware validado enviado pela UI (ou o instante atual quando clientes antigos omitem o campo) e incrementa o estoque disponível para cada item. Unidades marcadas com problema abrem ocorrências ligadas ao empréstimo na mesma transação. Uma segunda devolução é rejeitada; um agendamento (`AGENDADO`) também é rejeitado (`backend.emprestimos.agendamento_nao_confirmado`), pois precisa ser confirmado antes. A linha do empréstimo e o histórico dos itens são mantidos, não excluídos.
- Os decrementos de estoque usam update atômico com condição `quantidadeDisponivel >= quantidade`; uma falha de concorrência aborta a transação em vez de reduzir o estoque abaixo da quantidade verificada.
- Atualizações administrativas de equipamento bloqueiam a linha, incluem quantidades em empréstimos ativos e ocorrências abertas de manutenção no cálculo de capacidade e rejeitam um total abaixo do estoque comprometido, inclusive reservas de agendamentos futuros (`409` `backend.equipamentos.quantidade_reservada`). Ocorrências abertas de quebra também devem continuar representadas em `quantidadeQuebrada`.

### Conferência de estoque

- `registrarConferencia` trava os equipamentos contados e compara o disponível com o `esperado` enviado. Se algum mudou durante a contagem, nada é salvo.
- Com `corrigir` (só `ADMINISTRADOR`), `quantidadeDisponivel` passa a ser o contado e `quantidadeTotal`, contado + emprestado + em manutenção + quebrado. Diferente de editar o total, isso também conserta um registro cujas partes não somavam.
- A correção é recusada se o novo total não atender aos agendamentos futuros. Cada correção gera uma linha de `Equipamento` na auditoria, além da linha da conferência.

### Agendamentos e reservas

- Um empréstimo cuja `dataRetirada` esteja mais de 5 minutos no futuro é criado com `status = AGENDADO`, a no máximo 15 dias de antecedência. `dataAgendada` recebe o início; `dataRetirada` recebe o mesmo valor até a confirmação.
- As reservas são avaliadas por janela de horário `[início, dataPrevistaDevolucao)`. Janelas que não se sobrepõem compartilham as mesmas unidades: com 20 notebooks, 15 reservados das 10:30 às 11:20 e outros 15 das 14:00 às 15:00 cabem juntos.
- A capacidade de um modelo é `quantidadeTotal − quantidadeQuebrada − manutenções abertas`. A verificação usa uma varredura por linha do tempo (sweep-line) sobre as janelas e trava as linhas de equipamento em ordem de `id`.
- Um empréstimo `ABERTO` ocupa unidades até `dataPrevistaDevolucao`. Empréstimo atrasado, ou antigo sem `dataPrevistaDevolucao`, continua ocupando unidades até ser devolvido.
- Unidades reservadas não podem ser emprestadas imediatamente a outra pessoa.
- Agendamentos não alteram `quantidadeDisponivel`. A confirmação da retirada (`PATCH /emprestimos/:id/confirmar-retirada`) é o que move o empréstimo para `ABERTO`, grava a hora real em `dataRetirada` e passa as unidades ao contador de disponíveis.
- A confirmação é permitida de 30 minutos antes do início até o fim da janela (`backend.emprestimos.confirmacao_fora_da_janela` fora dela) e falha com `backend.emprestimos.unidades_nao_devolvidas` enquanto unidades necessárias ainda estiverem ocupadas por empréstimos pendentes; o payload lista esses empréstimos.
- `DELETE /emprestimos/:id` remove agendamentos e empréstimos em andamento registrados por engano; no `ABERTO`, as unidades voltam a `quantidadeDisponivel` na mesma transação (`EDITOR` até 24 horas depois de `max(createdAt, dataRetirada)`, `ADMINISTRADOR` sem limite). Empréstimos devolvidos não podem ser excluídos (`backend.emprestimos.nao_excluivel`). Antes da retirada, um agendamento pode mudar de horário e itens (`PATCH /emprestimos/:id/agendamento`), com a mesma conferência de disponibilidade.
- Solicitante, responsável e observação podem ser corrigidos (`PATCH /emprestimos/:id/dados`): `EDITOR` até 24 horas, `ADMINISTRADOR` sempre, professor só a observação. Depois de 24 horas só o `ADMINISTRADOR` reduz itens sem devolução.
- Retirada retroativa: até 7 dias para `EDITOR`, 24 horas para professor, sem limite para `ADMINISTRADOR`.
- Uma retirada antecipada também respeita as reservas até o início agendado.
- Agendamento expirado (`AGENDADO` com a janela encerrada sem retirada) não é encerrado sozinho, porque as unidades podem ter saído sem confirmação. Um administrador o resolve com nota obrigatória: `NAO_RETIRADO` (status final, estoque intocado) ou `RETIRADO` (vira `ABERTO` com a hora real informada e as unidades saem da prateleira; se a retirada foi depois do fim da janela, a devolução prevista fica vazia). Agendamentos encerrados como `NAO_RETIRADO` não podem ser excluídos.
- Equipamento e categoria são desativados, nunca excluídos (`ativo = false`). Equipamento: recusado enquanto houver unidades em empréstimo aberto ou em qualquer agendamento, ou ocorrência `QUEBRADO`/`MANUTENCAO` aberta. Categoria: só sem equipamento ativo. Empréstimos e agendamentos novos recusam equipamento inativo. Renomear altera o nome em todo o histórico, porque os registros apontam para o id; nomes não se repetem (equipamento dentro da categoria), sem diferenciar maiúsculas e espaços.
- Registrar manutenção ou quebra nunca falha por causa de agendamentos; quando as unidades afetadas fazem falta a agendamentos futuros, a resposta traz `agendamentosAfetados`.

### Ocorrências

- `criarOcorrencias` recebe um vetor `numeros` e cria uma linha de `Ocorrencia` por número. A quantidade de entradas fornecidas controla o ajuste de estoque.
- Para `MANUTENCAO` e `QUEBRADO`, a criação decrementa `Equipamento.quantidadeDisponivel` pela quantidade de entradas fornecidas. Para `QUEBRADO`, também incrementa `quantidadeQuebrada` nesse valor. `OBSERVACAO` não ajusta estoque na criação.
- `resolverOcorrencia` rejeita ocorrência já resolvida, define `status = RESOLVIDO`, registra `resolvidoEm` e grava `medidasTomadas`. Para `MANUTENCAO` e `QUEBRADO`, o desfecho `CONSERTADO` incrementa o estoque disponível em um e o desfecho `BAIXA` (só administrador) reduz `quantidadeTotal` em um; para `QUEBRADO`, também decrementa o estoque quebrado em um.
- Manutenção e quebra recusam número repetido, número que já tem ocorrência aberta no modelo e modelo desativado. "07" e "7" são o mesmo número; "s/n" e vazio podem repetir.
- Atualizar os campos descritivos de uma ocorrência não a resolve nem ajusta o estoque. Mudar o tipo de uma ocorrência aberta move a unidade para fora ou de volta à prateleira e à contagem de quebrados.
- Excluir ocorrência aberta de `MANUTENCAO` ou `QUEBRADO` devolve uma unidade ao estoque disponível e, para `QUEBRADO`, remove uma unidade do estoque quebrado. Excluir ocorrência resolvida não desfaz o ajuste feito na resolução. A exclusão de `OBSERVACAO` não ajusta estoque.

### Usuários e RFID

- `criarUsuario` e a edição de usuários exigem `login` em formato de e-mail (contas antigas com outro formato continuam entrando). A API impede desativar ou rebaixar a si mesmo e deixar o sistema sem administrador ativo.
- **Conta de professor:** um usuário `EDITOR` com `responsavelId`. Os empréstimos que cria levam sempre esse responsável e o nome do usuário como solicitante; ele só altera os empréstimos desse responsável e as ocorrências que criou, não resolve ocorrências e recebe os registros de outras pessoas com a máscara do Modo Convidado. Um agendamento começa e termina no mesmo dia escolar, com até 5 reservas futuras. O máximo de 40 unidades por modelo vale para agendamento, empréstimo imediato e edição de itens. Um empréstimo imediato tem a devolução prevista limitada ao fim da última aula do dia (tabela `GradeHoraria`). Veja a [Referência da API](REFERENCIA_API.md#contas-de-professor).
- `criarUsuario` rejeita `login` já existente, aplica hash bcrypt à senha informada (custo `12`) e armazena o resultado em `passwordHash`; a senha em texto puro não é um campo do modelo.
- Sem senha, a conta nasce com convite pendente e a pessoa recebe por e-mail um link válido por 7 dias. Não se repete nome de responsável, nem se desativa um com empréstimo ou agendamento pendente.
- A listagem de usuários expõe `possuiCartaoRfid` como booleano derivado de `rfidTokenHash`, em vez de retornar o hash armazenado. O schema armazena apenas o hash, que é nulo quando não há cartão.
- O provisionamento RFID exige que a bridge esteja habilitada e que o usuário exista; depois envia um token gerado à bridge local. Somente após resposta bem-sucedida da bridge o serviço grava `hashRfidToken(token)` em `rfidTokenHash`; o token gerado é retornado nessa operação. Bridge desabilitada, falhas e timeouts resultam em erros do serviço.
- Revogar um cartão RFID define `rfidTokenHash` como `null`.

### Notificações push

- Empréstimos (inclusive agendamentos, pelo evento "Novo agendamento"), devoluções e ocorrências disparam notificações somente depois do commit da transação; o envio nunca atrasa nem faz falhar a operação original.
- Destinatários: contas ativas com `nivelAcesso = ADMINISTRADOR` que têm inscrição com a preferência correspondente ativa (`notificarEmprestimo`, `notificarDevolucao` ou `notificarOcorrencia`), verificados no momento do envio. Contas `EDITOR` não recebem esses avisos de operação, e o usuário que registrou a operação não recebe a própria notificação.
- Um pedido de ocorrência gera uma única notificação, mesmo com vários números de patrimônio.
- Avisos de horário (`notificarPrazo`): a conta de professor é avisada sobre os próprios empréstimos e reservas, e os administradores recebem o resumo de fim de turno.
- `PUT` faz upsert da inscrição por `endpoint`; `DELETE` remove apenas a inscrição do próprio usuário. O logout remove a inscrição do dispositivo, "sair de todos os aparelhos" remove todas, e a troca ou a redefinição de senha remove todas as inscrições do usuário.
- Resposta `404` ou `410` do serviço de push remove a inscrição afetada.

## Projeções públicas do Modo Convidado

As respostas anônimas de `GET /equipamentos`, `/emprestimos` e `/ocorrencias` usam serializers allowlist explícitos no backend. Empréstimos ocultam solicitante, responsável e observação; ocorrências ocultam número de patrimônio, problema, descrição e medidas; equipamento expõe somente campos necessários ao painel (sem IDs/campos de auditoria). `GET /responsaveis` e `/usuarios` exigem autenticação. Isso reduz payloads da aplicação, mas não equivale a políticas RLS ou permissões do provedor de banco.

## Retenção de nomes

No início da API e uma vez por dia, empréstimos `DEVOLVIDO` ou `NAO_RETIRADO` encerrados há mais de 12 meses têm `solicitanteNome` trocado por "Aluno" (mantido quando é o próprio responsável), `observacao` e `notaResolucao` apagadas e `anonimizadoEm` preenchido. Equipamentos, quantidades, datas e responsável ficam. `RETENCAO_NOMES_MESES` muda o prazo (0 a 120); `0` desliga.

## Limites de constraints e auditoria

As migrations `20261022090000_stock_checks_and_fk_indexes` adicionam respectivamente constraints `CHECK` para contagens/quantidades e `Usuario.sessionVersion`, padrão `0`. A versão de sessão é comparada em cada autenticação; "sair de todos os aparelhos" e troca ou redefinição de senha incrementam o valor para revogar sessões anteriores (sair em um aparelho grava o `jti` em `SessaoEncerrada`). A migration de sessão preserva usuários existentes, mas exige novo login para JWTs emitidos antes dela. A migration `20260725225116_add_password_hash_to_usuario` adiciona `passwordHash` obrigatório sem valor padrão e, portanto, não pode ser aplicada a uma tabela `Usuario` já populada sem uma estratégia de backfill revisada. Escrevi as checks em SQL porque o schema Prisma 6 não oferece atributo `CHECK`. A migration de estoque falha em vez de reescrever linhas antigas que violem uma constraint; valide migrations em banco descartável/staging antes de produção. Checks entre tabelas para empréstimos/ocorrências abertos permanecem nos serviços transacionais. A migration `20261123120000_loan_scheduling` adiciona os CHECKs de agendamento: `dataPrevistaDevolucao IS NULL OR dataPrevistaDevolucao > dataRetirada`, e um empréstimo `AGENDADO` exige `dataAgendada` e `dataPrevistaDevolucao` preenchidas. Não há `CHECK` para o horizonte de 15 dias nem para outras consistências entre status e datas; essas regras ficam nos serviços transacionais. Grants, RLS, PostgREST e outros controles externos não são representados no schema Prisma; a verificação real está registrada abaixo.

## Grants e RLS verificados no banco

Fiz esta verificação em 12/11/2026 no SQL Editor do Neon (branch principal, banco `neondb`), consultando `information_schema.role_table_grants` e `pg_class.relrowsecurity` no schema `public`:

- **Grants:** somente o papel `neondb_owner` tem privilégios nas 10 tabelas (`AuditLog`, `Categoria`, `Emprestimo`, `Equipamento`, `ItemEmprestimo`, `Ocorrencia`, `PasswordResetToken`, `Responsavel`, `Usuario` e `_prisma_migrations`): `SELECT`, `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`, `REFERENCES` e `TRIGGER`. Não há grants a `PUBLIC` nem a papéis de API de dados (`anonymous`, `authenticated`) ou a outros papéis.
- **RLS:** desativado (`relrowsecurity = false`) em todas as tabelas. É o que eu esperava: não exponho o banco diretamente a clientes, e quem aplica a autorização é a API.
- **Consequência:** como só o `neondb_owner` tem acesso às tabelas, a API se conecta com o papel dono do schema, que também pode executar DDL (`DROP`, `ALTER`). Melhoria opcional de menor privilégio: criar um papel da aplicação restrito a `SELECT/INSERT/UPDATE/DELETE` e reservar o `neondb_owner` para as migrations.

Repita a verificação depois de mudanças de papéis ou de habilitar recursos do Neon que criem papéis (como a Data API). Criei a tabela `PushSubscription` depois desta verificação, por uma migration aplicada com o mesmo papel dono do schema; falta incluí-la, junto com `SessaoEncerrada`, `GradeHoraria`, `Conferencia` e `ConferenciaItem`, na próxima verificação.
