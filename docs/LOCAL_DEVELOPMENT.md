# Local development contract

The application does not exist yet. The commands below are requirements for M1, not commands that work today. The documentation checker and the isolated compatibility experiment run today; product commands still belong to M1.

## M1 setup to implement

Use one recorded supported Node version (compatibility test used Node 22.23.3), npm with committed product lockfile, Docker Desktop and Git. The test has its own lockfile; exclude experiments/ from root compilation/tests. Vercel's retained Node 24.x setting is not the product runtime choice.
Compose project name suomihaku-app; isolated Postgres 17/pgvector container, localhost-only port (proposed 5433 to avoid old app), its own volume and healthcheck. No reference repo volumes/networks reused.
The documented flow must become: npm ci → copy safe env template → docker compose up -d db → npm run db:migrate:local → npm run dev.
A convenience local startup script may orchestrate these, with explicit failure messages. Do not silently install Docker or reset a volume.

Planned package scripts: dev, build, start, lint, typecheck, test, test:integration, test:e2e, db:generate, db:migrate:local, db:deploy, ingest:fixtures, ingest:dry-run. Add only scripts actually implemented; document arguments and safety checks.
Production builds must not migrate/seed databases or contact live providers just to render public static pages.

## Cloudflare build/preview contract
Native Next.js development may run on Windows. Worker build, preview and deployment run in one Linux workspace via Docker or Linux CI. Native Windows OpenNext/Prisma output failed in the experiment. Linux-built WASM paths cannot simply be previewed from Windows. Stop preview before rebuilding to release file locks.
M1 must supply a documented Docker command that builds and previews the Worker against local Postgres, with no cloud login or cloud database needed. Use the Compose database service hostname from containers. Generate bindings with Wrangler. Keep direct migration credentials outside Worker runtime. Never copy the experiment's real Hyperdrive ID or branch credentials into product configuration.

## Environment matrix

Local: Docker DB; fake AI; small synthetic/approved source fixtures; captured email; Stripe test mode when M5 needs it; local/mock uploads.
CI: disposable Postgres service, no production/provider credentials, fixed clock and fixtures.
Retained Vercel fallback development: new Neon development branch configured; explicit opt-in instead of default local DB.
Cloudflare product preview: not yet provisioned. Configure a separate Hyperdrive/Neon target with synthetic data after M1 review. The compatibility Worker is disabled and must not become the product. Separate temporary/schema-only branches before independent migration previews.
Production: unconfigured at handoff. Separate branch/database and credentials at M6.

Pulling Vercel env must not overwrite the local Docker configuration unnoticed. Pull into an ignored separate file, inspect key names/target only, then deliberately select local or cloud development. Never print values.

## Env names to introduce by milestone

M1: APP_ENV, DATABASE_URL (runtime), DIRECT_DATABASE_URL (migration only), NEXT_PUBLIC_APP_URL, SOURCE_MODE=fixture.
M2: INGEST_LIVE=false, bounded source/run settings; PTV_API_KEY only at PTV integration.
M3: AI_MODE=fake, selected provider credentials/model IDs, token/time/concurrency limits, daily/monthly budgets, optional challenge secret.
M4: AUTH_SECRET, OAuth client credentials/callback configuration, email mode/provider/from; no secret prefixed NEXT_PUBLIC.
M5: STRIPE_SECRET_KEY (test), STRIPE_WEBHOOK_SECRET, server STRIPE_PRICE_SLOT_MONTHLY, R2 endpoint/bucket/access keys; restricted public delivery origin.
M6: CRON_SECRET/job credentials and production-specific values.

No .env.example yet: M1 creates one reflecting actual code, with only safe local placeholders and comments. Optional absent values must not fail unrelated features.

## Database safety and tests

Tests create a uniquely named disposable local database and drop only that verified database. Confirm host is local/service alias, name is test-prefixed, and it is not the configured development DB.
Migration commands must display a redacted target/environment before writing; remote production requires explicit release procedure. Do not add db:reset as a casual setup step.
Tests use the same migrations as runtime. Never mix fixture records into live-source publication. Production rejects fixture hosts/markers.
Use a fake clock and provider fixtures to make deadlines/rate-limit/revision tests repeatable.
Google/email/Stripe live test-mode smoke checks are additional to deterministic tests, with separate development credentials.

## Troubleshooting expectations

Document port conflicts, Docker not running, database not healthy, missing optional credentials, wrong Node version, migration drift and accidental env pull. Show actionable messages without secrets.
Owner should be able to run one documented command sequence and see the current milestone's feature.
