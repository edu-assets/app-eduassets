# eduAssets official documentation

> **Official version 2.1.0, released 2026-12-23.** This is the technical document of the project: sections 1 to 10 show how the system works inside, and sections 11 to 16 how I developed it. The code samples come from the repositories, shortened where you see `...`. Identifiers are in Portuguese, the language of the code.

eduAssets manages equipment loans and reservations at a public school in Brazil. Technically, it is a web application with four parts: a React app, a Node.js API, a PostgreSQL database and a website with the documentation. The central problem is concurrency and consistency: several people register loans at the same time, and the number on the screen has to match the shelf.

To learn how to use the screens, read the [User manual](USER_MANUAL.md).

## 1. Technical overview

| Part | Repository | Technologies | Responsibility |
|---|---|---|---|
| App | `app-eduassets` | React 19, TypeScript 7, Vite 8, Tailwind CSS 4 | Interface, screen state, early warnings |
| API | `api-eduassets` | Node.js 22, Express 5, Prisma 6, Zod 4 | Rules, permissions, transactions, notifications |
| Database | `api-eduassets/backend/prisma` | PostgreSQL 18 | Data, integrity, locks |
| Website | `site-eduAssets` | React, React Router with pages generated at build time | Presentation and guide reader |
| Guides | `docs-eduassets` | Markdown in Portuguese and English | Single source of the documentation |

Code size, tests not included:

| Part | TypeScript files | Lines |
|---|---|---|
| App | 205 | 20 thousand, plus 12.8 thousand of CSS |
| API | 91 | 7.5 thousand |
| Website | 62 | 3.3 thousand |

One idea organizes every part: **the app helps, the API decides, the database guarantees.**

- **The app helps.** It works with the data it already has and warns early that there are not enough units.
- **The API decides.** It does the math again with the data in the database, because the screen may be out of date or may have been bypassed.
- **The database guarantees.** It refuses an impossible number, even if the API has a bug.

## 2. Architecture

```text
Browser
   │
   ├── eduassets.tech         website     Cloudflare, static files
   ├── docs.eduassets.tech    guides      Cloudflare, static files
   └── app.eduassets.tech     app         Cloudflare, static files
          │
          │  HTTPS, JSON and a session cookie
          ▼
       api.eduassets.tech
       Cloudflare ──► Nginx ──► Docker container with the API (Node.js)
                                   │
                                   │  encrypted connection
                                   ▼
                                PostgreSQL on Neon
```

The browser never talks to the database. The app is a set of static files with no server of its own, and only the API holds state and rules.

**Why the app is separate from the API.** The API runs on a virtual machine with 1 GB of memory. If it also served the screens, every visit would use that machine. With the files on a CDN, the machine only handles data. The price is two releases in the right order (API before app) and CORS between the two addresses.

**Why a single process.** The API keeps the most requested lists, the change feed, the reminders and session activity in memory. That removes the need for Redis and a message queue, two more pieces to maintain. In return, two copies of the API side by side would not work without moving that memory to a shared place.

## 3. One operation, end to end

An operator lends 3 notebooks. This is the full path, with the files involved.

### In the app

1. `EmprestimoPainel.tsx` holds the form and checks the required fields.
2. `agendamento.tsx` works out whether the 3 notebooks fit until the due time. If they do not fit now, it offers the next free time.
3. `loanStore.ts` creates a `chaveEnvio`, a code unique to that attempt.
4. `apiClient.ts` sends `POST /emprestimos` with the session cookie.

### In the API

5. `app.ts` runs the general filters: security headers, allowed origin, log, body size and request limit.
6. `requireAuth` validates the cookie, looks the account up in the database and checks that the session is still valid.
7. If the account belongs to a teacher, `preencherEmprestimoDoProfessor` replaces the responsible person and the requester with the account's own data, whatever was sent.
8. `validateBody` checks types and sizes against a Zod schema.
9. The controller looks for the `chaveEnvio`. If it has already answered that key, it returns the same answer and does not save again.
10. `criarEmprestimo` decides between an immediate loan and a reservation, and opens the transaction.

### In the database, inside the transaction

```ts
return runTransaction(async (tx) => {
  // ...
  const quantidadesSolicitadas = agruparQuantidades(itens);
  await bloquearEquipamentos(tx, quantidadesSolicitadas.keys());
  await exigirEquipamentosAtivos(tx, quantidadesSolicitadas.keys());
  const disponibilidade = await carregarDisponibilidade(
    tx, quantidadesSolicitadas.keys(), agora,
  );
  exigirDisponibilidade(disponibilidade, quantidadesSolicitadas, plano.janela, /* ... */);

  const emprestimo = await tx.emprestimo.create({ /* loan and items */ });

  // A reservation does not touch the shelf. Only the pickup confirmation moves units out.
  if (!plano.agendado) await decrementarComSeguranca(tx, quantidadesSolicitadas);
  await writeAuditLog(
    tx, actorId, 'CREATE', 'Emprestimo',
    emprestimo.id, campos, /* ... */
  );
  return emprestimo;
});
```

The order matters: lock, read, check, save, take the units off the shelf and record the author. If one step fails, nothing is saved.

