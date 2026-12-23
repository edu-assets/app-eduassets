# eduAssets Data Model

Here I describe the tables, rules and limits of the database. I use PostgreSQL with Prisma. Scalar fields are non-nullable unless their schema type ends in `?`; relation fields below are Prisma relations, not persisted columns.

## Entities and fields

### Categoria (Category)

| Field | Type | Nullable | Default / constraint |
|---|---|---:|---|
| `id` | `Int` | No | Primary key; `autoincrement()` |
| `nome` | `String` | No | `@unique` |
| `ativo` | `Boolean` | No | `@default(true)`; an inactive category takes no new equipment; it can be deactivated only without active equipment |
| `equipamentos` | `Equipamento[]` | No | Prisma relation, 1:N |
| `criadoPorId` | `Int` | Yes | Foreign-key scalar to `Usuario.id`; `ON DELETE SET NULL` |
| `criadoPor` | `Usuario` | Yes | Prisma relation, N:1 |

### Equipamento (Equipment)

| Field | Type | Nullable | Default / constraint |
|---|---|---:|---|
| `id` | `Int` | No | Primary key; `autoincrement()` |
| `categoriaId` | `Int` | No | Foreign-key scalar to `Categoria.id` |
| `modelo` | `String` | No | — |
| `quantidadeTotal` | `Int` | No | — |
| `quantidadeDisponivel` | `Int` | No | — |
| `quantidadeQuebrada` | `Int` | No | `@default(0)` |
| `ativo` | `Boolean` | No | `@default(true)`; inactive equipment stays in history and exports but cannot be lent or scheduled |
| `createdAt` | `DateTime` | No | `@default(now())` |
| `updatedAt` | `DateTime` | No | Prisma `@updatedAt` behavior |
| `categoria` | `Categoria` | No | Prisma relation, N:1 |
| `itensEmprestimo` | `ItemEmprestimo[]` | No | Prisma relation, 1:N |
| `ocorrencias` | `Ocorrencia[]` | No | Prisma relation, 1:N |
| `criadoPorId` | `Int` | Yes | Foreign-key scalar to `Usuario.id`; `ON DELETE SET NULL` |
| `atualizadoPorId` | `Int` | Yes | Foreign-key scalar to `Usuario.id`; `ON DELETE SET NULL` |
| `criadoPor` | `Usuario` | Yes | Prisma relation, N:1 |
| `atualizadoPor` | `Usuario` | Yes | Prisma relation, N:1 |

### Responsavel (Responsible party)

| Field | Type | Nullable | Default / constraint |
|---|---|---:|---|
| `id` | `Int` | No | Primary key; `autoincrement()` |
| `nome` | `String` | No | — |
| `cargo` | `String` | No | — |
| `ativo` | `Boolean` | No | `@default(true)`; inactive responsible parties are left out of `GET /responsaveis` (except for an admin with `incluirInativos=true`) and cannot receive new loans |
| `emprestimos` | `Emprestimo[]` | No | Prisma relation, 1:N |
| `usuario` | `Usuario` | Yes | Prisma relation, 1:1 (teacher account linked to this responsible party) |
| `criadoPorId` | `Int` | Yes | Foreign-key scalar to `Usuario.id`; `ON DELETE SET NULL` |
| `criadoPor` | `Usuario` | Yes | Prisma relation, N:1 |

`Responsavel` is a domain entity referenced by loans. The schema does not give it a system access level; access is represented separately by `Usuario`. The additive migration `20261114100000_loan_history_filters_responsavel_active` adds `Responsavel.ativo` (default `true`, so existing records stay active) and the `Emprestimo(dataRetirada, id)` index.

### Usuario (User)

