# Roadmap — eduAssets

> **Official version 1.10.0, released 2026-12-16.** This page describes project scope and future directions; it is not a live infrastructure-availability dashboard.

## Current scope

From 1.3 to 1.8 the project added the push-notification banner and guided activation with a single version source (1.3), record authorship and user management (1.4), filtered history, per-panel routes and a safer session (1.5), the Home operations summary, the visual kit and avatars (1.6), and equipment scheduling with time-window reservations (1.7), and deleting loans registered by mistake, with their units returned to stock (1.8). Release 1.9 brought the new interface, complete records management and the quick guide; 1.10 added teacher accounts, with loans in the teacher's own name, return times counted in lessons from the school timetable, time extensions and other people's records masked. Each release is detailed in the changelog.

### 1.2 baseline

Version 1.2.0 extended the 1.0.x scope with administrator password reset in the interface, self-service email password recovery, network-resilient logout and continuous operation (monitoring with HTTP 5xx alerting, scheduled backup with retention, a restore drill and automatic API deployment after CI), while keeping the 1.0.1 security remediation and the 1.0.2 interface fixes recorded in the changelog. It brings together the TypeScript/Vite web frontend, Node.js/Express API, and PostgreSQL persistence through Prisma in separate repositories. The system supports equipment management, aggregate inventory, loans, returns, and occurrences, with Guest, Editor, and Administrator access, reports, and exports.

The browser uses secure cookie-only sessions; if support cannot be confirmed, login fails closed and no JWT is persisted in `localStorage`. The backend validates Origin on authenticated mutations and may retain Bearer compatibility for legacy non-browser clients. Browser RFID login exchanges a one-time code for a session cookie. Guest Mode receives minimized server-side data projections; effective permissions are enforced by the API.

The project includes canonical bilingual documentation, an in-app reader, and a separate presentation site. RFID remains optional and public deployment templates keep it disabled by default.

## Operations and architecture

The API is the authorization boundary; interface controls are usability measures. Administrator-timeout state is process-local, so the documented configuration assumes a single instance. Deployment, hosting, and recovery guides describe operational and database procedures. The version status is a project release status, not a real-time reading of hosted services.

## Future directions

For teacher accounts, the planned next steps are push reminders of the return time for the teacher and a per-account unit limit to prevent excessive reservations. Other possible areas include serial-number tracking of physical units, more granular access roles, functional notifications, periodic reports, and a mobile companion or QR alternative to RFID. A frontend migration to React may also be considered; the current client uses TypeScript with native DOM rendering.
