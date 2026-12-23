# eduAssets operations and recovery

I wrote this guide to support incident triage. It does not replace the [Deployment Guide](DEPLOYMENT.md) or the [Hosting Guide](Hosting.md), and it is for people with authorized access to the system. I included no credentials, personal data or commands that directly modify a production database.

## Known limitations

- The GitHub Actions CI workflow runs checks and smoke tests against disposable infrastructure; it does **not** publish the frontend or deploy/restart the Oracle VM. The timer on the VM itself deploys the API once CI passes (see the [Hosting Guide §5.1](Hosting.md)).
- The `Uptime` workflow checks the public endpoints, TLS and `security.txt` every 15 minutes; on the VM, `eduassets-healthcheck.timer` checks disk, memory, container health (restarting after 3 consecutive failures) and backup age. Details in the [Hosting Guide §10](Hosting.md).
- I keep run `39875293195` as historical evidence for `verify` and `production-smoke` on commit `a8cd39b`, not proof of the current checkout or remote service state.
- Releases that change the schema require a confirmed backup, an explicit migration, and health/readiness validation; do not seed or migrate an operational database without review and an approved maintenance window.
- Session revocation requires an API request. If the network is unavailable when a user logs out, the UI clears local state and marks the logout as pending: the app does not restore that session when reopened and retries revocation when connectivity returns or the next time it opens. Until the retry succeeds, the JWT remains valid on the server for the rest of its 8-hour lifetime.
- Inactivity timeout is 30 minutes for administrators and 60 for teachers; activity is process-local and assumes a single instance. After restart, administrator and teacher sessions without recoverable activity state fail closed; JWTs expire within 8 hours.
- Lists, the timetable, rate limits, reminders and submission keys also live in the API's memory. A restart rebuilds them without losing any record. After changing data directly in the database, wait up to 5 minutes or restart the API to see it; the timetable only changes with a restart.
- RFID is optional, depends on hardware and configuration, and is disabled/blocked at the public edge in the reference deployment templates.

## Initial triage

1. Record the time, version/commit and symptoms without including passwords, cookies, JWTs, RFID codes, or student data.
2. Separate browser/frontend, API, database, proxy/TLS, network, and hardware failures. Compare `/health` (process liveness) with `/ready` (PostgreSQL dependency); liveness alone does not prove the database is healthy.
3. Review sanitized service, Nginx, and CI logs. Redact environment values and authentication headers before sharing output.
4. Do not work around CORS by removing Origin validation, expose ports 3000/3001/5432 to the Internet, or enable RFID as an emergency login path.
5. For availability, configuration, backup, migrations, and rollback, follow the reviewed sequence in the hosting/deployment guides. Stop if database state or backup integrity cannot be confirmed.

## Suspected account compromise

The user should use **Sign out everywhere** in My account and notify the installation administrator through an institutional channel. The administrator should review the account and available events, revoke/rebind credentials using approved access procedures, review subsequent sessions, and assess possible data exposure. A user changing their own password needs an authenticated session; without one, the user can use **Forgot my password** (a single-use email link valid for 30 minutes that ends every session and is audited as `PASSWORD_RESET_SELF`). If the account may have been compromised together with its mailbox, the administrator should deactivate it before investigating. An administrator resets another account's password in **Records → System Users → Reset password**: the action ends all of that account's sessions (`sessionVersion`) and is audited as `PASSWORD_RESET`. With email configured, the owner gets a notice when the password or login changes. The activity log (`GET /auditoria`, administrators only) shows who did what. The administrative runbook for a manual database reset is reserved for the case where no administrator can sign in, requires authorized database access and must never be improvised with SQL.

Never ask users to send passwords, cookies, JWTs, RFID one-time codes, or database dumps. If an infrastructure secret may have leaked, follow the organization's rotation process and record the change without copying the new value into tickets or Git.

## Restore and service recovery

Backups and migrations are high-impact operations. In a backend repository checkout, [backup-postgres.sh](https://github.com/edu-assets/api-eduassets/blob/main/deploy/scripts/backup-postgres.sh) creates a custom-format `pg_dump`; [restore-postgres-empty-db.sh](https://github.com/edu-assets/api-eduassets/blob/main/deploy/scripts/restore-postgres-empty-db.sh) requires confirmation and accepts only a disposable destination with no objects in non-system schemas, without `--clean`. Follow the [deployment and restore procedure](DEPLOYMENT.md), test against an isolated destination, verify integrity/counts without exposing data, and obtain authorization before changing production. This document does not prove a live restore or establish retention/RPO/RTO.

After an authorized intervention, record the version, applied migrations, `/health` and `/ready` results, who did it and which risks remain. Do not close an incident merely because a container started: validate login, an appropriate read-only request, clean logs, and backup availability.

**My record of October 28, 2026:** I released API v1.0.1 at commit `14b0716110750857daa27d0e979e3bec574e39e0`, applied migration `20261028173000_user_management_audit`, confirmed the encrypted `age` backup in R2 and tested `/health` and `/ready` locally and on the public domain. This record does not prove restoration of the production backup, scheduled retention or continuous monitoring.

## Related documentation

- [Hosting Guide](Hosting.md) / [Guia de Hospedagem](Hospedagem.md)
- [Deployment Guide](DEPLOYMENT.md) / [Guia de Implantação](GUIA_IMPLANTACAO.md)
- [API Reference](API_REFERENCE.md) / [Referência da API](REFERENCIA_API.md)
- [Data Model](DATA_MODEL.md) / [Modelo de Dados](MODELO_DE_DADOS.md)
- Runbook for people with authorized database access: `operations/backend/ADMIN_PASSWORD_RESET_RUNBOOK.md` (not served under `public/docs/`; GitHub visibility depends on this repository's access settings).
- Restore drill: [`verify-backup-restore.sh`](https://github.com/edu-assets/api-eduassets/blob/main/deploy/scripts/verify-backup-restore.sh), described in the [Hosting Guide §11.2](Hosting.md); I run it on my own machine, and it restores the newest backup into a disposable PostgreSQL and checks migrations and row counts without touching production.
