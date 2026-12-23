# eduAssets architecture

## System boundary and topology

I split the application into a browser frontend, an HTTP API, a PostgreSQL database accessed through Prisma, and an optional RFID path:

```text
Browser (Vite dev server or built assets)
        │ HTTP / JSON
        ▼
Express application (backend :3000)
        │ Prisma
        ▼
PostgreSQL

Optional RFID path:
RFID reader (SPI or Arduino serial) → Python bridge → POST /auth/rfid ──► backend
                                                                          │
                                                                          └─► WS /ws/rfid → local tabs

Browser → API: POST /usuarios/:id/rfid-token
backend → POST 127.0.0.1:3001/provision → Python bridge → RFID reader
```

The RFID path is optional; reference deployment settings set `RFID_BRIDGE_ENABLED=false`, while endpoints are enabled when the variable is `true`. Password login remains the supported path without a reader. The public deployment template forces RFID off.

## Runtime boundaries and ports

| Component | Actual binding/configuration | Responsibility |
|---|---|---|
| Backend | validated `PORT` or `BACKEND_PORT` (in that precedence), defaulting to **3000**; `HOST` defaults to `127.0.0.1` outside production and `0.0.0.0` when `NODE_ENV=production` | Express HTTP API, health endpoint, routing, authentication and WebSocket upgrade handling |
| Vite development server | **0.0.0.0:5173** | Serves the frontend and proxies the configured API paths to `http://127.0.0.1:3000`; `/ws` is proxied with WebSocket support to `ws://127.0.0.1:3000` |
| RFID provisioning server | **127.0.0.1:3001** | Local-only `/provision` HTTP endpoint used to queue a token write on the reader |
| RFID login WebSocket | Backend path `/ws/rfid` | Optional event channel from the backend to browser tabs; it is created only when `RFID_BRIDGE_ENABLED=true` |

The Vite proxy is a development configuration, not a general network policy. It lists the application API paths explicitly (`/auth`, `/categorias`, `/equipamentos`, `/responsaveis`, `/usuarios`, `/emprestimos`, `/ocorrencias`, `/notificacoes`, `/auditoria`, `/relatorios`, `/grade-horaria`, `/conferencias`, `/sync`, `/health`, `/ready`) and separately proxies `/ws`.

## Frontend

I keep the frontend source in the separate `edu-assets/app-eduassets` repository. It is a TypeScript application I built with React 19, Tailwind CSS 4 and Vite. The entrypoint is `src/main.tsx`:

1. It initializes theme and internationalization, then mounts the whole app (`src/app/App.tsx`) in one React root. Before styles/scripts finish loading, a synchronous entry marker hides protected app content; direct `#login` access paints the login gate immediately, while `#app` remains hidden until session/guest authorization is resolved.
2. It runs authentication initialization and the initial loads for equipment, responsible people, loans, and occurrences with `Promise.allSettled`.
3. A rejected initial data load produces an error toast; the remaining initialization functions are then run independently so one feature failure does not stop every feature.
4. It initializes the session timeout, the RFID listener, notifications, keyboard shortcuts and, last, navigation. The panels are React components that stay mounted, so a typed form, a filter or an open row survives a change of screen.
5. Navigation uses hash routes (`#app/<panel>`, defined in `core/layout/appRoutes.ts` and applied by `core/layout/navigation.ts`): reloading keeps the panel, back/forward work, the document title follows the panel and administrator-only panels redirect. After a new login, the app returns to the previous panel.

I organized the frontend in these layers:

