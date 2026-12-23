# eduAssets Roadmap

> **Official version 2.0.0, released 2026-12-22.** Here I describe what the project already does and where I want to take it; it is not a live infrastructure-availability dashboard.

## Current scope

From 1.3 to 1.8 I added the push-notification banner and guided activation with a single version source (1.3), record authorship and user management (1.4), filtered history, per-panel routes and a safer session (1.5), the Home operations summary, the visual kit and avatars (1.6), and equipment scheduling with time-window reservations (1.7), and deleting loans registered by mistake, with their units returned to stock (1.8). In 1.9 I built the new interface, complete records management and the quick guide; in 1.10, teacher accounts, with loans in the teacher's own name, return times counted in lessons from the school timetable, time extensions and other people's records masked. In 2.0 I migrated the frontend to React and Tailwind CSS, with the same look, and added editing of loans and schedules, returns with a problem and unit write-offs, teacher limits, invitations and time reminders, per-device sign-out, the activity log, the usage report and 12-month name retention. In 2.1 the school timetable became editable on screen, I added the stock count and reviewed the performance of the whole system. I detail each release in the changelog.

### 1.2 baseline

In version 1.2.0 I extended the 1.0.x scope with administrator password reset in the interface, self-service email password recovery, network-resilient logout and continuous operation (monitoring with HTTP 5xx alerting, scheduled backup with retention, a restore drill and automatic API deployment after CI), while keeping the 1.0.1 security remediation and the 1.0.2 interface fixes recorded in the changelog. It brings together the TypeScript/Vite web frontend, Node.js/Express API, and PostgreSQL persistence through Prisma in separate repositories. The system supports equipment management, aggregate inventory, loans, returns, and occurrences, with Guest, Editor, and Administrator access, reports, and exports.

The browser uses secure cookie-only sessions; if support cannot be confirmed, login fails closed and no JWT is persisted in `localStorage`. The backend validates Origin on authenticated mutations and accepts only the session cookie. Browser RFID login exchanges a one-time code for a session cookie. Guest Mode receives minimized server-side data projections; effective permissions are enforced by the API.

I maintain the documentation in both languages, an in-app reader and a separate presentation site. RFID remains optional, and I left it disabled by default in the public deployment templates.

## Operations and architecture

The API is the authorization boundary; interface controls are usability measures. Session inactivity state is process-local, so the documented configuration assumes a single instance. I describe the operational and database procedures in the deployment, hosting and recovery guides. The version status is a project release status, not a real-time reading of hosted services.

## Future directions

The next large feature I want to build is tracking each unit by its number, which opens the way to QR codes on units. I left for later: weekly recurring reservations, holidays and school calendar, two-step verification, offline use, more granular access roles, reports sent periodically and a mobile app as an alternative to RFID.
