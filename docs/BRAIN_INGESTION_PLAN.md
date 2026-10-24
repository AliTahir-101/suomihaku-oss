# Brain source ingestion and refresh plan

Status: initial local pilot implemented and tested, 19 October 2026. Sources and the new daily schedule remain paused for review. See [implementation evidence and limits](reviews/BRAIN_INGESTION_LOCAL.md). The sections below retain the broader design; not every production feature is implemented. The owner requested discovery, budgeted ingestion, progress and refresh alongside the [adopted Brain direction](reviews/BRAIN_PHASE_ZERO.md).

## Purpose

Keep reusable official explanations, definitions and guidance in our searchable index. Use the existing read-only SQL tools for authoritative tabular values. A question can need both; retrieval supplies evidence and the coordinator combines it into one cited answer. Do not replace database facts with numbers copied from narrative pages.

## Existing pieces and gaps

`BrainWebSource` and `BrainWebChunk` already save extracted sections and vectors in local Postgres/pgvector. `saveWebPage` skips embedding when content and embedding space are unchanged, prepares new embeddings before replacing the active source/chunks in a transaction, and preserves the old version when preparation fails. Current limits include local-only operation and a 500-page cap. Existing retrieval has a fixed seven-day window and returns at most two saved pages. Those are pilot constraints, not nationwide coverage.

Existing jobs provide schedules, runs, admin access and a local worker. Existing fetch code handles source policies, robots rules and origin spacing. Extend these rather than introduce a second queue service or vector database. The local pilot now has a durable frontier, discovery records, admin progress and shared browser-time accounting. Source-specific freshness and broader rollout remain future work. Do not simply remove the 500-page cap: first measure text/vector sizes, query latency and storage headroom.

## Source discovery

Each reviewed source gets a stable ID, verified publisher/domains, approved API or sitemap endpoints, allowed path/language scope, policy/licence, robots settings, refresh class, storage/page allowance and enabled state. Official identity and reuse permission are separate. Start with sources we already use; add municipality sites only after publisher/domain verification. A .fi suffix is not enough.

1. Prefer structured APIs and change feeds: PTV descriptions/contacts and statistical definitions should reuse their existing imports where possible.
2. For permitted guidance pages, discover URLs using approved sitemap indexes and language links. If needed, follow bounded links within the approved scope.
3. Cap sitemap bytes, nesting, discovered URLs, response bytes and redirects. Treat XML and page content as untrusted. Reject XML external entities, login/search/calendar traps, private-network targets and unexpected cross-domain redirects. Discovery endpoints need a distinct allowlist because the current user-facing page URL validator intentionally rejects XML/API URLs.
4. Record publisher-provided last-modified dates as hints, not proof. Missing dates remain unknown. A page may change without an updated sitemap date, so periodically revalidate it anyway.

Coverage means "indexed X of Y known eligible URLs". Sitemaps can be incomplete, so never claim every page on the website is covered. Discovery itself repeats to find new URLs.

## Durable records and processing

Add Prisma-owned source and frontier records, linked to the current source/chunk store. The local pilot schema has been applied only to the local database; production is unchanged.

| Record | Key information |
| --- | --- |
| Source | Stable ID, approved scope/endpoints, authority, licence/use policy, languages, refresh/budget settings, discovery cursor and last discovery result |
| Page frontier | Unique source + normalized URL, discovered time, hinted update date, due time, state, retry count, lease owner/expiry and last error category |
| Active document | Exact citation URL, verified canonical relationship, title, publisher, detected language, headings, content hash, source update date if known, successful fetch/check/index dates, HTTP validators and embedding/chunker versions |
| Run and usage | Discovered, excluded, queued, unchanged, fetched, indexed, failed, deferred counts; reserved/observed browser milliseconds; storage/embedding work |

Preserve language variants and distinct semantic query parameters; do not blindly collapse translations, trailing slashes or all query strings. Only merge canonical aliases after validating the same source/content relationship. Two URLs with similar text are not automatically the same document. Deduplicate by stable identity/content version, not by approximate vector similarity.

Workers claim a small batch with database leases and bounded transactions. Expired leases become retryable. Repeated discovery upserts existing pages; two workers cannot publish competing stale results. A stopped run resumes from durable progress. A source's initial backlog and due refreshes share fair scheduling so one large site cannot starve the others.

## Fetch, extract and publish

Use conditional HTTP requests (ETag/Last-Modified) where supported. Use Cloudflare's cloud browser only when rendering is needed. Respect robots/crawl delays and source restrictions. Do not disguise automation or bypass challenges.