| Field | Type | Nullable | Default / constraint |
|---|---|---:|---|
| `id` | `Int` | No | Primary key; `autoincrement()` |
| `nome` | `String` | No | — |
| `login` | `String` | No | `@unique` |
| `passwordHash` | `String` | No | — |
| `nivelAcesso` | `NivelAcesso` | No | No schema default |
| `sessionVersion` | `Int` | No | `@default(0)`; incremented on "sign out everywhere" and on password change or reset, to revoke earlier JWTs |
| `rfidTokenHash` | `String` | Yes | `@unique`; `null` when no card is provisioned |
| `convitePendente` | `Boolean` | No | `@default(false)`; account created by invitation that has not chosen a password yet |
| `responsavelId` | `Int` | Yes | `@unique`; foreign key to `Responsavel.id`, `ON DELETE SET NULL`. When set on an `EDITOR`, it makes a teacher account |
| `responsavel` | `Responsavel` | Yes | Prisma relation, 1:1 |
| `createdAt` | `DateTime` | No | `@default(now())` |
| `pushSubscriptions` | `PushSubscription[]` | No | Prisma relation, 1:N |

`Usuario` is referenced by the nullable authorship fields of the domain entities (`criadoPorId`, `atualizadoPorId`, `devolvidoPorId`, `resolvidoPorId`); the `pushSubscriptions` relation links the user to their push notification subscriptions. The additive migration `20261216120000_teacher_accounts` adds `Usuario.responsavelId` (nullable), the unique index `Usuario_responsavelId_key` and the foreign key to `Responsavel.id`; existing accounts stay unlinked and keep their previous behaviour.

### Emprestimo (Loan)

| Field | Type | Nullable | Default / constraint |
|---|---|---:|---|
| `id` | `Int` | No | Primary key; `autoincrement()` |
| `solicitanteNome` | `String` | No | — |
| `responsavelId` | `Int` | No | Foreign-key scalar to `Responsavel.id` |
| `status` | `StatusEmprestimo` | No | `@default(ABERTO)` |
| `dataRetirada` | `DateTime` | No | No schema default; while `AGENDADO`, equal to `dataAgendada`; after the pickup is confirmed, the actual pickup time |
| `dataAgendada` | `DateTime` | Yes | Scheduled start of the pickup; set on schedules and kept after confirmation. Composite index `(status, dataAgendada)` |
| `dataPrevistaDevolucao` | `DateTime` | Yes | Expected return, which is also the end of the reserved window. CHECK: `NULL` or later than `dataRetirada`; `AGENDADO` requires it |
| `dataDevolucao` | `DateTime` | Yes | — |
| `observacao` | `String` | Yes | — |
| `notaResolucao` | `String` | Yes | Required note when an expired schedule is settled (`PATCH /emprestimos/:id/resolver-expirado`) |
| `anonimizadoEm` | `DateTime` | Yes | When retention erased the requester name and the notes |
| `createdAt` | `DateTime` | No | `@default(now())` |
| `responsavel` | `Responsavel` | No | Prisma relation, N:1 |
| `itens` | `ItemEmprestimo[]` | No | Prisma relation, 1:N |
| `criadoPorId` | `Int` | Yes | Foreign-key scalar to `Usuario.id`; `ON DELETE SET NULL` |
| `atualizadoPorId` | `Int` | Yes | Foreign-key scalar to `Usuario.id`; `ON DELETE SET NULL` |
| `atualizadoEm` | `DateTime` | Yes | Timestamp of the last change |
| `devolvidoPorId` | `Int` | Yes | Foreign-key scalar to `Usuario.id`; `ON DELETE SET NULL` |
| `criadoPor` | `Usuario` | Yes | Prisma relation, N:1 |
| `atualizadoPor` | `Usuario` | Yes | Prisma relation, N:1 |
| `devolvidoPor` | `Usuario` | Yes | Prisma relation, N:1 |
| `ocorrencias` | `Ocorrencia[]` | No | Prisma relation, 1:N (units returned with a problem) |

### ItemEmprestimo (Loan item)

