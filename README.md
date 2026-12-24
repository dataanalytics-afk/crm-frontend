# Oltimo CRM

Next.js staff dashboard for MIS, attendance, expenses and sales views. This is a **separate sibling project** from [commerce](../commerce/README.md); it calls the [commerce CRM API](../commerce/backend/README.md), not the storefront's web auth API. Run Git and npm commands from the correct project directory.

## Local setup (PowerShell)

Use Node.js 20.9+ (active LTS recommended), npm and a running commerce backend with PostgreSQL. From `commerce/backend/`, install root, web and CRM service dependencies, set up both service `.env` files, run `npm run db:migrate`, then `npm run dev` for the combined API. See the [backend setup](../commerce/backend/README.md#install-and-run-powershell); web owns the shared migrations even if you deploy only CRM. Combined mode listens on port 5000 by default. The backend `CORS_ORIGIN` must include `http://localhost:3001`.

Then, from this `crm/` directory:

```powershell
npm ci
Copy-Item .env.example .env.local
# Edit .env.local for your API host.
npm run dev
```

Open `http://localhost:3001`. Example `.env.local`:

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:5000
```

The client accepts a host URL, a `/api/v1` URL, or a `/api/v1/crm` URL and normalizes it to CRM endpoints. This value is public in browser bundles: never put a credential in it. Point it at the **CRM service port** when APIs are hosted separately; web-only cannot serve CRM endpoints. Keep `JWT_SECRET` and `DATABASE_URL` the same in both backend service configurations while the database is shared. The CRM app does not run migrations or host an API itself.

## Signing in and permissions

Staff sign in with **employee ID + password**. Customer/web-admin email credentials are not CRM credentials; there is no public CRM registration. Migration 0025 assigned legacy staff IDs; later migrations can rename CRM admin IDs (including `ADMIN-001` or `admin001`). Do not assume an ID: see [admin ID lookup and safe reset](../commerce/backend/README.md#existing-staff-and-administrator-recovery). A backend administrator can reset an admin password from a trusted interactive terminal; the original password cannot be recovered. CRM administrators can change their own password in **My profile** using their current password, revoking refresh sessions. Passwords for new employees and admin password changes require at least eight characters with uppercase, lowercase, digit and special character.

The backend enforces role permissions: `mis:read` for MIS screens; `attendance:update`, `expense:update`, `mis:approve`, `mis:sync`, `mis:settings` for the corresponding edits, approvals, jobs/email and settings; `sales:read` for sales views. Employee and role management also requires user/role permissions (`user:read`, `user:create`, `user:update`, `role:manage` as applicable). Administrators control role creation and admin assignments; the built-in admin role is protected. A role change revokes refresh sessions. Hiding a screen in the UI is not authorization: the API enforces permissions.

## Screens and data

| Area | Purpose |
| --- | --- |
| Daily / Weekly | Per-day MIS totals, approvals and weekly evaluation |
| Attendance / Expenses | Review synced attendance, edit allowed entries and expense cells |
| Reports / Sync & jobs | Download reports, email them, inspect runs, re-sync and backfill days |
| Sales performance / Customer visits | Visits, targets and customer activity |
| Mittal sales / Industrial Ajay | Read-only Google Sheets data when connected |
| Employees / Settings / My profile | Staff access, scheduling, providers and account details |

The routes also include enquiries, pipeline/follow-ups, biometric and Industrial Lalit screens; their usefulness depends on backend permissions and configured data sources. Trackolap requires `TRACKOLAP_API_KEY` and `TRACKOLAP_CID` on the **CRM backend** for MIS sync. Email needs configured SMTP or Brevo credentials and recipients in Settings. For Mittal/Industrial Sheets, configure Google OAuth on the CRM backend and connect from Settings; see [Google Sheets OAuth](../commerce/backend/GOOGLE_SHEETS_OAUTH.md). Optional integrations do not become functional simply by starting the UI.

## MIS scheduler (historical operating notes)

All schedules use `MIS_TIMEZONE` (default India time), irrespective of server timezone. Hours and switches are editable in Settings.

| Default IST time | Job | Effect |
| --- | --- | --- |
| 09:00–20:59 hourly | Hourly | Sync today's Trackolap attendance and expenses |
| 21:00 | Close | Close today (absent → Leave); optionally auto-approve |
| 08:00 | Morning | Recheck yesterday, optionally auto-approve, send daily MIS email |
| Monday 09:00 | Weekly | Email last week's Final Expense and weekly report |

Run **one** in-process timer by setting `MIS_SCHEDULER_ENABLED=true` on one backend instance (ticks every five minutes), or configure an external cron calling `POST /api/v1/mis/cron/tick` with `X-Cron-Secret: <CRON_SECRET>` every ~15 minutes; both triggers may coexist because database claims prevent the same slot running twice. The [commerce workflow](../commerce/.github/workflows/mis-cron.yml) expects `MIS_CRON_URL` (full endpoint) and `MIS_CRON_SECRET` as GitHub Actions secrets and can wake a sleeping server. A late tick catches the close until midnight, morning until the close hour and weekly through Tuesday; hourly slots are **not** backfilled automatically. GitHub schedules and sleeping hosts can delay runs. Review **Sync & jobs** and alert recipients if reports fail. Manual CRM edits survive sync; **Sync & jobs → Load history** loads at most 92 days per run, subject to Trackolap retention. The [backend scheduler guide](../commerce/backend/README.md#mis-scheduling-and-external-services) covers HTTP error codes and setup.

## Build, deployment and checks

```powershell
npm run lint
npm run build
```

There is no CRM frontend test script in `package.json`. `npm run build` runs `next build` **and** `opennextjs-cloudflare build --skipNextBuild` to create `.open-next/` for Cloudflare Workers. `npm start` runs the Next server locally on port 3001; it is **not** the Cloudflare deployment command. The repository includes `wrangler.jsonc` and `open-next.config.ts`; if deploying as a Worker, configure the Cloudflare project and deploy the built worker with the appropriate Wrangler workflow. Set `NEXT_PUBLIC_API_URL` to the publicly reachable CRM backend URL before building, allow the deployed origin in backend `CORS_ORIGIN`, and run web-owned database migrations before deploying the CRM API. Protect provider secrets on the backend, not in `NEXT_PUBLIC_*` values.

If login fails, check the employee ID, migrated staff records and CRM backend readiness (`/api/v1/ready`); do not use the web email login. If requests 404, check that the API URL points at the combined or CRM service rather than web-only. For missing reports, check Trackolap, scheduler triggers, email configuration and **Sync & jobs** before assuming the frontend is broken.
