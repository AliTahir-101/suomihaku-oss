# Reuse inventory

Inspected 10 October 2026: BarakahStoriesApp HEAD 4e7f5db7b4b5212ad97beb091e42bcc1105b2e04; old suomihaku HEAD 420f3029628fe4b391ab4202228f58739f7c831d.
Check local diffs: working files can be newer than these revisions.

## Barakah: inspect and adapt

- package.json: build/dependency patterns; do not inherit pins or old lint commands without verifying current compatibility.
- src/app/layout.tsx and components/styles: minimal shell and controls; replace story branding/routes/content.
- src/auth.ts, src/app/api/auth/[...nextauth]/route.ts, src/types/next-auth.d.ts: database sessions/email links. Remove story/family provisioning and Telegram side effects. Google is not currently configured and is new work.
- src/lib/auth-helpers.ts and permissions.ts: adapt to business memberships and operator roles.
- src/lib/email/index.ts, enginemailer.ts and templates.ts: delivery abstraction, new sender/credentials and local capture.
- src/lib/prisma.ts and db.ts: lifecycle/local-vs-Neon connections. Revalidate Prisma/driver transactions and pooling.
- prisma/schema.prisma: Auth.js relationships only as reference, not wholesale schema/migrations.
- src/lib/stripe.ts, stripe-sync.ts, stripe-portal.ts, stripe-billing.ts: server client, canonical subscription state and portal.
- src/app/api/stripe/checkout/route.ts, portal/route.ts, webhook/route.ts: signature verification and server checks; replace family/personal plans with slot quantity.
- src/lib/r2.ts and src/app/api/uploads/presign/route.ts: signing pattern; replace staff/story permissions with business ownership.
- src/lib/rate-limit.ts: candidate Postgres approach; prove concurrency and fail behavior. Not a ready-made AI spend ledger.
- docs/ENVIRONMENTS.md, vercel.json, prisma/vercel-migrate.mjs: environment separation and controlled migrations; retain Frankfurt Neon. Do not copy Vercel deployment files into the primary Cloudflare target or silently succeed when a DB is missing.

Do not inherit webhook claim-before-effects as permanent success: crashes can strand events. Use processing leases/retries/reconciliation.
Exclude stories/audio/player/captions/PWA/narrators/family entitlements, n8n/Telegram and production data/media/env files. No Git-history cloning.

## Old Suomihaku: preserve concepts and tests

- src/suomihaku/ingest/ptv.py, ptv_client.py and config/ptv.yaml: incremental import, archive/overlap/watermarks and last-good semantics.
- tests/unit/test_ptv_client.py, tests/integration/test_ptv_ingest.py and test_ptv_runner.py: import regressions.
- src/suomihaku/db/models.py and trusted_sources.py: source/provenance/service concepts.
- src/suomihaku/core/freshness.py, content_hash.py and embed_batch.py: source dates and changed-only embeddings.
- src/suomihaku/retrieval/hybrid.py and confidence.py: candidate algorithms, not evidence of live integration or calibrated scores.
- src/suomihaku/pipeline and app/answer_stream.py: selective TypeScript port of flow/evidence/progress/cancellation.
- web/src/islands/SearchAsk.tsx, askApi.ts, searchCopy.ts and tests: source cards, parser, retries, language and citation behavior.
- tests/unit/test_search_reliability.py; integration test_ask_seeded.py, test_freshness_db.py, test_exact_cache_db.py: reliability tests.
- docs/INGESTION.md, SECURITY_MODEL.md, FRESHNESS.md, CACHING.md and policy/URL config: reference policy, resolve dated contradictions.
- scripts/test_database.py: disposable DB safety pattern.

## Old problems to eliminate

Process-local MemoryBudget and stub budget coordinator cannot enforce multi-instance caps.
Official-source retrieval returned unrelated pages for a Kela child-benefit question.
Unify duplicated host/source policies. Keep quote/link restrictions effective before prompts.
Do not inherit unrestricted second retrieval, optional SQL/search agents, automatic trust promotion or semantic answer caches.
Do not expose internal ptv:// citations: map to validated public service/channel URLs.
Old tests and Uvicorn success do not certify the new app or deployment. No fixtures, user queries or private records in production imports.
