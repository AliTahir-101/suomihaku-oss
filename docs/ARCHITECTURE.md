# Architecture

Decision date: 10 October 2026. This handoff supersedes earlier Cloudflare-first proposals in the old repository: the owner now prefers Barakah's Vercel deployment approach and plans Pro before announcement.

## Base

One Next.js App Router application, React, TypeScript and Tailwind on Vercel Node runtime. Local Node plus Docker Postgres 17/pgvector. Managed Postgres on Neon. Prisma is the only schema/migration owner in the NEW database.
Reuse Auth.js database-session patterns at M4, Stripe at M5 and R2 when uploads are needed. Verify supported compatible versions rather than copying old pins.

One app is enough. Code modules do not each need servers. No Redis, separate vector database or VPS at launch. Provider interfaces stay small; no speculative framework.

## Proposed layout

- src/app: localized public routes, private areas and API handlers.
- src/components: accessible UI.
- src/lib: validated env, database and infrastructure clients.
- src/modules/sources: authoritative source/use registry.
- src/modules/ingestion: adapters, validation, staging and publishing.
- src/modules/statistics: catalogue and exact numerical queries.
- src/modules/search: retrieval, evidence checks, generation and caches.
- src/modules/businesses and billing: memberships, listings, subscriptions and entitlements.
- src/modules/operations: leases, budgets, rate limits and audit.
- prisma: schema and ordered migrations, including raw SQL where necessary.
- scripts and tests: bounded job commands, fixtures and acceptance tests.

Create modules when used, not empty folders for every future concept.

## Request and job boundaries

Browser → Next handler/server function → validated domain service → pooled Postgres/provider.
Charts and exact calculations do not need AI. Private responses never enter shared public caches.
Scheduler → bounded job → checkpointed fetch → validate/stage → atomic publication → invalidate derived caches.
The same job runs locally from fixtures; no job logic embedded exclusively in a cloud cron endpoint.

Initial managed bulk/API runner candidate: GitHub Actions with manual dispatch/schedule and recorded private-repository minutes. Vercel Cron is for short permitted maintenance/reconciliation within plan limits. Persist cursors and leases; do not rely on work continuing after a request returns.
Vercel's fair-use guidance lists scrapers as disallowed. General web scraping is not part of the Vercel app. A separately permitted runner and source permission review are required before enabling website extraction. Until then serve imported permitted evidence or source links. API integrations also obey provider/host terms.

## Fresh database and migration

Barakah and old Suomihaku data remain untouched. Translate useful schema concepts into new reviewed Prisma migrations. Do not copy all tables or migration history; never run Alembic against Prisma-owned tables.
Retained Python tools must use a versioned import/staging contract and may not change the new schema. The deployed web request path is TypeScript; no permanent Python hosting is assumed.
Real data migration is a separate reviewed operation: approved public records only, source policy/version mapping, counts/hashes and selected value reconciliation, compatible embeddings or re-embedding. No implicit transfer of old users, queries or fixtures.

## Explicit choices

No OpenNext/vinext migration in M1. Cloudflare R2 or Workers AI REST can be external providers without hosting the app on Cloudflare.
Keep Auth.js/Prisma direction unless compatibility/security evidence warrants a documented change. Do not switch to Neon Auth, Supabase or Clerk merely because a tool advertises it.
Exact LLM, embedding version, chart package and first statistical table are chosen with evidence in M2/M3.