### After saving

11. The API drops the lists it had in memory and answers `201`.
12. The change enters the sync feed, and administrators get a notification that never delays the answer.
13. The app reloads its lists. Other open tabs find out on their next check and reload only what changed.

## 4. Domain and algorithms

### The stock equation

Each model has a total, and every unit is in one of these places:

```text
total = on the shelf + on loan + in maintenance + broken
```

| Term | Where it lives |
|---|---|
| Total, shelf and broken | Columns of `Equipamento` |
| On loan | Sum of `quantidade - quantidadeDevolvida` over open loans |
| In maintenance | Number of open maintenance incidents |

The shelf quantity could be derived from the others. I store it on purpose: taking units out becomes a conditional update on a single row, and reads are cheap. The risk is that the number drifts, which is why there are the locks in section 6, the constraints in section 7 and the random test in section 10.

### States of a loan

```text
                 confirm pickup
   AGENDADO ──────────────────────────► ABERTO ──── return all ─────► DEVOLVIDO
   (scheduled)                          (open)                        (returned)
      │                                  ▲  │                             │
      │ the window ended, no pickup      │  └─ return part:               │
      ▼                                  │     stays open                 │
   NAO_RETIRADO                          └───────────── undo ─────────────┘
   (not picked up)
```

No timer changes the state. When a reservation passes its time, maybe nobody came, or maybe someone took the equipment without confirming. The system has no way to know, so it shows the reservation as expired, and an administrator resolves it with a required note.

### Availability by time window

A reservation takes units during an interval that includes its start and excludes its end. A loan that ends at 09:30 does not get in the way of one that starts at 09:30. To know whether a request fits, what matters is the **peak occupation** inside the requested window:

```text
capacity = total - broken - open maintenance
free     = capacity - peak occupation in the window
```

The peak comes from a sweep line: each reservation becomes two events, one that adds and one that subtracts, and I walk through the events in time order.

```ts
export function picoOcupacao(
  intervalos: readonly IntervaloOcupacao[],
  janela: Janela,
): number {
  const eventos: Array<[instante: number, delta: number]> = [];
  for (const intervalo of intervalos) {
    const inicio = Math.max(intervalo.inicio, janela.inicio);
    const fim = Math.min(intervalo.fim, janela.fim);
    if (inicio < fim && intervalo.quantidade > 0) {
      eventos.push([inicio, intervalo.quantidade], [fim, -intervalo.quantidade]);
    }
  }
  // At the same instant, releases come before acquisitions.
  eventos.sort((a, b) => (a[0] - b[0]) || (a[1] - b[1]));
  let atual = 0;
  let pico = 0;
  for (const [, delta] of eventos) {
    atual += delta;
    if (atual > pico) pico = atual;
  }
  return pico;
}
```

**Example.** Capacity of 15 tablets, with a new request for 4 units from 09:00 to 10:00.

| Existing reservation | Time | Units |
|---|---|---|
| A | 08:40 to 09:30 | 10 |
| B | 09:30 to 10:20 | 12 |

| Instant | Event | In use |
|---|---|---|
| 09:00 | A is already running | 10 |
| 09:30 | A ends (-10) | 0 |
| 09:30 | B starts (+12) | 12 |

The peak is 12, 3 are left, and the request for 4 is refused. The cost is that of sorting, `O(n log n)` in the number of reservations of the model.

Two details complete the rule:

- **Overdue loans.** They hold their units until infinity. The system does not promise for tomorrow what should have come back yesterday.
- **Next free time.** Occupation only drops when some window ends. It is enough to test the current moment and the end of each interval, instead of walking the clock minute by minute.

The function is pure: numbers in, a number out. The app has a copy to answer at once, and the API's version is the one that counts.

### Rules with deadlines and limits

| Rule | Operator | Teacher | Administrator |
|---|---|---|---|
| Register a past pickup | Up to 7 days | Up to 24 hours | No limit |
| Correct, reduce or delete | Up to 24 hours | Up to 24 hours, own loans only | Always |
| Undo a return | Their own, within 10 minutes | Their own, within 10 minutes | Always |
| Units per model | No limit | 40 | No limit |
| Reservations | Up to 15 days ahead | Within one school day, up to 5 upcoming | Up to 15 days ahead |

Reducing a quantity has a deadline because taking units off the record without a return would hide equipment that never came back. After that, the way is to register the return.

### Stock count

A person counts the shelf, and each item sent carries two numbers: what the system showed and what the person counted. The API locks the equipment and compares the first number with the database. If someone lent or returned units during the count, it answers `409 estoque_mudou` with the affected models and saves nothing. This is optimistic concurrency control: instead of freezing the stock while someone counts, the system detects that the count is stale.

### School timetable

The school thinks in lessons, not in hours. The timetable holds the shifts and the lessons of each one, and from it come the due time in lessons, the end of the teacher's day and the end-of-shift summary. The math uses the `America/Sao_Paulo` time zone, so a device set to another zone does not change a due time.

## 5. Frontend

### Organization

