# Local PTV description retrieval review — 21 October 2026

Status: implemented locally; focused retrieval/conversation and database validation passed. Full vector indexing is still running. Chat stays disabled. No directory page is certified covered by this work yet.

## Data and boundaries

The current published PTV snapshot contains 40,702 fi/sv/en service language records: 30,013 Finnish, 6,085 Swedish and 4,604 English. It contains no Russian service descriptions. Russian questions search the multilingual embedding space; original evidence retains its actual language. Service-channel contacts still come from the bounded published SQL reader; channel descriptions have not been vector-indexed by this pilot.

The index projects only names, summaries, descriptions, instructions and conditions. It preserves the service ID, publisher organization ID, published build, publisher-reported publication value, snapshot date, source URL, language, original sections and content fingerprint. It does not convert snapshot dates into verified last-modified dates. Indexing is not factual/legal freshness certification.

All 40,702 language records were processed. Thirteen remain held by the unchanged SOURCE_UNTRUSTED_TEXT guard; 40,689 have searchable original text. The first bounded embedding batch completed 500 documents / 1,130 chunks. The rest remain pending vectors, not complete. Re-running materialization processed 40,702 existing records with zero inserts or changes. Nothing was deleted from the saved web corpus.

## Implementation

- Prisma-owned additive tables BrainPtvDocument/BrainPtvChunk; generated full-text columns and pgvector; the read-only brain.service_passages view exposes only the current published build. Local reader receives SELECT on that view, not writes to the backing tables.
- Local-only resumable CLI scripts/brain-ptv-index.ts: --materialize; --embed --limit=250; optional --area=KU179 prioritizes a validated geographic scope. It uses a distinct advisory lock, CPU embeddinggemma:300m, existing model revision checks, per-document atomic vector publication and the 5-GB disk reserve. No Cloudflare requests or hosted embeddings.
- Hybrid retrieval combines keyword and vector document rankings, groups by service identity, limits each retrieval branch to 40 documents and returns 12 services with a thirteenth overflow sentinel. Municipal coverage is not a physical-office guarantee. Keyword ranking uses the selected municipality as a generic locality signal; the model must still check the actual passage.
- Original user wording supplements the resolved service terms. Database connections close before model calls. Compact candidate previews retain all 12 candidates; nominated services undergo another review with original bounded evidence before structured contacts are read.
- Follow-ups must not retain a service merely because its title matches: identical titles occur in different municipalities. Exact cited service IDs are intersected with the current scoped shortlist; otherwise the model reviews again. New city or need invalidates retention.
- Per-language text search handles Finnish/Swedish/English/Russian inflections. A Finnish query cannot rely only on exact unstemmed words. Semantic search remains cross-language.

## Review limits

The first live agent trials found wrong-city follow-ups and candidate loss due to a model-input budget. Those failing reports are preserved. A retrieval hit or a passing name-pattern assertion is not enough to certify page coverage. Strict current tests require actual municipal service IDs, valid sources, contact continuity and topic changes.

No ingestion decision is changed to covered. The Suomi.fi directory inventory remains review-deferred. Exact field/language/source equivalence, current index completeness, successful realistic conversation checks and owner review are still required before suppressing any directory page as covered. Similarity alone is insufficient.

The separate Suomi.fi crawl stopped after 192 attempts / 118 saves: 54 removed responses, 13 size holds, five incomplete extractions and two unsafe-text holds. Its stop and queue are preserved; no duplicate crawler was started. Existing export byte-bound limitations remain; these new index tables are not yet included in a verified portable export.

Final test results and run status are recorded below. No production, merge, hosted-model spending or browser-limit changes.

## Diagnosed query bottleneck

An exact Russian-question diagnostic reproduced 3,585.9 ms of execution: PostgreSQL chose thousands of per-document heap lookups before filtering tokens. A first CTE experiment made it worse (~8 seconds) and was replaced, not retained. The final query materializes matching index keys before loading the published passage view. The search-key view exposes only public PTV index references/tokens, never raw page text, contacts or private data; answer text still requires the current-published view. The same measured query then took 406.0 ms. The application retains statement_timeout=3s/query_timeout=4s; only the diagnostic EXPLAIN used an eight-second bound to reveal the bottleneck.

Generic source-selection corrections also include language stemming, safely encoded prefix terms, municipal-name/locality signals, all-candidate compact previews followed by full chosen-evidence verification, and exact-ID follow-up reuse. These are retrieval/routing changes, not question-specific answers.

Pending embedding work can use scripts/brain-ptv-index-all.ts: at most 200 batches of 250, a three-hour pass boundary, a separate single-pass advisory lock, the child indexer's own lock, unchanged local-only/disabled-chat assertions and disk reserve. It reports pending and held work separately. It must not mark a three-hour stop or held work complete. This job consumes local CPU rather than Cloudflare browser time.

### Broad-term retrieval refinement