| Field | Type | Nullable | Default / constraint |
|---|---|---:|---|
| `id` | `Int` | No | Primary key; `autoincrement()` |
| `emprestimoId` | `Int` | No | Foreign-key scalar to `Emprestimo.id` |
| `equipamentoId` | `Int` | No | Foreign-key scalar to `Equipamento.id` |
| `quantidade` | `Int` | No | — |
| `quantidadeDevolvida` | `Int` | No | `0`; units already back (partial return); `CHECK` between `0` and `quantidade` |
| `emprestimo` | `Emprestimo` | No | Prisma relation, N:1 |
| `equipamento` | `Equipamento` | No | Prisma relation, N:1 |

`ItemEmprestimo` is the association entity between a loan and an equipment record. The schema does not declare a composite uniqueness constraint for `(emprestimoId, equipamentoId)`.

### Ocorrencia (Occurrence)

| Field | Type | Nullable | Default / constraint |
|---|---|---:|---|
| `id` | `Int` | No | Primary key; `autoincrement()` |
| `equipamentoId` | `Int` | No | Foreign-key scalar to `Equipamento.id` |
| `numero` | `String` | Yes | — |
| `tipo` | `TipoOcorrencia` | No | No schema default |
| `status` | `StatusOcorrencia` | No | `@default(ABERTO)` |
| `problema` | `String` | No | — |
| `descricao` | `String` | No | — |
| `resolvidoEm` | `DateTime` | Yes | — |
| `medidasTomadas` | `String` | Yes | — |
| `emprestimoId` | `Int` | Yes | Loan the unit came back from; `ON DELETE SET NULL` |
| `desfecho` | `DesfechoOcorrencia` | Yes | `CONSERTADO` or `BAIXA`, when a maintenance or broken occurrence is resolved |
| `createdAt` | `DateTime` | No | `@default(now())` |
| `equipamento` | `Equipamento` | No | Prisma relation, N:1 |
| `criadoPorId` | `Int` | Yes | Foreign-key scalar to `Usuario.id`; `ON DELETE SET NULL` |
| `atualizadoPorId` | `Int` | Yes | Foreign-key scalar to `Usuario.id`; `ON DELETE SET NULL` |
| `atualizadoEm` | `DateTime` | Yes | Timestamp of the last change |
| `resolvidoPorId` | `Int` | Yes | Foreign-key scalar to `Usuario.id`; `ON DELETE SET NULL` |
| `criadoPor` | `Usuario` | Yes | Prisma relation, N:1 |
| `atualizadoPor` | `Usuario` | Yes | Prisma relation, N:1 |
| `resolvidoPor` | `Usuario` | Yes | Prisma relation, N:1 |

### PushSubscription

| Field | Type | Nullable | Default / constraint |
|---|---|---:|---|
| `id` | `Int` | No | Primary key; `autoincrement()` |
| `usuarioId` | `Int` | No | Foreign-key scalar to `Usuario.id`; `ON DELETE CASCADE` |
| `endpoint` | `String` | No | `@unique` |
| `p256dh` | `String` | No | — |
| `auth` | `String` | No | — |
| `notificarEmprestimo` | `Boolean` | No | `@default(true)` |
| `notificarDevolucao` | `Boolean` | No | `@default(true)` |
| `notificarOcorrencia` | `Boolean` | No | `@default(true)` |
| `notificarPrazo` | `Boolean` | No | `@default(true)`; time reminders |
| `createdAt` | `DateTime` | No | `@default(now())` |
| `updatedAt` | `DateTime` | No | Prisma `@updatedAt` behavior |
| `lastSuccessAt` | `DateTime` | Yes | — |
| `usuario` | `Usuario` | No | Prisma relation, N:1 |

Created by the `20261113090000_push_subscriptions` migration, with an index on `usuarioId`. It stores no IP address or user agent.

### AuditLog

| Field | Type | Nullable | Default / constraint |
|---|---|---:|---|
| `id` | `Int` | No | Primary key; `autoincrement()` |
| `actorId` | `Int` | No | FK to `Usuario.id`, `ON DELETE RESTRICT` |
| `action` | `String` | No | Recorded action |
| `entity` | `String` | No | Kind of record |
| `entityId` | `String` | No | Record id |
| `changedFields` | `String[]` | No | Names of the changed fields |
| `detalhes` | `Json` | Yes | Ids, quantities, dates, status and flags before and after; never names or free text |
| `createdAt` | `DateTime` | No | `@default(now())` |

