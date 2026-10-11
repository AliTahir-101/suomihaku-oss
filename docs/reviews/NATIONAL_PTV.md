# National PTV review
10 October 2026. Awaiting owner review; no approval to merge this increment.
PRs #6 and #7 were merged with explicit owner approval.

## Implemented
Separate national catalogue with all five PTV resource types, resumable ten-page batches, transactional checkpoints, shared provider pacing, same-run requeue, failure fencing, count/duplicate checks, removal quarantine and unchanged-source no-op publication.
Named municipality/region filters, linked publisher organisations and service channels, source-language fallback labels, escaped descriptions and safe provider URLs.
Origin statistics are now implemented; see [origin review](ORIGINS.md) for the separate annual imports, charts and admin controls.

## Initial increment evidence (before full capture)
- Lint and type checking passed.
- 28 unit tests passed.
- Fresh disposable local database applied all nine migrations. Integration tests passed checkpoint/resume, transient failure, partial publication protection, removal quarantine, mode isolation, stale claims and no-op handling.
- 30 desktop/mobile Next browser tests passed, including protected national job queueing and accessible directory filters/contact cards.
- Both dependency audits: zero advisories.
- Official source validation: 100 captured live records for each of the five resources validated; a live local batch saved 1,000 organisation records and checkpoint page 11. No full national live snapshot was published.
- Linked fixture: three services, two organisations, three channels, four connections, one shared description. Source pages captured from the official PTV v12 API with local server credential, CC0. Sample pagination rewritten to describe only the sample.
- Linux OpenNext/Cloudflare build passed. All 30 desktop/mobile browser checks passed against the local Worker, including the national directory and admin queueing. A visual review confirmed publisher labels, source-language names, visit addresses and provider links. Final GitHub CI remains a PR gate.

## Failures resolved
New migration initially missed the required JobSchedule.updatedAt value on the local database. Corrected before commit; completed the missing local insert and reconciled the failed migration record. A fresh database then applied all nine migrations successfully.
Initial browser run encountered a generated Next manifest parsing failure. Cleared only the generated .next cache; focused and complete browser reruns passed.
Live organisation validation found the documented municipality-organisation area variant only contains municipalities. Added explicit variant handling and regression coverage.

## Limits and review focus
Full national source capture, hosted scheduling, retention/restore and large-dataset performance remain unverified. Capture-time updates can cause conservative retries; this is not an upstream atomic snapshot.
Service records include private/nonprofit publishers; avoid government-endorsement wording. Service coverage and physical channel location are distinct.
Connection contacts can override channel contacts. Missing relationships stay visibly unavailable. Detailed hours, accessibility and producer roles remain preserved in source payloads but are not fully rendered.
No real email, cloud deployment, paid upgrade, new external credentials or AI calls.

## Full national capture attempt — 10 October 2026
The complete live attempt **failed validation and was not published**. Do not describe PR #8 as nationally verified or ready to merge.

Build a2603e9c-1ddf-4160-adc4-2033799af6a7 saved 2,254 organisations, 307 shared descriptions, 30,133 services and 72,900 service channels (105,594 records). Channel page 730 was withheld; connection capture did not begin. The provider advertised 72,998 channels and 175,951 connections.

Findings and recovery evidence:
- An older organisation capture was quarantined after the first-page comparison changed. The fresh capture passed organisation, description and service completion checks.
- Service page 261 contained a published identity with an empty languageVersions object. The normalizer now retains it with “Source title unavailable”, preserves the original payload, and has regression coverage. All 28,561 records staged at that point were revalidated before the same capture resumed.
- At channel completion, first-page comparison found only top-level migratedAt changes across the 100 records. Raw provenance is retained, while the versioned content-v1 stability hash and no-op comparison now exclude only that migration timestamp. Publisher dates and all content fields remain compared. Tests explicitly reject publisher changes.
- Checkpoint recovery reconstructed the original first page from saved normalized columns and raw payloads, matched its original SHA-256, and compared every published field with the fresh page. Recovery waited for the shared lease to expire. A diagnostic restart created a separate 500-organisation candidate; it was stopped and marked failed, without deleting saved source data.
- The final channel page then hit the unique-key guard: **92 of its 98 IDs had already been staged**, leaving only six new IDs. The total still reported 72,998. Fresh adjacent pages 729/730 did not overlap, which indicates ordering changed during the longer capture rather than proving the current adjacent pages are intrinsically duplicated.
- The final page insertion was rechecked in a rollback-only transaction. Nothing was force-published or silently deduplicated. Across-page uniqueness failures now surface as PTV_DUPLICATE rather than a generic import error; a database regression verifies the previous publication survives.