- **`core/`**: infrastructure such as the API client/configuration, token and domain stores, authentication/session behavior, layout, UI, the client mirror of window-based availability (`utils/estoque.ts` and `state/disponibilidade.ts`, used by the **New loan** form), and RFID listening.
- **`app/`**: the shell (`App.tsx`, sidebar and phone bottom bar) that shows one panel at a time.
- **`features/`**: screen-level React components (home, authentication, dashboard, loans/returns, equipment and registration control, export, configuration, security, profile, and documentation) composed by `App.tsx`. The Home **Operations now** summary (`features/inicio/resumo.ts`) is computed on the client from the equipment, loan, and incident stores that are already loaded, with no extra API request.
- **`shared/`**: React components, hooks and helpers reused by features, including inline form messages (`shared/forms/fieldErrors.ts`, installed at boot: it intercepts the `invalid` event and replaces the browser's native bubble with a themed message below the field) and button loading state (`shared/react/Botao.tsx`, which overlays the indicator without changing the size and disables the button, preventing double submits). `shared/components/kitVisual.ts` points to the visual kit in `public/assets/kit` (illustrations for empty, error and 404 states, equipment icons chosen by category name, and avatars that stay stable per user id). Authorship (`shared/react/Autoria.tsx`) omits the line when the author is null (a record older than authorship); only exports keep "—" in the column.
- There is no global state library. Domain state is exposed through stores with `get...`, loading/mutation functions, and `subscribe` functions for equipment, loans, occurrences, responsible people, theme, and i18n; components read them through the `useAssinatura` hook (`shared/react/hooks.ts`).
- **Styles**: `styles/base/variables.css` and `styles/base/semantic.css` hold the colors, scales and roles. `styles/base/tema.css` exposes only those names as Tailwind utilities (no default palette, no preflight); recurring components stay as CSS classes in the `components` layer. A unit test rejects raw colors, arbitrary values and inline styles.

### State and API flow

- `apiClient` checks `GET /auth/session-capabilities` (`no-store`) and sends `credentials: include`. If the capability request fails or reports no support, cookie login fails closed; the browser does not switch to Bearer.
- `tokenStore` is a compatibility guard: it removes the former `eduassets_token` key from `localStorage`, `getToken()` always returns `null`, and `setToken()` rejects JWTs. Theme/language preferences use separate non-credential keys.
- Mutating cookie-authenticated requests require an allowed `Origin` at the backend. The client reads `VITE_API_BASE_URL` through `apiConfig`, sends JSON, parses structured API errors, and emits `eduassets:sessao-expirada` after an HTTP 401.
- Reads go out as soon as the app opens, without waiting for the capability or asking `/ready`, and carry no `Content-Type`, which avoids the browser's extra question (preflight). Every request has a deadline: 30 s to read and 100 s to write.
- When a loan is registered, `loanStore` keeps an attempt that got no answer (`envioSemResposta`). If the person sends the same content again, the same `chaveEnvio` goes with it and the API returns the loan already created.
- Open tabs agree on the session through a `BroadcastChannel` (`core/auth/outrasAbas.ts`): signing in or out in one reloads the others that were showing someone else.
- Lessons are computed in the school's time zone, which comes with the timetable (`core/utils/gradeHoraria.ts`), not in the device's.
- In development, an empty API base makes requests relative, allowing the Vite proxy to forward them. A production frontend build fails if `VITE_API_BASE_URL` is empty.
- The RFID listener connects only when `VITE_RFID_BRIDGE_ENABLED=true` and cookie-session support is confirmed; a capability failure does not enable a legacy browser mode. The browser exchanges a random one-time login code (30-second lifetime) through `/auth/rfid/session` and receives a session cookie, never a JWT in local storage.

### App files

- English, the document reader, the calendar, Excel and PDF are downloaded only when someone uses them. If one of them no longer exists because a new version is out, `core/ui/novaVersao.ts` says so and offers **Reload**; it never reloads by itself.
- The icon font has only the icons in use. `npm run icons` cuts it from the full font (`scripts/subset-icons.mjs`), and `src/tests/iconesFonte.test.ts` fails when one is missing.
- `wrangler.jsonc` tells Cloudflare to answer 404 for a file that does not exist. In `public/_headers`, `/assets/*` is fresh for 5 minutes and is then renewed in the background. I do not use `immutable` because Cloudflare applies the same header to the 404 response.

### HTML safety contract

React escapes interpolated values. The only injected HTML is that of the documents in About, sanitized first (`core/docs/sanitize.ts`). `index.html` has one inline script, allowed by the CSP in `public/_headers` through its SHA-256 hash; `src/tests/cspScript.test.ts` fails if the script changes without the hash.

## Backend

The backend is a strict TypeScript Node.js/Express application. `server.ts` loads dotenv, creates an HTTP server around `app`, conditionally attaches the RFID WebSocket bridge, and listens on the resolved host and port.

### Application pipeline

`app.ts` assembles the request pipeline in this order:

1. Helmet security headers (`frameguard: deny`, cross-origin resource policy `cross-origin`; CSP is explicitly disabled in this configuration).
2. CORS. Local development is permissive only when `NODE_ENV=development` and `HOST` is loopback. `CORS_ORIGIN` entries must be exact HTTP(S) origins; production requires a non-empty allowlist. Production also requires explicit `TRUST_PROXY`.
3. Request logging.
4. `express.json({ limit: '100kb' })`.
5. The global rate limiter.
6. `/health`, bounded DB-backed `/ready`, `/`, and the application routers.
7. The not-found handler and centralized error handler.

The mounted routers are `/auth`, `/categorias`, `/equipamentos`, `/responsaveis`, `/usuarios`, `/emprestimos`, `/ocorrencias`, and `/notificacoes`, plus `/auditoria`, `/relatorios/uso`, `/grade-horaria`, `/conferencias` and `/sync`. The GET endpoints for categories, equipment, loans and occurrences allow optional auth and apply minimized endpoint-specific DTOs to anonymous responses; the public loan list is cursor-paginated (default 50, maximum 100). Responsible-party and user listings require authentication; all mutations have route-level authorization and validation. The UI is not the security boundary.

### Authentication and authorization

- Password login is `POST /auth/login`. The JWT module signs HS256 tokens for **8 hours** and accepts only HS256 on verification. The payload contains numeric `sub`, `nivelAcesso` equal to `ADMINISTRADOR` or `EDITOR`, and a non-negative `sessionVersion`.
- `JWT_SECRET` is mandatory and must have at least 32 characters; the application fails during JWT module initialization if it is missing or weak.
- `requireAuth` accepts only the HttpOnly session cookie (no `Authorization: Bearer`); it verifies the token, confirms the user still exists in PostgreSQL, compares `sessionVersion`, refuses ended sessions (`SessaoEncerrada`, by `jti`, with an in-memory copy) and reads the current access level. Mutations, login, RFID session and password recovery require an allowed `Origin`.
- `requireAdmin` composes `requireAuth` and requires the current database level to be `ADMINISTRADOR`. The users router is administrator-only. Loan and occurrence mutations require `requireAuth` and input validation. Teacher accounts (`EDITOR` with `Usuario.responsavelId`) also go through the `lib/professor.ts` middlewares: `POST /emprestimos` takes the responsible party and requester from the user, routes with `:id` refuse other people's records (`403`), and lists mask other people's records with the Guest Mode DTO. A wrong current password on `PATCH /auth/senha` returns a business error without logging the session out.
- Inactivity is limited to 30 minutes for administrators and 60 for teacher accounts. Backend activity tracking is a process-memory `Map`, so the behavior is consistent for one backend instance only; horizontal scaling requires shared state. The frontend also logs an administrator out after 30 minutes without activity and reacts to the API client's 401 event. In the frontend, an administrator session shows a warning 2 minutes before expiry (**Stay signed in** and **Sign out now**); activity is shared across tabs and, while the administrator is active, confirmed with the server at most once per minute. Editors can turn on an optional local limit (15, 30 or 60 min; off by default); for teachers the ceiling is 60 min.
- `POST /auth/logout` ends only the device's session by storing its `jti` in `SessaoEncerrada`; with `todos: true` it increments `sessionVersion`, revoking all of them, and deletes push subscriptions. If the request fails, local UI state is cleared but server revocation cannot be confirmed. A password change reissues the current session cookie.
- `POST /auth/rfid` is rate-limited, validates input, and is not a browser JWT-authenticated route. The card stores a random 32-character opaque lookup credential; only its SHA-256 hash is persisted in `Usuario.rfidTokenHash`. The local WebSocket sends a random one-time login code with a 30-second lifetime, which `/auth/rfid/session` exchanges for the browser cookie. Administrative provisioning calls `POST /usuarios/:id/rfid-token`; the backend requires an administrator and an existing user, requests a write from the local bridge at `127.0.0.1:3001/provision`, and persists the hash only after success. `DELETE /usuarios/:id/rfid-token` revokes the link by clearing the hash. `rpi/rfid/rfid_reader.py` handles the SPI/MFRC522 variant; `rpi/rfid/serial_rfid_reader.py` uses the Arduino firmware at `eduStation/firmware/arduino_rfid_bridge/arduino_rfid_bridge.ino`. The physical credential can be cloned, so keep the flow isolated and blocked at public edges. The bridge requires a loopback source address and constant-time matching of `X-RFID-Bridge-Secret` against `RFID_BRIDGE_SECRET`.

### Persistence

`prisma.ts` exports one `PrismaClient` and a `runTransaction` helper. The standard interactive transaction limits are **15,000 ms timeout** and **5,000 ms max wait**; an isolation level can be supplied by the caller.

The Prisma datasource is PostgreSQL and reads `DATABASE_URL` and optional `DIRECT_URL` (falls back to `DATABASE_URL`). The schema currently contains `Categoria`, `Equipamento`, `Responsavel`, `Usuario`, `Emprestimo`, `ItemEmprestimo`, `Ocorrencia`, `AuditLog`, `PasswordResetToken`, `PushSubscription`, `SessaoEncerrada`, `GradeHoraria`, `Conferencia`, and `ConferenciaItem`, with the access/status enums declared in the schema. Status indexes exist for loans and occurrences; quantity/FK indexes and SQL check constraints are versioned in migration `20261022090000_stock_checks_and_fk_indexes`. RFID credentials are stored as an optional unique hash on `Usuario`; `sessionVersion` enables cross-instance JWT revocation.

I use **no RLS policies in the Prisma schema**. I implemented authorization in application code and route middleware; the database schema must not be read as proof of row-level isolation.

### Lists in memory

The app reads its lists again after every change, in every open tab, and each list costs up to eight queries. So `lib/leituras.ts` keeps in the API's memory the lists every screen shows: equipment, categories, responsible parties, incidents, active loans and the first page of the history. The database is read once per change, however many tabs are open, and it can sleep in quiet periods.

- It is for display only. Stock, deadlines and permissions are checked in the database, inside the transaction.
- Everything is dropped when a transaction ends (`lib/prisma.ts`) and when a change is published (`lib/changeFeed.ts`). A read that started before the drop is not kept.
- Memory holds the full rows; the guest and teacher masks are applied on the way out.
- At most 20 lists, for up to 5 minutes. Searches, date ranges and later pages go straight to the database.
- Data changed by hand in the SQL Editor shows up within 5 minutes.

The same piece keeps for 10 minutes the answers of `POST /emprestimos` that came with a `chaveEnvio`. The timetable stays in memory until it is edited.

### Availability and scheduling

I put the window-based reservation rule in `backend/src/services/disponibilidade.service.ts`. A request, immediate or scheduled, passes only if, at every instant of `[start, expected return)`, the units occupied plus the request do not exceed the model's capacity (total − broken − open maintenance). The check is a sweep-line over the windows of open loans, which occupy units until their expected return, and of schedules. The affected `Equipamento` rows are locked in ascending `id` order. The same rule applies to loan and schedule creation, to administrative changes of totals and broken counts (`quantidade_reservada`), to pickup confirmation, to schedule editing, and to the `POST /ocorrencias` response (`agendamentosAfetados`).

### Background tasks

I run the API as a single instance. It keeps the time reminders in memory (`lib/lembretes.ts`, only with push configured), read again when a loan changes, without querying the database every minute. If sending fails, the reminder is tried again on the next minute, within its tolerance. Name retention (`services/retencao.service.ts`) runs at start and once a day.

An unhandled error is logged without its message, which may carry data, and the process shuts down in order so Docker starts a clean one.

## RFID bridge and WebSocket behavior

### Backend WebSocket

`rfidBridge.ts` creates a `ws` server with `noServer: true` and handles HTTP upgrades only for `/ws/rfid`. It accepts only `127.0.0.1`, `::1`, or the IPv4-mapped loopback address `::ffff:127.0.0.1`. `publicarLoginRfid` broadcasts the signed login event to open loopback clients.

The backend flag is exact: **the WebSocket server is attached only when `RFID_BRIDGE_ENABLED === 'true'`**. The public Docker Compose service forces this flag off and does not publish/proxy `/ws`. The frontend listener has its own `VITE_RFID_BRIDGE_ENABLED === 'true'` gate. Both sides therefore need the appropriate flag for browser delivery; enabling only the Vite flag cannot create a backend WebSocket endpoint.

Loopback is a source-address check, not a replacement for a firewall, network segmentation, or a correctly configured reverse proxy. A proxy must preserve the intended trust boundary and route `/ws` deliberately; the Vite proxy setting alone does not secure an externally reachable deployment.

### Python service and provisioning

`rpi/rfid/rfid_admin_bridge.py`:

- Sends passive scans as `POST {EDUASSETS_BACKEND_URL}/auth/rfid`, with the token as hexadecimal JSON and `X-RFID-Bridge-Secret`; the default backend URL is `http://localhost:3000` and the request timeout is 3 seconds.
- Requires `RFID_BRIDGE_SECRET` with at least 32 characters and compares the provisioning header with `hmac.compare_digest`.
- Runs the provisioning HTTP server on `127.0.0.1:3001`. `POST /provision` accepts a token of length 32, queues it, waits up to 35 seconds for the reader operation, and returns `201`, `500`, or `504` for written, failed, or timed-out operations.
- Uses reader block `8`; the reader write waits up to 30 seconds. Passive reads use a 1-second polling timeout and apply a 1.5-second physical debounce. `RFID_BACKEND` selects the reader backend and defaults to `spi`.

The systemd unit `eduassets-rfid.service` describes an installation under `/opt/eduassets-rfid`, runs as the unprivileged `eduassets` user/group, loads `/etc/eduassets/rfid_bridge.env`, requires that file to have mode `600`, restarts on failure, and applies `NoNewPrivileges`, `PrivateTmp`, and `UMask=0077`. The unit file is a deployment definition; it is not evidence that the service is currently installed or running.

## Configuration and limits

| Variable / setting | Current behavior or limit |
|---|---|
| `PORT`, `BACKEND_PORT` | Backend port selection; validates configured values, `PORT` wins, defaults to `3000` only when absent |
| `HOST` | Backend bind host; defaults to `127.0.0.1`, or `0.0.0.0` in production |
| `NODE_ENV` | Controls production host/trust-proxy behavior and the local-development CORS exception |
| `CORS_ORIGIN` | Exact comma-separated HTTP(S) origins; required in production/outside explicit local development |
| `TRUST_PROXY` | Production requires an explicit validated value; `true` is rejected; otherwise defaults to `false` outside production |
| `JWT_SECRET` | Required, minimum 32 characters |
| `DATABASE_URL`, `DIRECT_URL` | PostgreSQL datasource URLs read by Prisma; DATABASE_URL is required at startup except for `NODE_ENV=test`, DIRECT_URL is optional |
| `RFID_BRIDGE_ENABLED` | Backend WS bridge is enabled only for the exact value `true` |
| `VITE_API_BASE_URL` | Frontend API origin; empty is allowed in development, required for a production build |
| `VITE_RFID_BRIDGE_ENABLED` | Frontend RFID listener is enabled only for the exact value `true` |
| `EDUASSETS_BACKEND_URL` | Python bridge backend URL; default `http://localhost:3000` |
| `RFID_BRIDGE_SECRET` | Required by the Python bridge and backend RFID login; minimum 32 characters |
| `RFID_BACKEND` | Reader backend selector; default `spi` |
| JSON body size | Express request body limit is `100kb` |
| JWT lifetime | `8h` |
| Inactivity | `30min` (administrator) and `60min` (teacher), with backend state held in process memory; single instance only |
| `RETENCAO_NOMES_MESES` | Months before borrower names of closed loans are erased; 0 to 120, default 12; `0` turns it off |
| Prisma transaction | `timeout=15s`, `maxWait=5s` by default |
| Rate limits | In-memory per backend instance: global 1,200/15 min per account, or per IP for people who are not signed in; `/sync/estado` 900/15 min, the same way; login 10/15 min per IP + SHA-256 login identifier plus 300/15 min per IP; 30 wrong passwords/hour per account, from any IP; password change 10/15 min per authenticated user; invitations and push 30/15 min per account; RFID login 60/15 min per IP; RFID provisioning 5/15 min per admin + IP. Horizontal scaling needs a shared store. |

## What this document does not guarantee

- I do not claim here that there is RLS, a deployed production environment, or a configured production reverse proxy or firewall.
- `127.0.0.1` restrictions reduce the accepted source addresses but do not replace network policy or proxy configuration.
- The Vite proxy is for development only. The repository includes a reference Compose setup for the API and Nginx configuration examples; it does not contain Cloudflare Pages configuration or prove DNS, firewall, certificates, or any active deployment.
- RFID is optional, and the application remains usable through password authentication without the reader service.