### SessaoEncerrada

| Field | Type | Nullable | Default / constraint |
|---|---|---:|---|
| `jti` | `String` | No | Primary key; id of a session ended on one device |
| `expiraEm` | `DateTime` | No | Token expiry; the row is deleted after it. Indexed |

### GradeHoraria (School timetable)

At most one row. Without it, the default timetable in the code applies (`backend/src/config/gradeHoraria.ts`).

| Field | Type | Nullable? | Default / constraint |
|---|---|---:|---|
| `id` | `Int` | No | Primary key; default `1`; `CHECK (id = 1)` prevents a second row |
| `turnos` | `Json` | No | `[{ id, aulas: [{ inicio, fim }] }]`; validated by the API before saving |
| `atualizadoEm` | `DateTime` | No | Set by the API |
| `atualizadoPorId` | `Int` | Yes | FK to `Usuario.id`, `ON DELETE SET NULL` |

### Conferencia (Stock count)

| Field | Type | Nullable? | Default / constraint |
|---|---|---:|---|
| `id` | `Int` | No | Primary key; `autoincrement()` |
| `createdAt` | `DateTime` | No | `@default(now())` |
| `criadoPorId` | `Int` | Yes | FK to `Usuario.id`, `ON DELETE SET NULL` |

### ConferenciaItem (Stock count item)

| Field | Type | Nullable? | Default / constraint |
|---|---|---:|---|
| `conferenciaId` | `Int` | No | FK to `Conferencia.id`, `ON DELETE CASCADE`; primary key together with `equipamentoId` |
| `equipamentoId` | `Int` | No | FK to `Equipamento.id`, `ON DELETE RESTRICT`; indexed |
| `esperado` | `Int` | No | Available in the system when the count was made; `CHECK >= 0` |
| `contado` | `Int` | No | Units on the shelf; `CHECK >= 0` |
| `totalAntes` | `Int` | Yes | Total before the correction; null when only recorded |
| `totalDepois` | `Int` | Yes | Total after the correction; null when only recorded |

## Enums

| Enum | Values |
|---|---|
| `NivelAcesso` | `ADMINISTRADOR`, `EDITOR` |
| `StatusEmprestimo` | `AGENDADO`, `ABERTO`, `DEVOLVIDO`, `NAO_RETIRADO` |
| `TipoOcorrencia` | `OBSERVACAO`, `MANUTENCAO`, `QUEBRADO` |
| `StatusOcorrencia` | `ABERTO`, `RESOLVIDO` |
| `DesfechoOcorrencia` | `CONSERTADO`, `BAIXA` |

## Relationships

```text
Categoria 1───N Equipamento
Responsavel 1───N Emprestimo
Emprestimo 1───N ItemEmprestimo N───1 Equipamento
Equipamento 1───N Ocorrencia
Emprestimo 0..1───N Ocorrencia (return with a problem)
Usuario 1───N PushSubscription
Usuario 0..1───0..1 Responsavel (teacher account)
Conferencia 1───N ConferenciaItem N───1 Equipamento
```