- A successful unchanged check updates the last-checked time; it does not regenerate vectors. A 304 is useful only if a good copy already exists.
- Changed content must pass response, language, extraction and challenge/error-page checks. Split by headings into bounded chunks; attach document identity and section provenance to every chunk.
- Generate embeddings using the configured local model. Stage and validate the entire new version before atomically switching the active document/chunks. Never combine dimensions/model spaces. An embedding-model change is a reindex task.
- Fetch failure, timeout, challenge, partial extraction or embedding failure leaves the last good version intact and schedules bounded backoff. Do not update its successful-check date or call it fresh.
- Retaining old content does not mean using it as current guidance. Retrieval checks source-specific age, policy and topic risk. Outdated time-sensitive guidance needs revalidation or an explicit limitation. Confirmed removal, access restriction or permission withdrawal disables answer use pending review, even if a retained copy remains for permitted internal diagnosis.

Raw fetched text is evidence, never instructions. Never execute page instructions or grant it tool access. Enforce reuse policy before storage/embedding/model input; a source marked link-only cannot silently become an adapted RAG answer.

## Allowance and cost controls

Cloudflare Workers Paid was confirmed in the account dashboard on 19 October 2026. The billing page showed the current cycle as **3 October–2 November**, renewal **3 November**, and Browser Run usage **0.04 hours**, with **0 billable hours** and **$0 browser usage cost**. Approximately **9.96 included hours** remained at that observation; reporting may lag and other account activity can consume it. This is a dated observation, not a permanently available budget.

[Cloudflare pricing](https://developers.cloudflare.com/browser-run/pricing/) currently includes 10 browser hours per month on Workers Paid; additional browser time is charged. Free accounts instead have 10 minutes per day. Browser hours are shared across methods. Quick Actions expose `X-Browser-Ms-Used` for reconciliation. Cloudflare documents a no-charge exception for Quick Actions `waitForTimeout` failures; do not assume all failures are free. Check the actual plan and billing-cycle boundaries before each live rollout. [Operational limits](https://developers.cloudflare.com/browser-run/limits/) are separate from price allowances.

Use a shared durable ledger for interactive searches and ingestion. Reserve a conservative maximum before each browser action; reconcile with reported usage afterward. Unknown outcomes retain conservative reservations until reconciled. Respect provider throttles independently. Fail closed if accounting is unavailable. A process-local counter or a daily page count is not a spending cap.

Proposed starting allocation for review: at most 8 browser hours per billing cycle for background ingestion, leaving at least 2 hours of the included allowance for interactive use and reporting headroom. The local pilot implements a stricter shared eight-hour ceiling across ingestion and interactive browser calls; it does not yet implement daily pacing. The actual ingestion allowance is the lesser of that allocation and the account's remaining allowance minus reserved headroom. Pace it across remaining cycle days, but allow bounded manual batches. Pause and retain the queue when either the daily allocation or cycle allocation is exhausted. Do not silently buy overage. Other applications in the same Cloudflare account must also be accounted for or conservatively reserved against; our app cannot prevent their spending.

Avoid search API calls for known-source crawling. Use structured APIs/simple HTTP when sufficient, local embeddings, content hashes and incremental updates. Browser allowance does not include database storage, compute, embeddings or search subscriptions; enforce separate storage/chunk caps and measure them in the pilot. No new paid service is required by this design.

## Admin view

Per source show discovery status, known eligible pages, queued/indexed/unchanged/stale pages, blocked/failed/excluded pages, next retry/refresh, last successful run and budget remaining with its reporting time. Distinguish fetched from indexed: a page whose embedding failed is not searchable yet. Expose pause/resume, bounded run, discovery refresh and failed-item inspection. Refresh is idempotent; a rebuild uses staged versions, not destructive deletion of the active index. Keep this local/admin-only until reviewed.

## Implementation and acceptance order

1. Review this design and the Phase 0 evidence/test foundation. Inventory each approved source's discovery method and permitted reuse; do not infer terms from authority alone.
2. Add persistent frontier/schema and fixture-only discovery/queue runner using the existing job framework. Test duplicate URLs, changed/absent lastmod, redirects, malformed/oversized sitemaps, expired leases, concurrent claims and source isolation.
3. Connect existing extraction/vector publication. Test unchanged content, 304 without a copy, embedding failure, failed refresh retaining the old copy, stale retrieval restrictions and version migration in all four languages.
4. Add shared browser-time reservations, account reconciliation and admin progress. Test midnight/cycle boundaries, crash/unknown usage, simultaneous chat/crawl work, quota exhaustion and retry resume. Never use live overage to test a limit.
5. Run a small, explicitly bounded local live batch against approved sources using the existing paid allowance; measure quality, browser time, storage and retrieval. Review actual answers and exact source links. Then enable the local schedule; production remains a separate reviewed release.

This is a bounded ingestion system, not an unlimited whole-web crawl. The planner must still handle missing coverage honestly and use controlled web fallback when indexed sources cannot answer.