The current OpenAPI search contracts expose page/pageSize and filters, but no snapshot token, stable sort parameter or cursor. The migration timestamp on a sampled channel changed from 19:21:40Z to 20:20:59Z. This is evidence of source migration during this capture, not a claim about a guaranteed hourly schedule.

## Remaining national release gate
Before promoting the national live directory, demonstrate a complete consistent capture. Resolve pagination with a provider-supported stable ordering/snapshot contract, or implement and test bounded partition/reconciliation with identity/count checks and archive handling. Do not bypass the duplicate guard, fill missing records with invented values, or label the sample national live data. An unbounded restart loop is not the remedy.

Read-only repeatable audit: `npx tsx scripts/verify-national-ptv.ts --live`. It requires a published snapshot and reports all resource counts, missing relationships, geographical query timings and storage. Fixture audit passed; live audit cannot pass while the national catalogue is unpublished. Hosted scheduling, retention/restore, repeat-capture comparison at full scale and production capacity remain separate launch gates.

## Combined local checks
34 unit tests passed after the migration-timestamp regression was added. Fresh-database integration applied all 11 migrations and passed. Next browser suite: 34 passed. Local Linux Cloudflare Worker suite: 34 passed after the origin admin summary query was bounded. CI d33a7b3 passed in run 38081916489; the subsequent timestamp/duplicate-classification change must also pass CI before review completion.


## Reconciliation follow-up (11 October 2026, verification in progress)
Protocol 2 reconciles identical overlaps instead of rejecting them, rescans missing IDs within a three-pass resource budget, and fails on conflicting content or unrecovered counts. Final verification rechecks all resource totals/sample content and all published/archive feeds since capture start. Failed and partial builds remain invisible. New integration regressions recover a deliberately omitted 100-record page on a later pass, exhaust persistent omissions safely, and reject both publishing and archiving activity. The new migration was initially named before its prerequisite migrations; the fresh-database check caught this. Its uncommitted name and exact guarded local history entry were corrected without resetting data, and all 12 migrations subsequently applied to an empty test database.
Live result and final browser/CI evidence will be recorded after completion. No merge or deployment authorized by this report.


## Protocol 3 change catch-up — 11 October 2026
Owner authorized fixing the moving-source capture, full verification, and merging PR #8 only after checks pass. The previous protocol-2 run failed at connection page 1604: expected 175,949 versus a later source total of 175,961. It had completed all 72,998 channels. This was source churn, not a reason to disable integrity checks.

Implemented additive migration 013 (`syncState`, `scanEpoch`). Capture accepts moving totals and revised published records; bounded per-resource archive/published catch-up reconciles changes, with exact-count repair and a final idempotent replay verification phase. Archive UUIDs for connections cannot be joined to public pair identities (confirmed by official schema and a bounded live archive response). Connection archives therefore require a new complete connection sweep. This limitation is documented in the runbook.

Fresh-database tests cover growing base totals, paginated published feeds, same-count replacement, content update, archive removal, overlap recovery, connection archive rescan, continuously moving tails, retry checkpoints, malformed archives, mode isolation and stale-job fencing. Existing public snapshots remain unchanged until publication. Migration, lint, types and unit tests were exercised; latest CI and full live results still need recording.

Local recovery: under provider-row lock, verified failed build `e2876a83-68c1-4f2c-bd9c-779123e331e1`, its protocol/status/error, live catalogue, age under 24 hours, lack of another staging build and four completed resource counts. Upgraded only this staging candidate, retained its original capture timestamp, restarted connections at page 1 with epoch 2 and a new connection watermark. Every retained resource still must pass protocol-3 catch-up and verification. The one-use recovery/probe scripts were removed. No public pointer was changed by recovery.