The foreign-key relations are `Equipamento.categoriaId → Categoria.id`, `Emprestimo.responsavelId → Responsavel.id`, `ItemEmprestimo.emprestimoId → Emprestimo.id`, `ItemEmprestimo.equipamentoId → Equipamento.id`, and `Ocorrencia.equipamentoId → Equipamento.id`. The Prisma schema does not declare `onDelete`/`onUpdate` actions; however, the versioned initial SQL migration creates all five FKs with `ON DELETE RESTRICT` and `ON UPDATE CASCADE`. The authorship fields (`criadoPorId`, `atualizadoPorId`, `devolvidoPorId`, `resolvidoPorId`) are FKs to `Usuario.id` with `ON DELETE SET NULL`, created by the additive migration `20261113150000_record_authorship`, which backfills existing records from `AuditLog`; records without audit rows keep a null author. The FK `PushSubscription.usuarioId → Usuario.id` is created by the `20261113090000_push_subscriptions` migration with `ON DELETE CASCADE`. The `Usuario.responsavelId → Responsavel.id` foreign key is created by the `20261216120000_teacher_accounts` migration with `ON DELETE SET NULL` and `ON UPDATE CASCADE`. The additive migration `20261222120000_release_2_0` creates the `DesfechoOcorrencia` enum, the `SessaoEncerrada` table, the columns `AuditLog.detalhes`, `Emprestimo.anonimizadoEm`, `Ocorrencia.desfecho` and `emprestimoId`, `PushSubscription.notificarPrazo` and `Usuario.convitePendente`, plus the `Ocorrencia(emprestimoId)` and `SessaoEncerrada(expiraEm)` indexes. Migration `20261223120000_release_2_1` only creates the `GradeHoraria`, `Conferencia` and `ConferenciaItem` tables, with their indexes. The previous API and app keep working on this schema. Inspect SQL migrations together with the Prisma schema to determine the behavior of a migrated database.

## Defaults, keys, uniqueness, and indexes

- All `@id` fields are integer primary keys with `autoincrement()`.
- `Equipamento.quantidadeQuebrada`, `Emprestimo.status`, and `Ocorrencia.status` have schema defaults (`0`, `ABERTO`, and `ABERTO`, respectively).
- `createdAt` on `Equipamento`, `Usuario`, `Emprestimo`, and `Ocorrencia` uses `@default(now())`.
- `Equipamento.updatedAt` uses Prisma's `@updatedAt`; it is not declared as a user-supplied nullable field.
- Unique declarations are `Categoria.nome`, `Usuario.login`, nullable `Usuario.rfidTokenHash`, nullable `Usuario.responsavelId`, and `PushSubscription.endpoint`. These produce uniqueness enforcement/indexes for those fields.
- Explicit secondary indexes cover `Emprestimo.status`, `Ocorrencia.status`, equipment availability/broken counts, `ItemEmprestimo.emprestimoId`, the composite `ItemEmprestimo(equipamentoId, emprestimoId)`, `Ocorrencia(equipamentoId, status, tipo)`, and `PushSubscription.usuarioId`. `Emprestimo(dataRetirada, id)` supports history pagination (`dataRetirada` and `id` descending). `Emprestimo(status, dataAgendada)`, created by migration `20261123120000_loan_scheduling`, supports schedule lookups.
- `ItemEmprestimo.emprestimoId` and `Ocorrencia.equipamentoId` therefore have explicit query-supporting indexes; the former also has a composite index for equipment-to-open-loan lookup.

## Business rules I enforce in the backend services

### Loans and stock

- `criarEmprestimo` accepts an optional service input for `dataRetirada`; when omitted, the service stores the current time. The Prisma field itself remains required and has no schema default.
- Loan creation runs in a transaction. Requested item quantities are aggregated by `equipamentoId`, availability is checked, the loan and its items are created, and for an immediate pickup available stock is decremented atomically. A schedule validates its reservation window and does not change `quantidadeDisponivel`.
- The stock check treats a missing equipment record as insufficient stock and raises an `EstoqueInsuficienteError` when any requested quantity exceeds effective availability.
- `atualizarItensEmprestimo` only edits a loan whose status is `ABERTO`. It returns the old item quantities to the effective availability, replaces the item rows, and decrements the new aggregated quantities in one transaction.
- `devolverEmprestimo` changes an open loan to `DEVOLVIDO`, stores the validated offset-aware timestamp sent by the UI (or current server time when legacy clients omit it), and increments available stock for every item. Units marked with a problem open occurrences linked to the loan in the same transaction. A repeated return is rejected, and so is a schedule (`AGENDADO`, error `backend.emprestimos.agendamento_nao_confirmado`), which must be confirmed first; the loan row and item history are retained rather than deleted.
- Stock decrements use an atomic `where quantidadeDisponivel >= quantidade` update, so a failed concurrent decrement aborts the transaction instead of silently reducing stock below the checked amount.
- Administrator equipment updates lock the equipment row, include active-loan item quantities and open maintenance incidents in the capacity check, and reject a total below committed stock, including the reservations of future schedules (`409` `backend.equipamentos.quantidade_reservada`). Open broken incidents must also remain represented in `quantidadeQuebrada`.