The broader Finnish childcare test also exposed over-reading of national keyword matches before local filtering. Added a covering identity index and a text-free document-key view: keyword-index keys -> current geographic service scope -> published passage loading. This preserves the same matching set while avoiding unnecessary full-description reads. With the final scoped path, the unchanged 12 strict source-ID tests and resolved contact follow-ups pass in all four languages (127–1,106 ms in that run). These are local sample results, not exhaustive coverage of all services.

The new views expose only derived public search keys (tokens/references), with PUBLIC revoked. All returned text still comes through the current published build view. No account/private schema access was added. Local role grants are local-only and need an explicit production role migration/review later.

## Verified local review and continuation

All 12 strict retrieval cases passed, and all 12 live local-model conversation turns passed across Finnish, Swedish, English and Russian: initial service discovery, contact follow-up and a change of topic. The tests require reviewed service IDs, scoped source evidence and canonical citations; they do not merely check plausible wording. These sample checks do not certify every service, final UI narration or directory-page equivalence. No pages were marked covered.

Validation completed: 27 focused unit tests; full disposable PostgreSQL integration suite (exit 0, including new PTV scope/publication/deduplication/language checks); TypeScript; scoped lint; diff whitespace check. Evidence: artifacts/ptv-hybrid-local-review.json, ptv-agent-local-review.json, ptv-unit-last.log, ptv-integration-complete.log, ptv-types-last.log, ptv-lint-last.log and ptv-integration-lint.log. The language regression explicitly combines stemming with the safe prefix fallback; Swedish stemming alone does not cover every definite form.

One background local embedding pass is active: parent PID 8324 (verified with a single child). Read artifacts/ptv-index-pass-latest.json and ptv-index-full.log/.err.log before continuing; never launch a duplicate. At the recorded seven-whole-batch boundary it added 1,750 documents / 4,076 vector chunks to the initial 500-document / 1,130-vector pilot: 2,250 completed documents / 5,206 vectors. Another batch was in progress and is excluded from these totals. Remaining at that boundary: 38,439 pending documents and 13 held. All 40,689 accepted descriptions already have full-text indexes. A bounded pass ending is not full completion; use its final actual report.

Chat remains disabled; actual local POST /api/search returned 404 after the dev restart. No hosted models, production change or merge. PTV embedding uses local CPU and no Cloudflare browser time. Last measured shared browser use: 12,164,740 / 28,800,000 ms (about 3h23m of eight hours); disk free about 18.4 GiB, with the unchanged 5-GiB reserve. No saved corpus was removed. Portable export integration for these PTV tables and the existing large-corpus export bound remain outstanding.

Suomi.fi follow-on review at 02:03Z: all 91 held pages inventoried; seven guarded HTTP samples verified continuing holds, including both generic errors now diagnosed as size-bound failures. No holds cleared. Collection preflight passed with disabled chat and intact corpus; resume one eligible-queue pass after the active bounded PTV pass finishes. See continuation for evidence and exact sequencing. Shared browser usage unchanged.

## PTV eligible indexing finished; Suomi.fi resumed — 21 October 2026, 06:58 Helsinki

PTV pass ended normally at 03:54:32Z: 161 whole batches added 40,189 descriptions / 93,804 vectors; including the initial 500 / 1,130 pilot, totals are 40,689 ready descriptions / 94,934 vectors, zero pending and 13 held SOURCE_UNTRUSTED_TEXT (fi8/sv3/en2). Ready by language: fi30,005/sv6,082/en4,602; no Russian source descriptions, cross-language retrieval remains supported. Eligible indexing finished with holds, not all source work complete. No held record was cleared or Suomi.fi page marked covered.

Post-index retrieval and resolved contact-follow-up checks: first run 11/12 passed with one Finnish library statement timeout; preserved in artifacts/ptv-hybrid-full-index-first-run.json. One unchanged repeat passed all 12 cases in four languages (221–280ms reported per case), artifacts/ptv-hybrid-local-review.json. This does not prove cold-query reliability or final narration; keep chat disabled and investigate cold performance before enabling it. No timeout, assertion or source check weakened.

Fresh collection-only preflight passed with zero missing/invalid stored chunks and actual chat disabled. One hidden Suomi.fi parent PID21024 / child1260 started 03:57:04Z, logs artifacts/ingestion-suomi-after-ptv.log and .err.log. First bounded 250-attempt batch is still in progress: zero finished batches at this handoff, so do not report partial progress as whole-batch totals. Eligible pages are saving; prior reviewed holds/deferred pages remain. Do not start a duplicate. Inspect final batch reports and guards on the next heartbeat; repeated failures still require review, not blind restarts.

At 03:57:55Z durable browser accounting was 12,284,740 / 28,800,000ms (includes reservations), disk free 24,810,258,432 bytes, local chat disabled. Page ceiling remains unlimited; eight-hour cap and 5-GiB reserve unchanged. Existing v3 export/restore snapshot remains verified but predates the final vectors/new source pages; refresh at a natural ingestion pause/completion, not every heartbeat. No production, hosted AI, merge or deployment.
