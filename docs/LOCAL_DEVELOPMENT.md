# Local development

M1 is implemented. Install Node **22.23.3**, npm 10.9.9 and Docker Desktop with Linux containers. Work at the repository root, not in experiments/.

## First start (PowerShell)

```powershell
npm ci
npm run local:setup
docker compose up -d --wait db
npm run db:generate
npm run types:worker
npm run db:migrate:local
npm run dev
```

Open http://localhost:3000/en. Stop the dev server with Ctrl+C.

local:setup creates ignored .env.local only if it does not already exist. It never imports other projects' credentials. The template contains deliberately public local-only credentials. No provider key or cloud login is needed for M1. Environment values already set in the process take precedence over the local file; migration commands validate and print the host/database without credentials before writing.

Default database: localhost:5433 / suomihaku_local. Compose project suomihaku-app owns its volume and network. Other projects are not reused. Avoid docker compose down -v: it deletes the local data volume.

## Normal daily use

Start Docker, run docker compose up -d --wait db, then npm run dev. Keep the database running between sessions, or use docker compose stop when finished. Repeat db:migrate:local after pulling new reviewed migrations.

Public pages do not require a database or any provider credentials. GET /api/health is a no-store liveness check. GET /api/ready is a local-only no-store database/schema check; it returns 503 without error details if unavailable. It returns 404 unless APP_ENV is explicitly local. It is not a deployed monitoring endpoint or a user-facing database inspector.

## Tests

```powershell
npm run lint
npm run typecheck
npm test
npm run test:integration
npx playwright install chromium
npm run test:e2e
npm audit
npm audit --omit=dev
npm run check:docs
```

Integration tests require local Docker Postgres. Each run creates a random suomihaku_test_ database, applies the same committed migrations, checks Prisma writes/reads, rollback and pgvector, and drops only that generated database. They do not clear the development database. Host, database name and URL options are validated before writes.

Browser tests start their own Next dev server unless one already runs on port 3000. They cover desktop/mobile Chromium, keyboard skip links, navigation, language fallback, missing pages, security headers, reduced motion, no horizontal overflow, no external browser requests and axe checks on the three public pages. This is not a complete assistive-technology audit.

## Linux Cloudflare preview

Stop native Next development/build processes first: both paths write .next. Run:

```powershell
docker compose --profile worker up --build worker
```

This installs Linux dependencies in a separate named volume, generates types and Prisma, applies committed migrations to the local Docker DB, builds standard Next/OpenNext, then previews Workers at **http://localhost:18788/en**. The first build can take several minutes on a Windows bind mount. Wait for Wrangler's ready message.

To test that preview in a second PowerShell terminal:

```powershell
$env:E2E_BASE_URL='http://127.0.0.1:18788'
npm run test:e2e
Remove-Item Env:E2E_BASE_URL
```

Stop with Ctrl+C, then docker compose stop worker. Do not run native Windows Wrangler against this Linux-built artifact. Keep build/preview at /app within the same Linux workspace. No cloud credentials are mounted into the container. Dependency installation and initial image/browser downloads require internet access; ordinary app browsing and database tests use only local resources.

wrangler.jsonc is explicitly LOCAL: a placeholder Hyperdrive ID, localhost-only published port, public and preview cloud URLs disabled. Do not deploy it. A dedicated cloud configuration and isolated Neon/Hyperdrive resources are a post-review gate. Do not reuse the old compatibility Worker's IDs.

## Environment separation

| Target | Configuration | Data |
| --- | --- | --- |
| Local | ignored .env.local from .env.example | Docker Postgres, fixture mode, fake AI |
| CI | generated local template and disposable Postgres service | synthetic test databases |
| Cloud development/preview | separate future Worker configuration and secrets | isolated Neon dev/preview database |
| Production | protected release environment and provider secrets | separate production Neon database and least-privilege runtime role |

Do not manually replace local DB URLs with production credentials to publish a release. Production secrets belong in a separate deployment environment. Database migrations use a separate direct credential outside the Worker. Releases select the environment; they do not rewrite the developer's env file.

The owner has authorized use of old Suomihaku credentials when needed. None are needed or copied for M1. Reuse later only after confirming service, target and scope; create separate dev credentials where isolation requires it. Never reuse the Barakah production database or accounts.

Implemented settings: APP_ENV, SOURCE_MODE, AI_MODE, DATABASE_URL, DIRECT_DATABASE_URL and the reserved public URL in the template. No sign-in, mail, Stripe, R2, live ingestion or AI is activated. Future settings are added with their feature; missing unused credentials cannot break the public shell.