| Folder in `src` | Contents |
|---|---|
| `app` | Shell: menu, header and list of panels |
| `features` | One folder per feature: `emprestimo` (loans), `devolucao` (returns), `controle` (incidents), `cadastros` (records) and others |
| `core` | What does not depend on a screen: API client, state, session, routes, language, notifications |
| `shared` | Reused components, hooks and forms |
| `styles` | Colors, spacing, sizes and CSS components |

I organized it by feature, not by file type. To change returns, I open one folder. The rules in `core` do not depend on React, and that is what made it possible to replace the whole screen layer without rewriting the logic.

### Startup

`main.tsx` follows a fixed order: theme, language, password recovery link, shell, session, panels and, last, navigation. The theme comes first so the screen does not flash. The recovery code leaves the address before any analytics tool loads. Navigation waits until every panel is ready to listen.

### Mounted panels and contained failures

```tsx
{PAINEIS.map(([id, Painel]) => (
    <Secao key={id} id={id}>{pronto && <Barreira><Painel /></Barreira>}</Secao>
))}
```

All panels stay mounted, and navigation shows one at a time. A half-filled form is still there when the person checks the stock and comes back. Each panel is wrapped in a `Barreira`, a React error boundary: if it breaks, only that panel shows the error.

Routes use the fragment of the address (`#app/devolucoes`), which is never sent to the server. Reloading the page never gives "not found", and the server only has to deliver files.

### State without a library

Each set of data lives in a plain module, with the data, the functions that change it and a list of subscribers. One hook connects the module to React:

```ts
export function useAssinatura(...stores: Assinar[]): void {
    const [, avisar] = useReducer((n: number) => n + 1, 0);
    const iniciais = useRef(stores);
    useEffect(() => {
        const cancelar = iniciais.current.map((assinar) => assinar(() => avisar()));
        // A store may have changed between the first render and this subscription.
        avisar();
        return () => cancelar.forEach((c) => c());
    }, []);
}
```

The modules already existed, with tests, before React. A state library would have meant rewriting them without solving a problem I had.

### Answers out of order

Two reads of the same list can be in flight at once, and the older one can arrive last. Each read gets a number, and an answer is applied only if no newer read has been applied yet:

```ts
export function criarLeituraOrdenada() {
    let ultimaIniciada = 0;
    let ultimaAplicada = 0;
    return {
        iniciar: (): number => ++ultimaIniciada,
        podeAplicar: (id: number): boolean => {
            if (id < ultimaAplicada) return false;
            ultimaAplicada = id;
            return true;
        }
    };
}
```

The same care applies to switching accounts. Each session has a version, and an answer requested by the previous person is dropped. When someone signs in or out in one tab, the others hear about it through `BroadcastChannel` and reload.

### Sync between screens

`liveSync.ts` asks the API what changed since the last mark it knows, and reloads only the affected lists.

| Situation | Behavior |
|---|---|
| In use | Checks every 30 seconds |
| Nothing changes | Slows down to 60, 120 and 300 seconds |
| 10 minutes without use, or hidden tab | Stops, and resumes on the first touch |
| Network failure | Waits 30, 60 and 120 seconds |
| Every 60 minutes | Reloads everything, to be safe |

I chose this over a WebSocket. The person who saves sees the new data at once, and a 30-second delay on other screens does no harm at a counter. In return, I do not keep one connection per tab or connection state on the server.

### Design as code

Colors are named by role, such as "warning" or "secondary text", and the value changes with the theme. Tailwind only knows the project's own values. A test, `designTokens.test.ts`, fails if someone writes a loose color, a size outside the scale or a style directly in a component. Visual consistency does not depend on my memory.

The texts live in two files, Portuguese and English, with the same keys. Portuguese ships with the app, and English is downloaded only by those who use it.

### Performance

| Measure | Before | After |
|---|---|---|
| Icon font | 3.96 MB | 35 kB |
| Initial JavaScript, compressed | 235 kB | 197 kB |

The `subset-icons.mjs` script trims the font to the icons the code uses, and a test fails if one is missing. The calendar, Excel, PDF and document reader are downloaded when needed.

## 6. Backend

### Layers

```text
route ──► middlewares ──► controller ──► service ──► Prisma ──► PostgreSQL
          who? format?    HTTP           rules       SQL
```

The service knows nothing about HTTP. `criarEmprestimo` receives data and a person, and a test can call it without starting a server.

### Concurrency

This is the most important part of the system. Two people ask for the last tablet in the same second. Checking and then saving is not enough: both read "1 left", both pass and both save. I use three safeguards, and each one covers a different mistake.

**1. Row lock.** The second transaction waits for the first to finish, and only then reads.

```ts
export async function bloquearEquipamentos(
  tx: TxClient,
  equipamentoIds: Iterable<number>,
) {
  const ids = [...new Set(equipamentoIds)].sort((a, b) => a - b);
  if (ids.length === 0) return;
  await tx.$queryRaw(
    Prisma.sql`SELECT id FROM "Equipamento"
               WHERE id IN (${Prisma.join(ids)})
               ORDER BY id FOR UPDATE`,
  );
}
```

