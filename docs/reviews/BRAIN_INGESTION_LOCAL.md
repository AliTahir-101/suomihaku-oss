# Source ingestion — local review, 19 October 2026

## What is available

Review at http://127.0.0.1:18790/en/admin/brain/ingestion after normal local admin sign-in. Finnish, Swedish and Russian use the corresponding locale prefix. The Brain settings page links to it. The app and existing local embedding service are running. Sources are paused and the daily schedule is disabled for owner review. No merge, deployment, production migration or paid AI-model call.

The new migration was applied only to `127.0.0.1:5433/suomihaku_local`. Operational queue/budget records have descriptions and are explicitly excluded from Brain SQL access.

## Behaviour

- Four source definitions: InfoFinland, Kela, Vero and Suomi.fi, using existing reviewed storage/adaptation policy. Adding another source requires scope and reuse review.
- Persistent robots/sitemap/page queue; unique source + URL; bounded sitemap depth, bytes, inventory and redirects; leases recover interrupted work. Publisher `lastmod` is a hint, not a verified publication date.
- Discover sitemaps daily; recheck pages after 72 hours even if their sitemap date did not change. Failed work retries after an hour; policy/removal/unsafe-input problems require inspection. Child sitemaps remain independently due when their parent returns 304.
- Ordinary HTTPS first; Cloudflare's actual cloud browser only when extraction needs rendering. No search API required for discovery. Respect source rules and crawl delays; do not bypass challenges.
- Successful text goes into existing `BrainWebSource` / `BrainWebChunk` Postgres/pgvector storage using local `embeddinggemma:300m`. Same content and embedding space skip re-embedding. New versions replace text/chunks atomically after preparation. Failed refreshes retain the last good copy and its previous successful-check date.
- Removed/restricted pages retain their stored copy but are aged out of answer retrieval. Existing retrieval still limits saved evidence to seven days and requires earlier revalidation for actionable guidance. Retention is not a claim of freshness.
- The shared application browser ledger caps ingestion plus interactive browser use at **8 hours per verified billing cycle**. Reserve 60 seconds before a request, reconcile `X-Browser-Ms-Used`, retain the reservation for unknown outcomes, and stop if the cycle is unverified or exhausted. Unexpected usage above a reservation halts further browser calls. This is an application guard, not an account-wide Cloudflare spending switch.

## Cost and scope

Configured cycle: 3 October through 2 November, ending 3 November. The account dashboard had shown 0.04 hours before this pilot. A conservative **five-minute baseline** covers that earlier usage. Four cloud tests reserved/recorded another 132.698 seconds: two successful requests reported 12.698 seconds in total; two failed timeout requests had unknown usage and retain 60 seconds each. The ledger therefore counts **432.698 seconds (0.1202 hours)** against eight hours. Other applications using this Cloudflare account must be reconciled separately. The next cycle stops pending verification; it does not silently start an unverified budget.

The existing **500 stored-page limit** remains. At capacity, discovery can continue within its 10,000-node/source inventory cap, but new page downloads wait; existing pages can refresh. This is deliberately not a claim of whole-site coverage. Page/chunk size caps can block unusually long pages rather than silently save partial guidance. A broader storage allowance, longer-page chunking, full language-link discovery and source-specific freshness are later review items.

## Reused work from the old repository

Inspected `../suomihaku/src/suomihaku/ingest/sitemap_pull.py`, `site_metadata.py`, and `tests/unit/test_sitemap_pull.py`. Ported the applicable behaviours into the current TypeScript/Prisma stack: HTTP and HTTPS sitemap namespaces, namespace-less/prefixed XML, gzip handling, Liferay child-sitemap query strings, allowed apex/www redirects, and independent child checks following an unchanged parent. No old credentials, migrations or database records were copied.

Live InfoFinland repeats identical URLs under several language labels; these deduplicate correctly rather than inventing separate translated documents. Language labels are not proof that different content exists.

## Evidence

- 369 offline unit tests pass; tests cover malformed XML/entities, namespace rebinding, gzip limits, URL/private-address restrictions, source policy, four-language extraction/hashes and usage settlement.
- Disposable local database integration suite passes: repeated discovery, changed hints, concurrent claims, expired-lease fencing, last-good preservation, 304-without-copy rejection, concurrent shared quota and unknown usage. Existing import/auth/queue/vector regressions also pass.
- Local production-mode build and TypeScript pass. Lint has only the two pre-existing generated Cloudflare declaration warnings.
- Browser test passes through normal captured-email sign-in: anonymous gate, four translated screens, pause/resume, light/dark and 390px viewport. Screenshots: `artifacts/ingestion-light.png`, `ingestion-dark.png`, `ingestion-mobile.png`.
- Bounded live discovery: InfoFinland root + 175 child sitemap URLs; one child/page inspected and indexed into eight chunks. Kela discovery: 3,944 eligible page URLs, three excluded URLs. No full crawl performed.
- Real saved-page similarity retrieval succeeds for English, Finnish, Swedish and Russian questions using original + Finnish queries and local embeddings. Real Cloudflare cloud-browser content fetch/extraction succeeds. Evidence: `artifacts/brain-ingestion-live.json`.
- Live rendering exposed a pre-existing 2-second action timeout. A bounded 15-second navigation/action timeout works for the tested source, remaining below the 60-second reservation. See Cloudflare's [timeout reference](https://developers.cloudflare.com/browser-run/reference/timeouts/) and [content API](https://developers.cloudflare.com/api/resources/browser_rendering/subresources/content/methods/create/).

This verifies ingestion and retrieval, not the quality of all generated answers. The broader narration/routing issues and the new golden answer evaluation remain separate work.

## Running after review

`npm run brain:ingest -- status` shows the local queue and budget. Resume a reviewed source in the admin screen, then queue a batch. The existing `npm run jobs:work` runner processes queued jobs; it may also process other enabled local schedules. `npm run brain:ingest -- tick` processes only one ingestion item for a bounded manual check. Stop/pause sources to retain pending work. The new 24-hour schedule is registered but disabled; enable it only after reviewing coverage and confirming which other local jobs are enabled.

Before production: review this pilot, measure a larger sample/storage headroom, verify the deployed runner/runtime and account-wide usage reconciliation, decide the monthly renewal procedure, then run hosted access/security and actual-answer evaluations. Nothing here enables production automatically.
