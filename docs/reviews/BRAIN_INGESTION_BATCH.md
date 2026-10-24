# Larger source ingestion — local review, 19 October 2026

## Result and decision

The larger local run has **266 stored public pages and 1,687 vector chunks**. Do not raise the 500-page ceiling yet: 20/24 exact-source retrieval checks pass, and manual inspection confirms two substantial topic/direction misses plus two cases with useful but incomplete alternative evidence. No production change, merge or paid LLM call. Sources and the daily ingestion schedule are paused for owner review.

Review the local admin page at http://127.0.0.1:18790/en/admin/brain/ingestion (also fi/sv/ru). Detailed local artifacts: `artifacts/ingestion-retrieval-review.json`, `ingestion-batch-events.jsonl` and timestamped batch reports.

| Source | Stored pages | Current coverage |
| --- | ---: | --- |
| InfoFinland | 165 | All 179 currently discovered eligible page URLs attempted; 14 held for extraction/chunk/incomplete-content failures. This is not whole-site or all-language coverage. |
| Kela | 99 | 98 pages from this ingestion queue plus the prior Kela-card source. Of 3,944 eligible discovered URLs, 3,835 remain unattempted and 11 are held for extraction/chunk/byte limits. |
| Suomi.fi | 2 | Prior saved pages only; bulk discovery has not run. |
| Vero | 0 | Bulk discovery has not run. |

InfoFinland sitemap entries often repeat the same English URL under different language labels. Those are deduplicated; translated pages are not invented. Current source languages are English (177 including en-us), Finnish (41), Swedish (41), Northern Sami (2), Inari Sami (4), Skolt Sami (1). There are no Russian source pages in this sample; Russian questions were tested against cross-language embeddings plus their Finnish query variant.

## Storage and costs

- Source table including indexes: 876,544 bytes. Vector/chunk table including indexes: 8,806,400 bytes. Combined **9.23 MiB**; existing whole local database approximately 2.59 GiB. C: had approximately 39.46 GiB free at review. These are local measurements, not hosted billing estimates.
- No duplicate URLs (database key), no duplicate content fingerprints in the sample, and no source without chunks. Each exported chunk matches a stored source section.
- Simple HTTPS handles the useful pages; no search API or paid LLM requests were used for this batch. Local `embeddinggemma:300m` generated vectors.
- Shared Cloudflare ledger counts **1,092.698 seconds / 18.21 minutes / 0.3035 hours**, including the conservative five-minute prior-usage baseline. The limit remains **8 hours** for 3 October–2 November, ending 3 November. Eleven incomplete-page browser attempts retained their full 60-second reservations because measured billing usage was unavailable. This is conservative reserved/accounted usage, not a statement of Cloudflare's final bill.
- Other applications on the same account still require account-level reconciliation. The next billing cycle does not automatically receive an unverified allowance.

## Retrieval quality

Six topics × English, Finnish, Swedish and Russian = 24 checks. Topics: ALS rehabilitation, moving from the UK, benefit overpayments, OmaKela decisions, notifying Kela of a move to Finland, spouses' rights. Queries and expected pages were prepared from inspected saved guidance. Real local embeddings and the existing saved-source search were used; **no model translation or narration was tested**. The Finnish query variants are fixtures. Expected exact URL in the top two: **20/24**. End-to-end saved-source retrieval p95: **117 ms** in the final run, including embeddings and database reads.

Actual misses:

- Move notification, English and Russian: the Kela-card page supplies relevant instructions, but the second result describes moving **away** from Finland. Partial evidence, not a complete answer or a clean result set.
- Move notification, Finnish: returned housing changes and an administrative data-sharing page instead of the available move-notification guidance. Wrong audience and scope.
- Spouses' rights, Swedish: returned general rights and citizenship obligations rather than the available spouses page. Wrong subject despite plausible wording.

The same spouses page was retrieved in the earlier tiny pilot; more documents exposed ranking interference. Similarity alone is not an evidence-sufficiency check. The sample also contains old maternity-package product pages and professional guidance: these must not be presented as current general advice. Some extracted sections retain contents-list labels, and table-only content needs further extraction validation. A successful stored page does not prove that every original element is represented or that an answer is complete.

Before expanding: evaluate generic multilingual candidate fusion/ranking, audience and direction matching, add negative/ambiguous queries and actual answer checks, improve long-page/table extraction and language-link discovery. Keep the current sources available for those tests. Do not bulk-ingest thousands more merely because there is disk space.

## Corrections made during the batch

- Strict ingestion now accepts HTML up to the existing two-megabyte fetch ceiling, allowing Kela's large navigation template to be removed before extracting useful content. The smaller interactive extraction limit remains. Six previously rejected pages recovered on recheck; one still exceeds the fetch ceiling.
- Static sequential requests keep shared origin spacing and robots delays without reserving an unnecessary twelve-second browser execution window. Cloud-browser requests retain that window.
- Full language tags are retained, including smn, sms and regional tags. Five affected local pages were re-fetched; unchanged content reused its vectors while updating language metadata.
- Initial queue items are immediately eligible despite small host/Postgres clock skew. The integration test exposed this issue.
- Isolated batch startup is serialized, rejects an already-active source, pauses its source on exit, retains per-run reports and records every attempt. A second-batch rejection was exercised while InfoFinland continued.

## Portable corpus snapshot

Created and round-trip verified:

`artifacts/ingestion-export-2026-10-19T19-14-11-669Z/manifest.json`

`artifacts/ingestion-export-2026-10-19T19-14-11-669Z/sources.jsonl.gz`

266 pages, 1,687 chunks, 18,588,432 uncompressed bytes, 7,162,994 compressed bytes. The manifest includes SHA-256 checksums and the exact embedding space/model revision. It contains public text, vectors, URLs, titles, publishers, language and original fetch/check dates. It excludes accounts, conversations, credentials, crawler queues and spending ledgers. Export uses a consistent database snapshot, explicit fields, bounded reads and byte limits, and checks section/vector completeness.

This is a portable snapshot, **not a production import or proof of production readiness**. A future importer must recheck source policy/freshness, preserve original dates, atomically upsert each URL/version and require the exact embedding space or re-embed the saved text. Changing the answering LLM alone does not require re-embedding. The reviewed export contains existing partial coverage; keep the manifest with it.

Local commands:

- `npm run brain:ingest:batch -- infofinland 100` — up to 100 queue items, including sitemap work. Start with sources paused. No background scheduler is enabled by this command.
- `npm run brain:ingest:review` — repeat the saved-source retrieval/storage report using local embeddings.
- `npm run brain:ingest:export` — create a new bounded public-only snapshot while ingestion is paused.

## Validation

371 offline unit tests pass. Disposable database integration passes, including duplicate discovery, lease recovery, last-good preservation, conditional responses and shared browser-budget races. TypeScript and changed-file lint pass. Export decompression/hash and section/vector consistency checks pass against the real local corpus. Browser review status is recorded after the final local app restart below.

Final browser review passed after restarting the local app (the launcher had stopped on the package-script change): normal captured-mail admin sign-in, anonymous gate, all four languages, pause/resume, light/dark screenshots and 390px responsive layout. 136 documentation files pass the local link/credential-pattern check. All sources and the schedule were checked paused after the browser test; no leased queue item remains. The local review app is running at port 18790.