The ascending order avoids a deadlock. Without it, a person lending a notebook and a tablet could hold the notebook while waiting for the tablet, and another could hold the tablet while waiting for the notebook. When everyone follows the same order, one waits and both finish.

**2. Conditional update.** Units leave the shelf only if there are still enough. If not, the whole transaction is undone.

```ts
const resultado = await tx.equipamento.updateMany({
  where: { id: equipamentoId, quantidadeDisponivel: { gte: quantidade } },
  data: { quantidadeDisponivel: { decrement: quantidade } },
});
return resultado.count === 1;
```

**3. Database constraint.** A `CHECK` refuses the impossible number, wherever it comes from (section 7).

### Sending again without duplicating

If the connection drops after saving and before the answer, the person clicks again. The app repeats the same `chaveEnvio` while the content is the same, and the API keeps the answer to each key for 10 minutes:

```ts
const envios = criarLeituras(10 * 60_000, 200);

export async function criar(req: Request, res: Response): Promise<void> {
  const { chaveEnvio, ...dados } = req.body;
  const registrar = () => registrarEmprestimo(req, dados);
  res.status(201).json(
    await (chaveEnvio
      ? envios.ler(`${req.user!.sub}:${chaveEnvio}`, registrar)
      : registrar()),
  );
}
```

What is kept is the promise of the answer, not just the result. Two simultaneous sends with the same key wait for the same save. A refused attempt is not kept, so the person can correct it and send again.

### Lists in memory

Opening the app used to cost 16 database queries, and every change made all tabs read everything again. Now the API keeps the lists that every screen shows: the database is read once per change, with any number of tabs. A test measures it: 16 queries on the first opening and none on the next ten.

The hard part of a cache is invalidation. Instead of trusting every service to remember, I wrapped the transaction function:

```ts
const transacao = prisma.$transaction.bind(prisma);
Object.defineProperty(prisma, '$transaction', {
  value: (...args) => transacao(...args).finally(descartarLeituras),
  // ...
});
```

Every transaction, from any service, drops the lists when it ends, even with an error. The other rules:

- The cache is only for display. Stock, due times and permissions are always checked in the database.
- A read that started before a drop is not kept.
- The memory holds the full list, and each role's mask is applied on the way out.
- There are at most 20 lists, for up to 5 minutes.

### Change feed

`GET /sync/estado?desde=X` answers which subjects changed, without querying the database. During a request, each write notes its subject in a collector (`AsyncLocalStorage`). The note is published only when the response ends, that is, after the transaction is committed. If it were published earlier, a tab could read the old list again and believe it was up to date. The feed keeps the last 1,000 changes, and anyone further behind is told that everything changed.

### Audit

`writeAuditLog` records who did it, which action, which record, which fields and the numeric values before and after, **in the same transaction** as the change. If the audit fails, the operation fails. Names and free text are left out.

### Reminders

An internal clock checks a schedule in memory every 30 seconds: 15 minutes before a reservation, 10 before a return, when a loan becomes overdue and at the end of a shift. The schedule is read again only when a loan changes, so the clock does not wake the database. Delivery uses Web Push and never delays or undoes a loan.

### Errors

The API answers with a key, such as `backend.emprestimos.ja_devolvido`, and the app translates it into the language on screen. An unexpected error becomes a 500, and the log keeps only its type, because the message may carry personal data.

| Code | When |
|---|---|
| 400 | Wrong format or a value outside the rules |
| 401 and 403 | No session; signed in, but not allowed |
| 409 | Conflict with the current state, such as returning twice |
| 429 | Too many requests |
| 503 | Database or email unavailable |

The routes are in the [API reference](API_REFERENCE.md).

## 7. Database

### Model

```text
Categoria     1 ── N  Equipamento
Equipamento   1 ── N  ItemEmprestimo   N ── 1  Emprestimo
Responsavel   1 ── N  Emprestimo
Responsavel   1 ── 1  Usuario          (teacher account)
Equipamento   1 ── N  Ocorrencia
Emprestimo    1 ── N  Ocorrencia       (problem found on return)
Conferencia   1 ── N  ConferenciaItem  N ── 1  Equipamento
```

| Group | Tables |
|---|---|
| Catalog | `Categoria` (category), `Equipamento` (equipment), `Responsavel` (responsible person) |
| Movement | `Emprestimo` (loan), `ItemEmprestimo` (loan item), `Ocorrencia` (incident) |
| Accounts | `Usuario` (user), `PasswordResetToken`, `PushSubscription`, `SessaoEncerrada` (ended session) |
| Support | `AuditLog`, `GradeHoraria` (timetable), `Conferencia` and `ConferenciaItem` (stock count) |

`ItemEmprestimo` exists because a loan has several pieces of equipment, and a piece of equipment appears in several loans. It also holds what belongs to the combination: how many units went out and how many came back. That is what makes partial returns possible.

### Integrity in the database itself

```sql
ALTER TABLE "Equipamento"
  ADD CONSTRAINT "Equipamento_stock_quantities_check"
  CHECK (
    "quantidadeTotal" >= 0
    AND "quantidadeDisponivel" >= 0
    AND "quantidadeQuebrada" >= 0
    AND "quantidadeDisponivel" + "quantidadeQuebrada" <= "quantidadeTotal"
  );
```