### Stock count

- `registrarConferencia` locks the counted equipment and compares the available quantity with the `esperado` sent. If any of them changed during the count, nothing is saved.
- With `corrigir` (`ADMINISTRADOR` only), `quantidadeDisponivel` becomes the counted quantity and `quantidadeTotal` becomes counted + on loan + under repair + broken. Unlike editing the total, this also repairs a record whose parts did not add up.
- The correction is refused when the new total cannot serve future schedules. Each correction writes an `Equipamento` audit row, besides the row of the count.

### Scheduling and reservations

- A loan whose `dataRetirada` is more than 5 minutes in the future is created with `status = AGENDADO`, at most 15 days ahead. `dataAgendada` takes the start; `dataRetirada` holds the same value until confirmation.
- Reservations are evaluated per time window `[start, dataPrevistaDevolucao)`. Windows that do not overlap share the same units: with 20 notebooks, 15 reserved from 10:30 to 11:20 and another 15 from 14:00 to 15:00 fit together.
- The capacity of a model is `quantidadeTotal − quantidadeQuebrada − open maintenance incidents`. The check is a sweep-line over the time windows, and equipment rows are locked in `id` order.
- An `ABERTO` loan occupies units until its `dataPrevistaDevolucao`. An overdue loan, or a legacy loan without `dataPrevistaDevolucao`, keeps occupying units until it is returned.
- Reserved units cannot be lent immediately to someone else.
- Schedules do not change `quantidadeDisponivel`. Confirming the pickup (`PATCH /emprestimos/:id/confirmar-retirada`) is what moves the loan to `ABERTO`, records the actual time in `dataRetirada` and moves the units into the available counter.
- Confirmation is allowed from 30 minutes before the start until the end of the window (`backend.emprestimos.confirmacao_fora_da_janela` outside it), and fails with `backend.emprestimos.unidades_nao_devolvidas` while units needed are still occupied by pending loans; the payload lists those loans.
- `DELETE /emprestimos/:id` removes schedules and in-progress loans registered by mistake; for `ABERTO`, the units go back to `quantidadeDisponivel` in the same transaction (`EDITOR` up to 24 hours after `max(createdAt, dataRetirada)`, `ADMINISTRADOR` with no limit). Returned loans cannot be deleted (`backend.emprestimos.nao_excluivel`). Before pickup, a schedule can change its window and items (`PATCH /emprestimos/:id/agendamento`), with the same availability check.
- Requester, responsible party and note can be corrected (`PATCH /emprestimos/:id/dados`): `EDITOR` up to 24 hours, `ADMINISTRADOR` always, a teacher only the note. After 24 hours only an `ADMINISTRADOR` reduces items without a return.
- Backdated pickup: up to 7 days for `EDITOR`, 24 hours for a teacher, no limit for `ADMINISTRADOR`.
- An early pickup also respects the reservations up to the scheduled start.
- An expired schedule (`AGENDADO` whose window ended without a pickup) is never closed automatically, because the units may have left without a confirmation. An administrator settles it with a required note: `NAO_RETIRADO` (final status, stock untouched) or `RETIRADO` (becomes `ABERTO` at the informed real time and the units leave the shelf; if the pickup was after the window ended, the expected return is left empty). Schedules closed as `NAO_RETIRADO` cannot be deleted.
- Equipment and categories are deactivated, never deleted (`ativo = false`). Equipment: refused while units are on an open loan or any schedule, or a `QUEBRADO`/`MANUTENCAO` occurrence is open. Category: only without active equipment. New loans and schedules refuse inactive equipment. A rename changes the name across history, since records point to the id; names do not repeat (equipment within its category), ignoring case and spaces.
- Registering a maintenance or broken occurrence never fails because of schedules; when the affected units are needed by future schedules, the response carries `agendamentosAfetados`.

