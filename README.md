# Oltimo CRM

Staff dashboard for field operations (replaces the Apps Script MIS dashboard).
Talks to the Express API in the separate `../commerce/backend` repository. CRM employees sign in with an employee ID and password, not a web email account. Existing staff receive an ID starting with `legacy-` after web-owned database migration 0025; migration 0028 gives legacy CRM administrators shorter IDs such as `ADMIN-001`. See the backend README for the query to find your actual ID and for admin-account details. Run Git commands for the CRM from this `crm/` folder.

## Setup

1. Backend (`../commerce/backend`):
   - add the Trackolap keys to `.env` (see `.env.example`: `TRACKOLAP_API_KEY`, `TRACKOLAP_CID`, …)
   - add the CRM origin to `CORS_ORIGIN`, e.g. `http://localhost:3000,http://localhost:3001`
   - run `npm run build` then `npm start`; startup applies pending migrations
   - add the new permissions to roles: `npm run db:seed` (admins get all of them)
   - optional: email via SMTP (`SMTP_*`, `MAIL_FROM` in `.env`)
   - Google Sheets for Mittal Sales / Industrial Ajay: configure Google OAuth in the backend and connect once from CRM Settings. The local guide is `../commerce/backend/GOOGLE_SHEETS_OAUTH.md`.
   - set `MIS_SCHEDULER_ENABLED=true` on exactly one running instance
2. CRM: copy `.env.example` to `.env.local`, then `npm install` and `npm run dev` (port 3001).

CRM administrators can change their password under **My profile** (requires their current password). New CRM passwords must be at least 8 characters and include an uppercase letter, a lowercase letter, a number and a special character. The form shows each rule as it is met and checks that confirmation matches; employee creation uses the same rules. If an admin cannot sign in, use the backend's local `crm:admin:reset` command; never store a temporary password in the repository.

## Screens

| Screen            | What it does                                                                 |
| ----------------- | ---------------------------------------------------------------------------- |
| Daily dashboard   | Visits, km, ₹ per employee for a day; approve per employee or all            |
| Weekly evaluation | 7-day leaderboard (score), km-per-day chart, highlights                      |
| Attendance        | Per-day attendance; edited times/statuses survive syncs                       |
| Expenses          | Month → week → day matrix; edit a cell, mark Leave, undo an edit             |
| Reports           | Final Expense + weekly report as Excel; email them now                       |
| Sync & jobs       | Run log, missing days, re-sync a date, load history from Trackolap           |
| Sales performance | Visits vs target, new customers, conversion, missed visits, inactive customers |
| Customer visits   | Visit frequency per customer; active customers not visited in the period     |
| Mittal sales      | Orders, payments, outstanding from the Mittal sheet (read-only)              |
| Industrial Ajay   | Multi-tab viewer of the Industrial Ajay sheet with KPIs (read-only)          |
| Settings          | Km rate, weekly off, schedule, auto-approve, targets, email switches/recipients |

## Access

A user needs `mis:read` to open the CRM. Other actions: `attendance:update`,
`expense:update`, `mis:approve` (approve days), `mis:sync` (syncs, history,
send emails), `mis:settings` (Settings), `sales:read` (the four Sales pages).
Employees & Roles requires `user:read`; creating employees with a unique employee ID requires `user:create`
or the admin-only `role:manage` permission. Employees inherit permissions from their assigned role. `user:update` can reassign non-admin employees; only an administrator can grant or change admin roles, and `admin001` cannot be demoted. Role creation and permission editing remain admin-only; the built-in admin role is protected. A role change revokes the employee's refresh sessions, so they must sign in again for a new long-lived session.

## Schedule (IST, when the scheduler is enabled; hours editable in Settings)

| Default    | Job      | What it does                                                         |
| ---------- | -------- | -------------------------------------------------------------------- |
| 09:00–20:59 | hourly  | Today's attendance + expense from Trackolap (day still open)          |
| 21:00      | close    | Closes today (absent → Leave), auto-approves if enabled              |
| 08:00      | morning  | Re-closes yesterday, auto-approves, sends the daily MIS email         |
| Mon 09:00  | weekly   | Emails last week's Final Expense + weekly report                      |

### What triggers the jobs

All times are India time (`MIS_TIMEZONE`), whatever the server's own timezone.
A job runs once its hour has **passed** and its slot hasn't run yet, so a server
that was asleep catches up when it wakes (close until midnight; morning until the
close hour; weekly emails Monday or Tuesday).

Two triggers, use either or both (a slot never runs twice):

1. **External cron (recommended on Render free):** set `CRON_SECRET` in the backend,
   then something calls `POST /api/v1/mis/cron/tick` with header
   `X-Cron-Secret: <CRON_SECRET>` every 15 minutes — e.g. the GitHub Actions
   workflow in `.github/workflows/mis-cron.yml` (repo secrets `MIS_CRON_URL`,
   `MIS_CRON_SECRET`) or cron-job.org. The call also wakes a sleeping server.
2. **In-process timer:** `MIS_SCHEDULER_ENABLED=true` checks every 5 minutes while
   the server is running.

Each run is recorded under **Sync & jobs**; failed scheduled runs email the
alert recipients. A slot runs once even across restarts or several instances.
Values edited in the CRM are never overwritten by a sync.

## History

Past days are loaded from Trackolap under **Sync & jobs → Load history**
(up to 92 days per run, runs in the background). Trackolap keeps tasks back to
mid-2024.