The full live verification is running. This section does not claim it has passed and does not authorize bypassing a failed gate.

## Delayed visibility and admin-scale follow-up
Catch-up and final verification replay the fixed capture-start window with a two-hour visibility buffer. A nonempty feed converges when replay makes no semantic content changes; it need not become empty. Already-covered connection tombstones are remembered across a required full census. The buffer is a conservative local policy, not a provider latency guarantee. Fresh-database tests include a publication that becomes visible late with an older timestamp.

During the local Cloudflare browser run, the admin page timed out on its statistics preview. Inspection confirmed Prisma's nested take across multiple parent versions emitted a child query without SQL LIMIT and trimmed in memory. The new reader uses a fixed catalogue of ten mode/scope keys, selects only needed fields and issues a root-level LIMIT 24 for each version. On the populated local database the statistics summary took 41 ms versus roughly 390 ms before the change; these are diagnostic samples, not a load benchmark. Integration tests verify capped previews with the named-language dataset. Type checking, lint, 34 unit tests and the full fresh-database integration suite passed. Updated CI, browser and live national verification remain gates.

## Systematic read-budget prevention
At the owner's request, expanded the fix into shared SQL-limited population/demographic/language readers, origin overflow sentinels, and a parameterized indexed LATERAL query with a per-service contact budget. Added an integration guard that inspects executed SQL for LIMIT, exercises the large named-language fixture and selected-area isolation, and tests skewed relationship fan-out. Added persistent coding requirements in AGENTS.md and the explicit launch gates in LARGE_DATA_READS.md. The national verification now reports payload budgets and admin-summary timing. Final head CI and national evidence remain pending.


### Durable large-feed correction (11 October)
The base census reached its last page, then catch-up stopped at 1,268 channel updates because the old implementation capped a change feed at eight pages. No candidate was published. Migration 014 replaces the in-memory window with a durable inbox and atomic data/checkpoint batches. Unit tests (35 on PR #8), typecheck, lint and a fresh 14-migration integration run passed, including over 1,000 changes, moving totals, overlapping pages, interruption at page nine, resume, and unchanged-candidate cleanup.

The guarded local recovery retained the exact original start time and private candidate. It checked the provider lock, expected failure, no concurrent staging build, no published live pointer, empty new inbox and actual saved counts. The connection census had 175,220 unique identities versus 175,961 advertised; this is explicitly unresolved and still subject to normal reconciliation/exact-count gates. Recovery only restored staging status; it did not mark the data verified. The full live run and CI remain merge gates.
### Connection-only recovery (11 October, following third census)
The third connection census completed, but the candidate failed with PTV_RECONCILIATION_EXHAUSTED: 175,903 stored pairs versus 175,961 advertised. Five read-only diagnostics showed 65 overlapping identities between current pages 1/2 and six between 2/3; a 20-page diagnostic found three previously missing pairs on page 2. These observations establish overlapping pagination, not proof that the entire deficit is resolved.

Added an explicit checkpointed, service-partitioned recovery tool rather than starting a new national capture. Existing organisation/service/channel data and capture age remain intact. Lint, generated Worker types/typecheck, 35 unit tests and the full disposable-database integration suite passed, including interrupted partition recovery, original age/repair-limit preservation, no direct publication and expiry/staging refusal. Live recovery and final audit remain outstanding until their result files show success.

## Completed national verification — 11 October 2026

The same preserved capture e2876a83-68c1-4f2c-bd9c-779123e331e1 published at 12:19:37 UTC. All 58 missing connection pairs were recovered: 175,961 connections, 30,137 services, 73,005 channels, 2,255 organisations and 307 general descriptions. The full live integrity/read-budget audit passed and the runner exited successfully. Geographic and search reads respected their limits; local response samples ranged from 26 to 69 ms. These are local diagnostics, not production load benchmarks.

PR #8 exact-head CI passed at 9a5864edde754c37f435e2c3d590fc3e098b3417 and it merged as 3a0d88b38d5024f7a496eaa0b8b411535e09f589. Earlier pending/failure notes above are retained as historical evidence. Hosted operations and production launch gates remain separate.