Other constraints prevent returning more than went out, a due time before the pickup, a reservation without start and end, two users with the same login and two accounts for the same teacher. Prisma 6 does not write `CHECK` in the schema, so they live in the SQL of the migrations, with a comment in the schema pointing there.

### Indexes

I created indexes for the questions the system asks, not for columns:

| Index | Question |
|---|---|
| `Emprestimo(status, dataAgendada)` | Which reservations are coming up? |
| `Emprestimo(dataRetirada, id)` | What is the next page of the history? |
| `ItemEmprestimo(equipamentoId, emprestimoId)` | Who has this equipment? |
| `Ocorrencia(equipamentoId, status, tipo)` | How many open maintenance incidents? |
| `AuditLog(entity, entityId, createdAt)` | What happened to this record? |

I also removed two. The quantity indexes changed with every loan, and no query used them.

### Cursor pagination

The history does not ask to "skip 100 rows", but for "the 50 after this one". Skipping makes the database read and discard everything before, and a new record shifts the pages. The tie-break by `id` covers two pickups at the same instant:

```ts
OR: [
  { dataRetirada: { lt: ancora.dataRetirada } },
  { dataRetirada: ancora.dataRetirada, id: { lt: ancora.id } },
]
```

### Schema evolution

There are 18 migrations, numbered and stored with the code. The rule is to add, not to remove: the previous version of the API must work with the new database, because rolling back the code does not undo a migration. When a column has to go, the code stops using it in one version, and it disappears only in the next.

The fields of each table are in the [Data model](DATA_MODEL.md).

## 8. Security and privacy

### Session

Sign-in compares the password with a bcrypt hash of cost 12. If the account does not exist, the comparison still happens, against a fake hash, so the response time does not reveal which emails have an account. The session is an 8-hour JWT inside an `HttpOnly`, `Secure`, `SameSite=Lax` cookie: the page's JavaScript cannot read it.

A JWT is valid until it expires, and that is a problem when someone clicks Sign out. I solved it with two mechanisms:

- **Session version.** Each account has a number, repeated in the token. Changing the password or deactivating the account increases it, and every old token stops working.
- **Ended sessions.** Signing out on one device stores the identifier of that token until it expires. If the list cannot be read, the API refuses the request.

### Permissions

There are four layers, from the widest to the finest:

1. **Route:** `requireAuth`, `requireAdmin` or `optionalAuth`.
2. **Record owner:** a teacher cannot return a colleague's loan by changing the number in the address.
3. **Rule in the service:** deadlines and administrator-only actions.
4. **Mask on the way out:** what each role receives.

The mask builds a new object with only the allowed fields:

```ts
export function publicLoan(value: PublicLoan) {
  return {
    id: value.id, status: value.status, dataRetirada: value.dataRetirada,
    // ...
    // Names, notes and authorship are left out on purpose.
    solicitanteNome: 'Convidado', observacao: null,
    responsavelId: null, responsavel: null,
    itens: value.itens.map((item) => ({ /* equipment and quantity */ })),
  };
}
```

The difference matters. If I create a column tomorrow, visitors will not see it until someone adds it here. A list of what is allowed fails on the safe side.

### Defenses

| Attack | Defense |
|---|---|
| SQL injection | Queries always use parameters |
| Script inserted in text (XSS) | React escapes values, the guides go through DOMPurify and a CSP blocks unknown scripts |
| Request forged by another site (CSRF) | `SameSite` and an `Origin` check on every write |
| Mass attempts | Limits per account and per address on sign-in, password recovery and general use |
| Vulnerable dependency | Weekly audit, with fixes proposed automatically |

