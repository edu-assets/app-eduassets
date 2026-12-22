# Frontend development and validation

This guide applies to the browser application in [`edu-assets/app-eduassets`](https://github.com/edu-assets/app-eduassets). The API source is maintained separately in [`edu-assets/api-eduassets`](https://github.com/edu-assets/api-eduassets), under `backend/`. The canonical bilingual Markdown is maintained in [`edu-assets/docs-eduassets`](https://github.com/edu-assets/docs-eduassets).

## Requirements

Use Node.js **22.12 or newer** and npm. A running local/test API at `127.0.0.1:3000` is needed for authenticated workflows and complete manual checks.

## Install and configure

```bash
npm ci
cp .env.example .env
```

For local development, leave `VITE_API_BASE_URL` empty to use the Vite proxy. The app's Markdown source is pinned to an immutable docs commit in `src/core/docs/docsService.ts`; no docs-base environment variable is needed. Bundled Markdown is used only if the pinned remote request fails or is not successful:

```env
VITE_API_BASE_URL=
VITE_RFID_BRIDGE_ENABLED=false
```

Run the API separately from `edu-assets/api-eduassets`. Production builds require `VITE_API_BASE_URL` to point to the API origin. Never put a password, token, database URL, or other secret in a `VITE_*` variable; Vite embeds these values in public browser assets. The frontend fetches the pinned Markdown through `raw.githubusercontent.com` and uses the bundled local fallback only if that request fails.

## Run and validate

```bash
npm run dev
npm run typecheck
npm test
npm run build
npm run preview
npm run test:e2e   # browser tests (Playwright); run npx playwright install chromium once
```

The Vite development server listens on port **5173** and proxies the configured API routes, `/ready`, and the supported WebSocket path to the local API on port 3000. A production Cloudflare Pages build uses repository root `/`, build command `npm run build`, and output directory `dist`. `public/_headers` is copied to the output. These commands do not deploy or connect to production services.

The CSP in `public/_headers` allows the inline script of `index.html` by its hash; when the script changes, update the hash (`src/tests/cspScript.test.ts` checks it).

## Dependencies

The `Dependency audit` workflow runs `npm audit --audit-level=high` once a week in the app and the API, outside CI so a new advisory does not block a fix. Dependabot opens the pull requests: security fixes as they appear and routine updates once a month.

## Versioning

The canonical version is the `version` field in the app's `package.json`. To release a version, run in `app/`:

```bash
npm run version:set -- X.Y.Z --date YYYY-MM-DD
npm run version:set -- --check
```

The first command updates the app, API and site package files, the README status lines and the docs README release date; the second verifies that they all agree. The About version badge uses `__APP_VERSION__` (a Vite `define`) through `src/core/version.ts`. Then update the changelog and, after pinning the docs commit, run `npm run docs:sync -- --docs <path to the docs clone>`.

## Structure and conventions

`src/app/` contains the React shell. `src/core/` contains application-wide services, API client, authentication, routing, state, localization, and theme. `src/features/` owns the screens (React components); `src/shared/` contains reusable UI and hooks; `src/types/` centralizes TypeScript contracts. `src/core/docs/registry.ts` is the single source of truth for documents shown in About; the canonical Markdown and PDF assets are in the docs repository under `public/docs/`. The copy in the frontend repository is a transition fallback and should not become a second editing source.

Style new screens with the Tailwind utilities of `src/styles/base/tema.css`, which only knows the project's own colors, scales and breakpoints. Recurring components keep their CSS classes. `src/tests/designTokens.test.ts` rejects raw colors, arbitrary values (`p-[13px]`) and `style=`.

Do not treat UI guards as authorization: the backend remains the security boundary. Use synthetic fixtures and never commit `.env` files, cookies, JWTs, database dumps, or real personal data.

## References

See the [frontend repository README](https://github.com/edu-assets/app-eduassets/blob/main/README.md), [Architecture](ARCHITECTURE.md), [API Reference](API_REFERENCE.md), [Data Model](DATA_MODEL.md), and [Deployment Guide](DEPLOYMENT.md).