### Occurrences

- `criarOcorrencias` receives an array of `numeros` and creates one `Ocorrencia` row per number. The number of supplied entries controls the stock adjustment quantity.
- For `MANUTENCAO` and `QUEBRADO`, creation decrements `Equipamento.quantidadeDisponivel` by the number of supplied entries. For `QUEBRADO`, it also increments `quantidadeQuebrada` by that amount. `OBSERVACAO` does not adjust stock on creation.
- `resolverOcorrencia` rejects an already resolved occurrence, sets `status = RESOLVIDO`, records `resolvidoEm`, and stores `medidasTomadas`. For `MANUTENCAO` and `QUEBRADO`, the `CONSERTADO` outcome increments available stock by one and the `BAIXA` outcome (administrators only) reduces `quantidadeTotal` by one; for `QUEBRADO`, it also decrements broken stock by one.
- Maintenance and broken refuse a repeated number, a number already in an open occurrence of the model and a deactivated model. "07" and "7" are the same number; "s/n" and blank may repeat.
- Updating an occurrence's descriptive fields does not resolve it or adjust stock. Changing the type of an open occurrence moves the unit off or back onto the shelf and the broken count.
- Deleting an open `MANUTENCAO` or `QUEBRADO` occurrence returns one unit to available stock and, for `QUEBRADO`, removes one unit from broken stock. Deleting a resolved occurrence does not reverse the resolution adjustment. `OBSERVACAO` deletion does not adjust stock.

### Users and RFID

- `criarUsuario` and user editing require an email-format `login` (older accounts with another format can still sign in). The API prevents deactivating or demoting yourself and leaving the system without an active administrator.
- **Teacher account:** an `EDITOR` user with `responsavelId`. Its loans always carry that responsible party and the user's name as requester; it changes only that responsible party's loans and the occurrences it created, cannot resolve occurrences, and receives other people's records with the Guest Mode mask. A schedule starts and ends on the same school day, with up to 5 future reservations. The maximum of 40 units per model covers schedules, immediate loans and item edits. An immediate loan's expected return is capped at the end of the day's last lesson (`GradeHoraria` table). See the [API Reference](API_REFERENCE.md#teacher-accounts).
- `criarUsuario` rejects an existing `login`, hashes the supplied password with bcrypt (cost `12`), and stores the hash in `passwordHash`; the plaintext password is not a model field.
- Without a password the account starts with a pending invitation and the person receives a link by email, valid for 7 days. Responsible-party names do not repeat, and one with a pending loan or schedule cannot be deactivated.
- User listing exposes `possuiCartaoRfid` as a boolean derived from `rfidTokenHash`, rather than returning the stored hash. The schema stores only the hash value, which is nullable.
- RFID provisioning first requires the bridge to be enabled and the user to exist, then sends a generated token to the local bridge. Only after a successful bridge response does it store `hashRfidToken(token)` in `rfidTokenHash`; the generated token is returned by that service operation. A disabled bridge returns a service error, and bridge failures/timeouts return service errors.
- Revoking an RFID card sets `rfidTokenHash` to `null`.

### Push notifications

- Loans (including schedules, via the "Novo agendamento" event), returns and occurrences trigger notifications only after the transaction commits; sending never delays or fails the original operation.
- Recipients: active accounts with `nivelAcesso = ADMINISTRADOR` that have a subscription with the matching preference enabled (`notificarEmprestimo`, `notificarDevolucao` or `notificarOcorrencia`), checked at send time. `EDITOR` accounts do not receive these operation notices, and the user who registered the operation does not receive their own notification.
- An occurrence request produces a single notification, even with several patrimony numbers.
- Time reminders (`notificarPrazo`): a teacher account is told about its own loans and reservations, and administrators receive the end-of-shift summary.
- `PUT` upserts the subscription by `endpoint`; `DELETE` removes only the caller's own subscription. Logout removes the device's subscription, "sign out everywhere" removes all of them, and changing or resetting the password removes all of the user's subscriptions.
- A `404` or `410` response from the push service removes the affected subscription.