## Troubleshooting

- Docker unavailable: start Docker Desktop in Linux-container mode.
- Port 5433 occupied: stop only the conflicting service you own, or change Compose's host port AND both local database URLs.
- Port 18788 occupied: change only the Worker host port mapping and E2E_BASE_URL.
- Database not healthy: docker compose logs db. Never reset the volume to hide migration errors.
- DB guard failure: use APP_ENV=local and the allowed local database; remote migration commands are deliberately absent.
- Type errors about bindings/client: npm run types:worker and npm run db:generate.
- Windows EBUSY or inconsistent build: stop both servers before rebuilding; do not share Windows node_modules with Linux.
- Wrong dependencies: use Node 22.23.3 and npm ci, not npm update or audit fix --force.
- A missing cloud env variable is not a reason to add real credentials to local development.

## Sign-in and admin development
local:setup now generates an ignored AUTH_SECRET if missing and adds capture-mode settings without replacing existing values. The owner-specific admin allowlist stays in .env.local. Open /en/signin, request a link and read it at /en/dev/mail; nothing is emailed externally. See [identity/admin instructions](IDENTITY_ADMIN.md).
Queue a validation run in /en/admin, then run npm run jobs:tick or keep npm run jobs:work running separately. The current job validates the saved sample only; it is not live statistics ingestion. Do not run the job runner during concurrency browser tests.

## Live importer and email increment
See [importer operations](STATFIN_IMPORTER.md) and [email setup](EMAIL_SETUP.md). The importer now supports explicit live mode into local Postgres, alongside fixture validation. Capture email remains the default. A real email smoke requires the explicit send command and recipient authorization.

## Municipality dashboard
After generating Prisma and applying local migrations, run `npm run stats:import -- --municipalities` to publish the captured official data. Open `/en/statistics`. The new municipality job also appears under admin controls. Use `npm run stats:import -- --municipalities --live` for an explicit local live import; fixture/live snapshots stay separate. The page selects by SOURCE_MODE and labels fixtures. Run `docker compose --profile worker restart worker` to rebuild the local Worker after source changes; avoid running a Next development build concurrently with the Worker build because both write `.next`. [Scope and source contract](STATISTICS_DASHBOARD.md).

## Named languages and PTV
Apply migrations 007/008, then run npm run stats:import -- --languages and npm run ptv:import for fixture previews. PTV_API_KEY is optional and server-only, needed only for explicit live PTV import. See [PTV runbook](PTV_INTEGRATION.md) and [language contract](NAMED_LANGUAGES.md). Current job controls include real bounded imports; early fixture-only descriptions above are historical. Email remains capture by default.

## Automatic local refresh after merges

`npm run dev -- --port 18789` now supervises the local Next.js process. Normal component edits use Fast Refresh. A changed Git commit/branch, added or removed route, or changed Next/environment configuration triggers a restart after the checkout has settled (about four seconds). Reload the browser after that restart if it still displays an old error page. Environment contents are never logged.

The launcher only stops the child process tree it started. It does not pull Git changes, alter credentials, install dependencies, migrate databases or restart production. After dependency or Prisma schema changes it stops with instructions to install/generate/review local migrations first. Repeated crashes stop after three retries. Ctrl+C stops the launcher and its server.

After merging or switching branches, keep this launcher running and wait for the new Ready message. Do not use the compiled Worker preview on port 18788 for automatic source refresh: that preview must still be rebuilt explicitly. Avoid a simultaneous Worker build in this checkout because it shares Next build artifacts.


## Scheduled refresh rehearsal

Use `npx tsx scripts/verify-refresh-worker.ts` to exercise the actual Workers handler against a disposable local database and a fresh, temporary KV store. It verifies idle skipping, bounded wake-up and active queue continuation. Add `--full-language` for the 313,326-row synthetic language import, repeat/no-op and interrupted-publication checks. No real email is sent. The application database is not reset. See [idle behavior and activation gates](REFRESH_OPERATIONS.md#idle-aware-scheduling--implementation-14-october-2026).

The production refresh configuration remains disabled and contains placeholder Hyperdrive/KV IDs. Do not deploy it as-is. The hosted rehearsal entrypoint in `tests/workers/hosted-refresh.ts` is test-only, pins its isolated database, has an expiry and a durable single-attempt guard, and must never be wired to production. Test credentials stay in the ignored `.env.refresh-rehearsal`; the one-off deployment configuration stays under `.git/`. Local ordinary development needs neither file.