Found a vulnerability? The contact is in [security.txt](https://eduassets.tech/.well-known/security.txt). Please write there before opening a public report.

### Privacy by design

- **Store little.** There is no field for ID or phone numbers, and the requester is already filled in as "Aluno" (student).
- **Show little.** Visitors get no names, and teachers see only their own records in full.
- **Erase on time.** A daily routine erases the requester's name and the notes 12 months after a loan is closed. The numbers stay for the reports.
- **Leave no trace on the device.** School computers are shared, so the lists are not stored in the browser.
- **Ask first.** Google Analytics loads only after consent.

## 9. Infrastructure and delivery

### Where each part runs

| Part | Where | Release |
|---|---|---|
| App and website | Cloudflare Workers, files only | A push to `main` builds and publishes |
| Guides | Cloudflare Pages | A push to `main` publishes |
| API | Docker on a 1 GB virtual machine | The machine fetches the new version |
| Database | Neon, managed PostgreSQL | Migrations during the API deploy |

### Working with 1 GB

The database lives outside the machine. The Docker image is built in stages, and the final one carries only what the API needs to run, without a compiler or migration tools. The container runs as a regular user, with a read-only disk, no system privileges and a 384 MB limit: a memory leak restarts the API instead of taking the machine down. At rest it uses less than 50 MB.

Neon turns the compute off after about 5 minutes without queries and charges for the time it is on. That is why there are two health checks: `/health` asks whether the process is alive and does not touch the database, and `/ready` queries the database and is used only by the deploy and a few checks a day.

### Continuous integration

On every push, GitHub creates an empty PostgreSQL, applies all migrations, runs unit and integration tests, builds the Docker image, starts the API and asks `/ready`. For the app, it runs type checks, tests, the build and browser tests.

### API deploy

The machine itself looks for a new version every 5 minutes. GitHub needs no key to enter it.

```text
new version on main?
   └─► did the tests pass for this exact commit?
          └─► build the image
                 └─► any migration? take an encrypted backup and apply it
                        └─► replace the container
                               └─► did /ready answer within 3 minutes?
                                      ├─ yes: the new one stays
                                      └─ no: go back to the previous one and mark the commit
```

### Backup and monitoring

The backup runs daily and is encrypted before leaving the machine, with an external copy. The machine can close the file but not open it: the key that decrypts it is kept elsewhere. Monitoring looks from the inside (disk, memory, errors, backup age) and from the outside (public addresses and certificate), because a machine that is off cannot tell you so.

The procedures are in [Hosting](Hosting.md), [Deployment](DEPLOYMENT.md) and [Operations and recovery](OPERATIONS_AND_RECOVERY.md).

## 10. Tests

| Type | Amount | What it proves |
|---|---|---|
| Unit, app | 864 | Isolated rules and components |
| Unit, API | 322 | Rules without a database |
| Integration, API | 49 | Transactions and locks on a real PostgreSQL |
| Browser, app | 83 flows | A person clicking, with a simulated API |
| Visual | 216 pictures | Each screen in light, dark, English and mobile |
| Website | 14 unit and 21 browser | Pages, guide reader and consent |

Some tests protect the whole project rather than one function:

- **Random stock.** 120 rounds of three random simultaneous operations: lend, reserve, return in part, undo, break, repair, count. After each round, the stock equation must hold. If it fails, the message carries the seed, and the same sequence can be repeated.
- **Permission matrix.** It calls every route with every role. A new route without protection shows up here.
- **Query count.** It fails if a screen starts reading more from the database.
- **Visual standard.** It refuses colors, sizes and icons outside the system.

axe checks contrast and field names on every screen, in both themes. It does not replace testing with people who use a screen reader, which I have not done yet.

## 11. Development history

Dates, commits and numbers come from the Git history of the repositories.

### Starting point

Control was done on paper sheets. Paper is fine for taking notes, but it does not say how many notebooks are free now, who has each one, or whether there will be 30 tablets on Thursday at 10:40. The first commit is from 2026-06-25, and the first goal was modest: a loan form and a list of what was out.

### Three foundations for the same app

| Phase | Period | Foundation | How I did it |
|---|---|---|---|
| 1. JavaScript | 2026-06-25 to 08-04 | HTML, CSS and plain JavaScript | By hand, screen by screen |
| 2. TypeScript | 2026-08-05 to 08-07 | TypeScript and Vite, no framework | By hand, module by module |
| 3. React | 2026-12-22 | React 19 and Tailwind CSS 4 | With Claude Code, with a plan, tests and review |

| Milestone | Files | Interface and logic | `index.html` |
|---|---|---|---|
| Before TypeScript | 85 `.js` | 3.8 thousand lines | 2.2 thousand lines |
| TypeScript done | 86 `.ts` | 4.7 thousand lines | 2.2 thousand lines |
| Before React | 177 `.ts` | 19.6 thousand lines | 2.7 thousand lines |
| React done | 191 `.ts` and `.tsx` | 18.1 thousand lines | 49 lines |

**Plain JavaScript.** I started with the interface, with every screen in one `index.html` and no build step. On July 20 I created the API with Express, Prisma and PostgreSQL, and on July 22 I connected the two parts. On July 24 and 25 I reorganized the code by feature, the structure I still use. That foundation was good for finding out what the school needed. Its limit: a misspelled field only showed up when someone clicked.

**TypeScript.** I converted from the inside out: shared functions first, then the screens, with `.js` and `.ts` files living together. The compiler revealed implicit conversions and elements that might not exist on the page. To convert each module, I had to understand every piece of data that went through it.

**React.** The app grew four times larger on the TypeScript foundation. Each screen still built HTML as text, reattached events and updated elements by hand, and an error in one panel could take down the others. The migration followed this order:

1. Photograph the screens of the previous version, with each role, on desktop and mobile, in light and dark themes.
2. Create the shared components without touching the rules.
3. Replace one screen at a time, keeping the CSS.
4. Mount the whole app in React and remove the old code.
5. Move the layout to Tailwind, bound to the same colors and sizes.
6. Audit each area and fix what turned up.

What made this possible was the separation done in July. The rules in `core` did not depend on the screen and went through the three phases almost untouched. The full story, with the commits, is in [From JavaScript to React](EVOLUTION.md).

### How the architecture grew

| When (2026) | Version | What changed in the construction |
|---|---|---|
| July | 0.x | API with Prisma, stock changes in a transaction, sign-in and guest mode |
| August | 0.9 | TypeScript, tests with Vitest, two languages, sign-in by RFID card |
| Oct 22 | Before 1.0 | System audit: locks on loans and incidents, `CHECK` in the database, session revocation, Docker and CI with PostgreSQL |
| Oct 23 | Before 1.0 | First deployment: Cloudflare, Nginx, virtual machine and Neon |
| Oct 27 | Before 1.0 | One repository becomes three, with the app and the guides separated from the API |
| Oct 28 | 1.0 | Session only through a protected cookie, authorship recorded in the same transaction |
| Nov 12 | 1.1 and 1.2 | Scheduled backup, monitoring, automatic deploy with rollback |
| Nov 12 and 13 | 1.3 to 1.5 | Notifications, sync between screens, history with cursor pagination |
| Nov 23 | 1.7 | Reservations by time window, with peak occupation and ordered equipment locks |
| Dec 16 | 1.9 and 1.10 | New design with tested rules, partial returns, teacher accounts |
| Dec 22 | 2.0 | React, browser tests, invitations, usage report, erasing of names |
| December | 2.1 | Editable timetable, stock count, lists in memory, sending again without duplicating |

The website followed a similar path: it was born in Astro on October 6 and moved to React and Tailwind on December 8, two weeks before the app.

## 12. Problems that changed the project

Much of the current design was born from a defect or a limitation. These are the cases that changed the code the most.

### The unit that came back twice

- **Symptom.** If two people resolved the same incident at the same time, the unit could go back to the shelf twice. The October audit found this by reading the code.
- **Cause.** Taking units out for a loan was already conditional, but resolving an incident did not check, when saving, that it was still open. There was a transaction, and even so both read the old state.
- **Solution.** Lock the row with `FOR UPDATE` and change the state only if it is still the expected one. The `CHECK` in the database arrived on the same day.
- **What stayed.** A transaction guarantees all or nothing, but it does not organize the queue.

### The reservation that does not touch the shelf

- **Symptom.** When I created reservations, the conditional update was no longer enough.
- **Cause.** A reservation does not change the shelf quantity. Two simultaneous reservations for the same time would not compete for any row, and both would pass.
- **Solution.** Every availability check first locks the equipment rows, in ascending `id` order, even when it will not change them.
- **What stayed.** The equipment row became the ticket for the queue. A test draws simultaneous operations on every push to check it.

### The database that never slept

- **Symptom.** Neon charges for the time the compute is on, and it stayed on all day, even with the school closed.
- **Cause.** Two innocent questions every 30 seconds: Docker's health check and the sync of open tabs. Both queried the database.
- **Solution.** The health check stopped touching the database, and the sync started answering from a feed in memory. The app also stops asking when nobody is using it.
- **What stayed.** A cheap query repeated forever is not cheap. In 2.1, the same idea reached the lists.

### The firewall that did not count

- **Symptom.** The API answered from inside the machine and not from outside, with the ports open in the firewall.
- **Cause.** The system image came with a rule that refused everything, placed before mine. The firewall reads from top to bottom.
- **Solution.** Insert the rules for ports 80 and 443 before the block.
- **What stayed.** Check what is in effect, not what I wrote. The layered diagnosis became a chapter of the [Hosting](Hosting.md) guide.

### One error took down every screen

- **Symptom.** A failure in one panel could leave others unresponsive.
- **Cause.** All screens shared the same page and updated elements by hand.
- **Solution.** One `Barreira` per panel, in the migration to React.
- **What stayed.** Containing a failure is worth more than trying to foresee them all.

### The repeated click

- **Symptom.** On an unstable connection, a loan could be registered twice.
- **Cause.** The save worked and the answer was lost on the way. The person, rightly, clicked again.
- **Solution.** The `chaveEnvio`, which makes the repetition return the record that already exists.
- **What stayed.** Every test at the time passed. A test only catches what someone thought of asking.

### A whole school behind one address

- **Symptom.** The request limit counted by network address, and the whole school reaches the internet through the same one. Many people using it together could exhaust the limit.
- **Cause.** The limit confused many people using the system with one person abusing it.
- **Solution.** People with a session count by their own account, with the cookie signature checked first. Only visitors share the address limit.
- **What stayed.** A protection has to know the place where it will work.

### 4 MB to draw icons

- **Symptom.** Each first visit downloaded 3.96 MB of icons alone, more than ten times the app's initial code.
- **Cause.** The font came complete, with thousands of drawings, and the app uses fewer than two hundred.
- **Solution.** A script trims the font, and a test fails if an icon in use is left out.
- **What stayed.** Measuring before optimizing shows where the weight really is.

## 13. Working method

### Principles

1. **The problem comes before the technology.** Each feature answers something that happened at the counter.
2. **An error should be impossible, not unlikely.** The warning helps, the API refuses, the database blocks.
3. **When in doubt, the system closes.** If a session cannot be confirmed, the request is refused.
4. **The simplest solution that solves the whole problem.** Every extra piece has to be updated, watched and explained.
5. **Measure before optimizing.** Several performance ideas were dropped because measuring showed they were not worth it.
6. **One rule, one place.** The accepted exception is the availability math, which exists in the app to warn and in the API to decide.

### Cycle of a version

1. Watch how the system is used and write the plan, with what goes in and what stays out.
2. Work on a branch, with one commit per subject.
3. When fixing a bug, write the failing test first.
4. Run all tests and review the screens in light, dark, English and mobile.
5. Update the version number everywhere, with a script that also checks it.
6. Release in this order: API, guides, app and website.
7. Check it live.

The API goes first because it understands the old app, but the new app may ask for something the old API does not know.

### Documentation next to the code

The guides live in their own repository, in Portuguese and English. The app reads a version pinned by commit and has a local copy as a fallback. Continuous integration fails if the copy and the original diverge. A rule change without a guide change becomes visible.

## 14. Use of artificial intelligence

The idea, the business rules and the decisions are mine, and I wrote the first two phases of the app by hand. I have used Claude Code, Anthropic's programming tool, since October: first on the website, then on the performance of the API. It wrote most of the code of the React migration and of the most recent features, and helped write this document from the code.

| With me | With Claude Code |
|---|---|
| What to build and what to refuse | Survey and proposed plan |
| Rules, limits, permissions and privacy | Code of the screens, the API and the tests |
| Visual standard and critique of the screens | Picture comparison and audit by area |
| Approval of the plan and of the release | Commits separated by subject |

Control comes from the process: a plan approved beforehand, work outside `main`, tests that must pass and a release only on my order. The tool was productive because there was already an organized system, with types, separated rules and tests. What goes live is my responsibility.

## 15. Technical decisions

| Decision | Alternative | Why I chose it | What I give up |
|---|---|---|---|
| PostgreSQL | A document database | Relations, transactions and `CHECK` protect the stock | More care when changing the structure |
| Row lock | `Serializable` isolation | A wait of milliseconds, without asking to try again | I must remember the lock order |
| Counting by model | One record per unit | Fast registration at the counter | I do not know which unit is with whom |
| Storing the shelf quantity | Always computing it | Conditional update on one row | It can drift, hence the locks and tests |
| Periodic check | WebSocket | No open connection per tab | Up to 30 seconds of delay on other screens |
| Process memory | Redis | One less piece in 1 GB | Works with a single copy of the API |
| `HttpOnly` cookie | Token in `localStorage` | Page scripts cannot reach the session | Needs protection against CSRF |
| My own state modules | Redux | They already existed, with tests | No ready-made inspection tools |
| Static files | Next.js | The app sits behind a sign-in, and there is no server to render it | Nothing is drawn before the JavaScript |
| Express | NestJS | Small and familiar, and the bottleneck is the network to the database | The layers depend on discipline |
| The machine fetches the deploy | GitHub pushes it | No key to the machine outside it | Up to 5 minutes of waiting |

## 16. Limits and next steps

- **It counts by model, not by unit.** The system knows that 3 of 20 notebooks are out, but not which ones. Tracking by number is the next big feature.
- **One process.** The API's memory assumes a single copy. Growing to several requires shared storage.
- **One school per installation.** There is no separation of data between schools.
- **It needs internet.** The app registers nothing without a connection.
- **One timetable for every day.** Holidays are not considered.
- **No two-step verification** on the app's accounts.
- **App and API are tested separately.** Browser tests use a simulated API.
- **No load test.** I have not measured how many simultaneous users the system can take.
- **No impact measurement.** I have not yet compared the time to register a loan with the time on paper.

The planning is in the [Roadmap](ROADMAP_EN.md), and what changed in each version, in the [Changelog](CHANGELOG_EN.md).

## 17. Map of the code

| To understand | Repository | Start with |
|---|---|---|
| Loan rules | API | `backend/src/services/emprestimo.service.ts` |
| Availability math | API | `backend/src/services/disponibilidade.service.ts` |
| Stock safeguards | API | `backend/src/services/estoque.service.ts` |
| Lists in memory and invalidation | API | `backend/src/lib/leituras.ts` and `lib/prisma.ts` |
| Change feed | API | `backend/src/lib/changeFeed.ts` |
| Session and permissions | API | `backend/src/middlewares/auth.ts` and `lib/professor.ts` |
| Data mask | API | `backend/src/lib/publicDto.ts` |
| Tables and constraints | API | `backend/prisma/schema.prisma` and `migrations` |
| Deploy | API | `deploy/scripts/auto-deploy.sh` |
| Random stock test | API | `backend/integration-tests/estoque.integration.test.ts` |
| Startup and panels | App | `src/main.tsx` and `src/app/App.tsx` |
| State and sync | App | `src/core/state/loanStore.ts` and `liveSync.ts` |
| Visual standard | App | `src/styles/base` and `src/tests/designTokens.test.ts` |

To run the project on your computer, follow the [Development](DEVELOPMENT.md) guide. The detailed design of each component is in [Architecture](ARCHITECTURE.md).

Code: [app](https://github.com/edu-assets/app-eduassets) · [API](https://github.com/edu-assets/api-eduassets) · [website](https://github.com/edu-assets/site-eduAssets) · [guides](https://github.com/edu-assets/docs-eduassets).