## Guest Mode public projections

Anonymous `GET /equipamentos`, `/emprestimos`, and `/ocorrencias` responses use explicit backend allowlist serializers. Loans omit requester, responsible party, and note; occurrences omit serial number, issue, description, and remediation; equipment exposes only dashboard-required fields (no foreign-key/audit fields). `GET /responsaveis` and `/usuarios` require authentication. These application projections minimize payloads but are not equivalent to database-provider grants or RLS policies.

## Name retention

At API start and once a day, `DEVOLVIDO` or `NAO_RETIRADO` loans closed more than 12 months ago have `solicitanteNome` replaced with "Aluno" (kept when it is the responsible party), `observacao` and `notaResolucao` erased and `anonimizadoEm` set. Equipment, quantities, dates and responsible party stay. `RETENCAO_NOMES_MESES` changes the period (0 to 120); `0` turns it off.

## Constraints and audit boundaries

Migration `20261022090000_stock_checks_and_fk_indexes` adds database `CHECK` constraints for non-negative equipment counts, `quantidadeDisponivel + quantidadeQuebrada <= quantidadeTotal`, and positive loan-item quantities. Migration `20261022110000_user_session_version` adds `Usuario.sessionVersion` with default `0`; authentication compares it on each request and "sign out everywhere" and password change or reset increment it to revoke prior sessions (signing out on one device stores the `jti` in `SessaoEncerrada`). The session-version change preserves existing users but requires re-login for JWTs issued before it. Migration `20260725225116_add_password_hash_to_usuario` adds required `passwordHash` without a default, so it cannot be applied to an already-populated `Usuario` table without a reviewed backfill strategy. I wrote the check constraints in SQL because the installed Prisma 6 schema language does not support a `CHECK` attribute. The stock migration intentionally fails rather than rewriting legacy rows that violate a check; validate migrations against a disposable/staging database before any production release. Cross-table checks for open loans/incidents remain enforced by transactional services. Migration `20261123120000_loan_scheduling` adds the scheduling checks: `dataPrevistaDevolucao IS NULL OR dataPrevistaDevolucao > dataRetirada`, and an `AGENDADO` loan requires both `dataAgendada` and `dataPrevistaDevolucao`. No check covers the 15-day horizon or other status/date consistency; those rules stay in the transactional services. Grants, RLS policies, PostgREST policies, and other external database/security controls are not represented in the Prisma schema; the actual verification is recorded below.

## Database grants and RLS (verified)

I ran this check on 2026-11-12 in the Neon SQL Editor (primary branch, `neondb` database) by querying `information_schema.role_table_grants` and `pg_class.relrowsecurity` for the `public` schema:

- **Grants:** only the `neondb_owner` role holds privileges on the 10 tables (`AuditLog`, `Categoria`, `Emprestimo`, `Equipamento`, `ItemEmprestimo`, `Ocorrencia`, `PasswordResetToken`, `Responsavel`, `Usuario`, and `_prisma_migrations`): `SELECT`, `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`, `REFERENCES`, and `TRIGGER`. There are no grants to `PUBLIC`, to data-API roles (`anonymous`, `authenticated`), or to any other role.
- **RLS:** disabled (`relrowsecurity = false`) on every table. This is what I expected: I do not expose the database directly to clients, and the API enforces authorization.
- **Consequence:** since only `neondb_owner` can access the tables, the API connects as the schema owner, which can also run DDL (`DROP`, `ALTER`). Optional least-privilege improvement: create an application role limited to `SELECT/INSERT/UPDATE/DELETE` and reserve `neondb_owner` for migrations.

Repeat the check after role changes or after enabling Neon features that create roles (such as the Data API). I created the `PushSubscription` table after this check, through a migration applied with the same schema-owner role; it still has to be included, along with `SessaoEncerrada`, `GradeHoraria`, `Conferencia` and `ConferenciaItem`, in the next review.
