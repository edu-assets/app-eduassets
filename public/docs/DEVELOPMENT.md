# Frontend development and validation

Here I explain how I develop and validate the browser application, which lives in [`edu-assets/app-eduassets`](https://github.com/edu-assets/app-eduassets). I keep the API source separate, in [`edu-assets/api-eduassets`](https://github.com/edu-assets/api-eduassets), under `backend/`, and the canonical bilingual Markdown in [`edu-assets/docs-eduassets`](https://github.com/edu-assets/docs-eduassets).

## Requirements

Use Node.js **22.12 or newer** and npm. A running local/test API at `127.0.0.1:3000` is needed for authenticated workflows and complete manual checks.

## Install and configure

```bash
npm ci
cp .env.example .env
```

For local development, leave `VITE_API_BASE_URL` empty to use the Vite proxy. I pinned the app's Markdown source to an immutable docs commit in `src/core/docs/docsService.ts`; no docs-base environment variable is needed. Bundled Markdown is used only if the pinned remote request fails or is not successful:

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
npm run icons      # cuts the icon font; run it after using a new icon
npm run test:e2e   # browser tests (Playwright); run npx playwright install chromium once
```

The Vite development server listens on port **5173** and proxies the configured API routes, `/ready`, and the supported WebSocket path to the local API on port 3000. The production build on Cloudflare uses repository root `/`, the command `npm run build` and the `dist` directory, set in `wrangler.jsonc`. `public/_headers` is copied to the output. A new API route must be added to the proxy in `vite.config.ts` (`src/tests/proxyVite.test.ts` checks it). These commands do not deploy or connect to production services.

The CSP in `public/_headers` allows the inline script of `index.html` by its hash; when the script changes, update the hash (`src/tests/cspScript.test.ts` checks it).

## Performance

- Keep out of the initial load what few people use: load it with `import()` when it is needed, as with Excel, PDF and the calendar.
- Run `npm run icons` after using a new icon; otherwise the font test fails.
- Lists come from the API's memory. A new screen should read from the stores in `src/core/state/` instead of asking again for what they already have.

## Dependencies

The `Dependency audit` workflow runs `npm audit --audit-level=high` once a week in the app and the API. I kept it outside CI so a new advisory does not block a fix. Dependabot opens the pull requests: security fixes as they appear and routine updates once a month.

## Versioning

The canonical version is the `version` field in the app's `package.json`. To release a version, run in `app/`:

```bash
npm run version:set -- X.Y.Z --date YYYY-MM-DD
npm run version:set -- --check
```

The first command updates the app, API and site package files, the README status lines and the docs README release date; the second verifies that they all agree. The About version badge uses `__APP_VERSION__` (a Vite `define`) through `src/core/version.ts`. Then update the changelog and, after pinning the docs commit, run `npm run docs:sync -- --docs <path to the docs clone>`.

## Structure and conventions

`src/app/` contains the React shell. `src/core/` contains application-wide services, API client, authentication, routing, state, localization, and theme. `src/features/` owns the screens (React components); `src/shared/` contains reusable UI and hooks; `src/types/` centralizes TypeScript contracts. `src/core/docs/registry.ts` is the single source of truth for documents shown in About; the canonical Markdown and PDF assets are in the docs repository under `public/docs/`. I keep the copy in the frontend repository only as a fallback; do not edit it.

Style new screens with the Tailwind utilities of `src/styles/base/tema.css`, which only knows the project's own colors, scales and breakpoints. Recurring components keep their CSS classes. `src/tests/designTokens.test.ts` rejects raw colors, arbitrary values (`p-[13px]`) and `style=`.

Do not treat UI guards as authorization: the backend remains the security boundary. Use synthetic fixtures and never commit `.env` files, cookies, JWTs, database dumps, or real personal data.

## References

See the [frontend repository README](https://github.com/edu-assets/app-eduassets/blob/main/README.md), [Architecture](ARCHITECTURE.md), [API Reference](API_REFERENCE.md), [Data Model](DATA_MODEL.md), and [Deployment Guide](DEPLOYMENT.md).
