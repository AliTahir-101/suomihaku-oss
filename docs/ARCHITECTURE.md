# Architecture

Decision date: 10 October 2026, revised after the requested live compatibility test. Cloudflare Workers is primary; Vercel is a fallback. See [measured results](CLOUDFLARE_COMPATIBILITY.md). This retains Barakah's React/Next.js approach without reviving the old Astro/Python request pipeline.

## Base

One Next.js App Router application, React, TypeScript and Tailwind on Cloudflare Workers through OpenNext. Use Linux/Docker for the Worker build, preview and deployment in the same workspace. Local Node development plus Docker Postgres 17/pgvector. Managed Postgres on Neon. Prisma is the only schema/migration owner in the NEW database.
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

Initial managed bulk/API runner candidate: GitHub Actions with manual dispatch/schedule and recorded private-repository minutes. Cloudflare Cron can trigger short bounded maintenance/reconciliation; choose a separate durable job runner if work exceeds runtime limits. Persist cursors and leases; do not rely on work continuing after a request returns.
General web scraping is not automatically enabled by changing hosts. A separately permitted runner and source permission review are required before enabling website extraction. Until then serve imported permitted evidence or source links. API integrations also obey provider/host terms.

## Fresh database and migration

Barakah and old Suomihaku data remain untouched. Translate useful schema concepts into new reviewed Prisma migrations. Do not copy all tables or migration history; never run Alembic against Prisma-owned tables.
Retained Python tools must use a versioned import/staging contract and may not change the new schema. The deployed web request path is TypeScript; no permanent Python hosting is assumed.
Real data migration is a separate reviewed operation: approved public records only, source policy/version mapping, counts/hashes and selected value reconciliation, compatible embeddings or re-embedding. No implicit transfer of old users, queries or fixtures.

## Explicit choices

M1 includes the Linux OpenNext build/preview path. Do not switch to vinext merely because it is Cloudflare's new default: it was not the implementation tested. Keep model/storage interfaces portable; choosing Workers does not require Workers AI or Vectorize. Request-scoped Prisma clients use Hyperdrive at deployment; SQL caching is disabled for auth/private data. Controlled migrations use direct Neon access outside Workers.
Keep Auth.js/Prisma direction unless compatibility/security evidence warrants a documented change. Do not switch to Neon Auth, Supabase or Clerk merely because a tool advertises it.
Exact LLM, embedding version, chart package and first statistical table are chosen with evidence in M2/M3.
