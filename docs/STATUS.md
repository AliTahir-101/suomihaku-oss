## PTV bounded refresh passes — candidate — 11 November 2026

The national PTV refresh failed during a moving change-feed reconciliation after an initial census lasting about four days. The candidate pins census/feed endpoints, finishes each bounded resource pass before retrying, rejects unstable inboxes and shares time/request/byte limits across up to eight checkpointed operations per invocation. Specific sanitized failure details replace the previous generic error. Main's 1,016 server + 23 renderer tests and dev's 1,056 + 23 pass, along with disposable database regressions, type/lint checks, Linux builds and both production Worker packages. Independent offline review found no remaining runtime blocker. PR151/152 await owner release review; no live recovery is claimed. Last-good publication, exact-count/lease/pacing checks, paused Migri collection and public-chat-off settings remain preserved. The refresh helper requires its own approved release. See [evidence and limitations](reviews/PTV_BOUNDED_PASSES_20261111.md).

## Production-model development tests and evidence handoff — 11 November 2026

PR148 is merged into dev at `97d2fecb6faec8dd59db1470bf958e9ecdfd91d2`. Explicit live development uses production OpenAI `gpt-6-luna` while keeping public chat disabled. Controlled live tests exposed selection-mask mismatch, reversed passage references and a 25,033-byte verifier request exceeding the old 24,000-byte limit. PR149's candidate narrows selection schemas, labels exact passage references and adds owner-authorized OpenAI budgets: 32/48/64 KiB requests and 1,024/2,048/1,536 output tokens for selection, writing and verification. Purpose-aware parsing, reservations and strict checks stay aligned; source/role validation still rejects unsupported answers. Capacity regressions pass 102 focused checks plus an independent dispatch/reservation matrix. Full Linux validation and the next changed-condition live result are separate review evidence. Production limits have not changed; no whole-route or Agent-versus-current quality pass is claimed. Paused Migri ingestion remains unchanged. See [scope, evidence and limitations](reviews/BRAIN_GUIDANCE_FACET_SCHEMA_20261111.md).

## Relational public guidance — local candidate — 6 November 2026

Implemented on `codex/relational-guidance-20261106`: distinct original-span participants may share an audience, and conditional public guidance retains source/task/role ownership through selection, cache, packing, writer and verifier. One shared row-support resolver prevents uncited same-packet claims from supplying quantities or instructions. Exact saved PTV/Migri fixtures produce useful partial guidance under controlled model decisions without inventing missing eligibility or procedure details. 68 focused offline checks and a separate 45-test legacy/source-selection run pass; maximum combined metadata still refuses before paid dispatch under the existing cap. The native Agent adapter test is blocked by an unavailable `ai` dependency; full Linux/type/lint/build and independent exact-head review remain pending. No release, paid call, corpus/queue change or public activation occurred. See [review and limitations](reviews/BRAIN_RELATIONAL_GUIDANCE_20261106.md).

## Prepared evidence handoff repair — 6 November 2026

Implemented on the isolated current-main candidate: immutable criterion-bound actor references and server-owned need-to-evidence bindings now reach the prepared writer/verifier and final gap report. Exact-main offline witnesses reproduce the previous rebinding/false-absence acceptance and show the candidate rejects those failure shapes. Native and Linux 936 server + 23 DOM tests, typecheck, lint, independent source review, production Worker packaging and dry run pass. PR140 (dev) and isolated PR141 (main) await owner review; release verification and a fresh current-versus-Agent live comparison remain pending. The corrected prospective decoder also passes independent review and 11 offline checks. Public chat stays off, admin remains enabled and Migri collection stays paused. The stopped V6 comparison and all unresolved reservations remain preserved; its settlement is not reconstructed. See [repair review](reviews/BRAIN_EVIDENCE_HANDOFF_FIX_20261106.md).

## Prepared passage ID correction — staged for review — 5 November 2026

Controlled replay reproduced a duplicate-ID scope-validation failure: six returned judgements all used the nested passage ID zero. Prepared inputs now use one flat ID per passage, preserving the same text, strict response checks and legacy fallback. 66 focused tests, focused strict types and lint pass. The changed-condition provider attempt has unknown delivery and is not a live-quality pass; its hold is retained. Full local Linux validation stopped at the disk-growth guard during test376, so exact-head remote checks and owner review remain required. Public chat stays off, admin access stays on, and no Agent promotion or ingestion resumption occurred. See [evidence and limits](reviews/BRAIN_PREPARED_PASSAGE_IDS.md).

## SEO build-now ready for owner review - 3 November 2026

Implemented SEO items 1 through 6: localized statistics metadata/H1, 12 contextual links, Finnish services metadata title, sitemap privacy exclusion, Finnish x-default alternates. Item 7 was reverted by owner decision on 3 Nov 2026 at 23:50 Helsinki: the original 30,000+ homepage descriptions are restored in all four locales, including social metadata and the root fallback. The unused replacement translation key is removed; other message values are unchanged. A Russian proposal is documented for native review only and is not applied. Follow-up checks pass: typecheck, lint (zero errors, two existing warnings), 667 server plus 23 DOM/runtime tests, native Next.js build (97 static pages), and four Chrome tests across 20 pages. Database access was disabled; mobile geometry checked at 320/390px. Visible homepage copy remains unchanged. Node 25 native checks do not verify the Node 22 Linux/OpenNext baseline or deployment. No git, PR edits, merge or deployment. See [SEO review](reviews/SEO_BUILD_NOW_2026-11-03.md) for all strings, acceptance evidence and owner decisions.

## Refresh guards round three - 3 November 2026

Implemented locally for AI Hub 328: column-only retention reads without row locks, set-based weather station writes and omission parsing, coded weather transaction timeouts, legacy PTV receipt recovery and smaller resumable steps. Typecheck, lint (two existing generated warnings), 693 server + 22 DOM/runtime tests and native Next.js build pass. Database limitations are recorded in [round-three evidence](reviews/REFRESH_GUARDS_ROUND3.md). The restricted-role, full-size weather and killed-census integration regressions are implemented but unexecuted: local PostgreSQL refuses connections and Docker access is denied. The owner-only SQL remains NOT APPLIED; no production access, environment/config edits, git commands, merge or deployment. Awaiting missing database/Linux checks and owner review.

## Refresh diagnostics and PTV v12 - 3 November 2026

Implemented locally for AI Hub task 319: privacy-safe job/retention failure diagnostics, richer operator alerts and archived PTV connection-pair handling. Native typecheck, lint (two existing generated warnings), 672 server + 22 DOM/runtime tests and Next.js build pass. Disposable database integration is blocked by localhost PostgreSQL refusal; Docker engine access also blocks Linux/OpenNext validation. Docs check retains five existing archive-link failures. Weather root cause remains unconfirmed; realistic consecutive-night fixtures and ranked hypotheses are recorded, with no speculative weather change or weakened guard. No deployment, real database access, grants, environment edits or git commands. Awaiting missing checks and owner review; see [evidence](reviews/REFRESH_DIAGNOSTICS_PTV.md).

## Refresh guards round two - 3 November 2026

Implemented locally for AI Hub 322 on top of task 319: complete 18-job audit, durable bounded scheduled retries, daily Helsinki permission checks, stale-job alerts, offline upstream contracts and optional live diagnostic. The historical table-wide retention SQL was not applied and is superseded by round three's least-privilege proposal. Native typecheck, lint, full unit suite and Next.js build pass; disposable PostgreSQL integration and Linux/OpenNext remain blocked by refused localhost connections and denied Docker access. No production verification, real DB access, environment/config edits, grants, git commands or deployment. Awaiting missing checks and owner review; see [round-two evidence](reviews/REFRESH_GUARDS_ROUND2.md).

## Privacy notice draft for owner review - 3 November 2026

Implemented the privacy notice in Finnish, English, Swedish and Russian, with footer/sign-in links and an AI interaction disclosure beside chat. Round 2 resolves the ten notice items, removes admin-only prose and the language cookie, localizes captured sign-in email, preserves theme only on explicit toggles, and adds bounded daily retention cleanup. Operational provider and retention assumptions remain for owner confirmation. Round 2 checks pass: 662 server + 22 DOM/Next runtime tests, typecheck, lint, native Next.js build, four-language localhost HTTP and 10 focused Chrome checks. The docs check has only five existing archive-link failures. No git command was run; the separate whitespace scan passes. Native checks used Node 25.2.1; the declared Node 22 Linux/OpenNext baseline, real database cleanup and deployment remain unverified. No PR, merge or publishing. See [privacy review](reviews/PRIVACY_NOTICE_GDPR_MINIMAL.md) for statement-to-law mapping and the owner confirmation list.

## Saved Migri production transfer complete; private release awaits review — 27 October 2026

All 782 saved Migri pages and their 4,508 new embeddings are verified in the inactive production corpus; the complete index contains 249,775 vectors. Metadata preparation and the final 12-turn EN/FI/SV/RU backend review finished. All eight Kela application/follow-up answers now contain practical supported instructions; some spouse questions remain partial or return cited excerpts. Final Linux checks, 654 server + 21 rendering tests, isolated DB integration and Worker build pass. PR105-specific owner review, approved deployment and authenticated admin runtime checks remain before activation. Public chat stays disabled, the prior generation stays selected, and scraping remains paused with 4,027 queued pages / 74 holds. All prior data and archives are preserved. See [release review](reviews/BRAIN_PROCEDURAL_ANSWER_MIGRI_RELEASE.md).

## Procedural answer fix and Migri production staging — 26 October 2026

Migri paused at 782 unique saved pages while the owner-requested Kela answer fix and data transfer are prepared. New text export verified; prior archives and checkpoints preserved. All 782 pages are present in a separate inactive production generation, with exact-record verification and Qwen indexing ongoing. The current chat generation remains unchanged and public chat is disabled. The bounded four-language local review and staged Linux release checks passed as described, with remaining spouse-answer fallbacks and one non-reproduced Swedish connection timeout explicitly recorded. Owner approved a USD 20 shared test cap and a 2 GiB working disk reserve (1 GiB absolute stop); jobs conservatively enforce 2 GiB. No release merge/deployment or ingestion resumption yet. See [release review](reviews/BRAIN_PROCEDURAL_ANSWER_MIGRI_RELEASE.md).

## Migri continuing — 26 October 2026 18:09 Europe/Helsinki

778 unique Migri pages saved; 4,036 page URLs queued and 74 holds preserved. Completed batch: 83 attempts / 17 indexed operations. Missing URLs and two new held URLs reviewed with checks intact. One guarded HTTP pass resumed with five-second spacing. Integrity, storage/budget and disabled-chat checks pass. Verified full/text export remains at 182 Migri pages; previously reported export-space issue unchanged. All checkpoints and archives preserved. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri continuing — 26 October 2026 17:11 Europe/Helsinki

767 unique Migri pages saved; 4,078 page URLs queued and 72 holds preserved. Previous pass: 351 attempts / 71 indexed operations. Missing URLs and four new held URLs reviewed with checks intact. One guarded HTTP pass resumed with five-second spacing. Integrity, storage/budget and disabled-chat checks pass. Verified full/text export remains at 182 Migri pages; previously reported export-space issue unchanged. All checkpoints and archives preserved. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri running — 26 October 2026 16:09 Europe/Helsinki

759 unique Migri pages saved; existing healthy HTTP importer continues with five-second spacing. Two completed batches: 200 attempts / 40 indexed operations. 4,108 page URLs queued; 72 holds preserved for review at next stop. Integrity, storage/budget and disabled-chat checks pass. Verified full/text export remains at 182 Migri pages; previously reported export-space issue unchanged. All checkpoints and archives preserved. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri continuing — 26 October 2026 15:09 Europe/Helsinki

722 unique Migri pages saved; 4,252 page URLs queued and 68 holds preserved. Previous pass: 117 attempts / 25 indexed operations. Missing URLs reviewed; held inventory unchanged. One guarded local HTTP pass resumed with five-second spacing. Integrity, storage/budget and disabled-chat checks pass. Verified full/text export remains at 182 Migri pages; previously reported export-space issue unchanged. All checkpoints and archives preserved. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri continuing — 26 October 2026 14:04 Europe/Helsinki

706 unique Migri pages saved; 4,311 page URLs queued and 68 holds preserved. Completed batch: 67 attempts / 13 indexed operations. Missing URLs and the new incomplete page reviewed with checks intact. One guarded HTTP pass resumed with five-second spacing. Integrity, storage/budget and disabled-chat checks pass. Verified full/text export remains at 182 Migri pages; previously reported export-space issue unchanged. All checkpoints and archives preserved. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri continuing — 26 October 2026 13:01 Europe/Helsinki

697 unique Migri pages saved; 4,345 page URLs queued and 67 holds preserved. Previous pass: 141 attempts / 25 indexed operations. Missing URLs reviewed; held inventory unchanged. One guarded local HTTP pass resumed with five-second spacing. Integrity, storage/budget and disabled-chat checks pass. Verified full/text export remains at 182 Migri pages; previously reported export-space issue unchanged. All checkpoints and archives preserved. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri continuing — 26 October 2026 12:00 Europe/Helsinki

680 unique Migri pages saved; 4,416 page URLs queued and 67 holds preserved. Previous pass: 323 attempts / 98 indexed operations. Missing URLs and all 14 newly held pages reviewed without weakening checks. One local HTTP pass resumed with five-second spacing. Integrity, storage/budget and disabled-chat checks pass. Verified full/text export remains at 182 Migri pages; previously reported export-space issue unchanged. All checkpoints and archives preserved. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri running — 26 October 2026 10:53 Europe/Helsinki

675 unique Migri pages saved; existing healthy HTTP importer continues with five-second spacing. Two completed batches: 200 attempts / 76 indexed operations. 4,436 page URLs queued plus one leased; 67 holds preserved for review at the next stop (inventory now requires pagination beyond the old 64-row diagnostic). Integrity, storage/budget and disabled-chat checks pass. Verified full/text export remains at 182 Migri pages; previously reported export-space issue unchanged. All checkpoints and archives preserved. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri continuing — 26 October 2026 09:50 Europe/Helsinki

618 unique Migri pages saved; 4,673 page URLs queued and 53 holds preserved. Completed batch: 85 attempts / 34 indexed operations. Missing URLs reviewed; held inventory unchanged. One guarded local HTTP pass resumed with five-second spacing. Integrity, storage/budget and disabled-chat checks pass. Verified full/text export contains 182 Migri pages; previously reported export-space issue unchanged. All checkpoints and archives preserved. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri continuing — 26 October 2026 08:58 Europe/Helsinki

597 unique Migri pages saved; 4,751 page URLs queued and 53 holds preserved. Previous pass: 993 attempts / 288 indexed operations. Latest missing URLs and all 15 newly held pages reviewed with checks intact. One guarded local HTTP pass resumed with five-second spacing. Integrity, storage/budget and disabled-chat checks pass. Verified full/text export still includes 182 Migri pages; previously reported export-space issue unchanged. All checkpoints and archives preserved. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri running — 26 October 2026 07:50 Europe/Helsinki

558 unique Migri pages saved; existing healthy HTTP importer continues with five-second spacing. Eight completed batches: 800 attempts / 225 indexed operations. 4,890 page URLs queued plus one leased; 49 holds preserved for review at the next stop. Integrity, budget, reserve and disabled-chat checks pass. Verified full/text export remains at 182 Migri pages; previously reported export-space issue unchanged. All checkpoints and archives preserved. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri running — 26 October 2026 06:52 Europe/Helsinki

491 unique Migri pages saved; existing healthy HTTP importer continues with five-second spacing. Five completed batches: 500 attempts / 118 indexed operations. 5,117 page URLs queued plus one leased, with 46 holds preserved for review at the next stop. Integrity, budget, reserve and disabled-chat checks pass. Latest verified full/text export includes 182 Migri pages; previously reported export-space issue unchanged. All checkpoints and archives preserved. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri running — 26 October 2026 05:56 Europe/Helsinki

453 unique Migri pages saved; existing healthy HTTP importer continues with five-second spacing. Two completed batches: 200 attempts / 48 indexed operations. 5,254 page URLs queued plus one leased; 40 holds preserved for review at the next stop. Integrity, budget, storage reserve and disabled-chat checks pass. Latest verified full/text export contains 182 Migri pages; previously notified export-space issue remains unchanged. All checkpoints and archives preserved. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri continuing — 26 October 2026 04:51 Europe/Helsinki

406 unique Migri pages saved; 5,312 page URLs and 25 sitemap entries queued, 38 holds preserved. Completed batch: 35 attempts / eight indexed operations. Missing URLs and the new short image-metadata hold reviewed; no checks weakened. One guarded local HTTP pass resumed with five-second spacing. Integrity, budget, storage reserve and disabled-chat checks pass. Previously reported export-space issue unchanged; all prior archives preserved. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri continuing — 26 October 2026 03:52 Europe/Helsinki

401 unique Migri pages saved; 5,268 page URLs and 42 sitemap entries queued, 37 holds preserved. Completed batch: 99 attempts / 23 indexed operations with reviewed missing URLs and no new extraction/embedding failures. Both repaired quota-refugee aliases saved successfully. One guarded HTTP pass resumed with five-second spacing; integrity, budget, storage reserve and disabled-chat checks pass. Previously notified export-space issue remains unchanged; prior verified archives preserved. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri continuing; export needs more space — 26 October 2026 02:56 Europe/Helsinki

385 unique Migri pages saved, with 5,134 queued page URLs and 91 queued sitemaps. Completed pass: 343 attempts / 76 indexed operations. New holds reviewed; two older quota-refugee pages now pass the tested accordion extractor and were scheduled for guarded retry. One local HTTP pass resumed with five-second spacing; integrity/budget/disabled-chat checks pass. Fresh full/text export cannot fit above the three-GiB reserve while preserving older archives: request about 2 GB more free space. Existing verified snapshot includes 182 Migri pages. Ingestion may continue under its unchanged disk guard. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri running — 26 October 2026 01:46 Europe/Helsinki

357 unique Migri pages saved. Existing healthy HTTP importer continues with five-second spacing; completed batch: 100 attempts / 21 indexed operations. Queued work and 37 retry holds remain; review new holds at the next stop. Integrity, storage/budget and disabled-chat checks pass. Latest verified full/text portable snapshot contains 182 Migri pages plus municipal/PTV; later pages and all checkpoints remain safely stored locally. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri continuing after held-page review — 26 October 2026 01:17 Europe/Helsinki

335 unique Migri pages saved; 4,678 page URLs and 262 sitemap entries queued, 35 holds preserved. Seven completed batches total 611 attempts / 132 indexed operations. Latest missing URLs and 13 newly held URLs reviewed; no checks weakened. One guarded local HTTP pass resumed with five-second pacing. Integrity, budget, storage reserve and disabled-chat checks pass. Latest verified full/text snapshot includes 182 Migri pages plus municipal/PTV. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri running — 26 October 2026 00:51 Europe/Helsinki

333 unique Migri pages saved. One existing healthy HTTP importer continues with five-second pacing. Five completed batches total 500 attempts / 104 indexed operations; active batch excluded. Queued work and 35 retry holds remain for review at the next stop. Integrity, budget, storage reserve and disabled-chat checks pass. Latest verified full/text snapshot includes 182 Migri pages plus municipal/PTV; all prior archives preserved. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri running; accordion repair confirmed — 25 October 2026 23:45 Europe/Helsinki

287 unique Migri pages saved. The existing guarded importer is progressing normally; two completed batches total 200 attempts / 44 indexed operations. All four repaired accordion URL nodes successfully passed normal live fetch/embed/save with attempt history preserved. Integrity, storage/budget and disabled-chat checks pass. Queued work and 29 retry holds remain; review new holds when the active pass stops. Latest verified full/text export contains 182 Migri pages plus municipal/PTV; prior archives preserved. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri accordion repair tested; collection resumed — 25 October 2026 22:50 Europe/Helsinki

245 unique Migri pages at the fresh checkpoint; previous whole pass 473 attempts / 104 indexed operations. Found and repaired a narrow Migri Liferay accordion extraction defect without weakening checks. Captured family-reunification/removal pages now pass; 36 regressions, typecheck and focused lint pass. Only four validated holds were scheduled for normal guarded retry, preserving history. One local HTTP pass resumed with five-second spacing. Chat remains disabled, storage/budget/integrity checks pass. Existing verified full/text export contains 182 Migri pages; ingestion and held work remain incomplete. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri running; refreshed export verified — 25 October 2026 21:48 Europe/Helsinki

224 unique Migri pages at the fresh checkpoint. One healthy local HTTP importer continues; three completed batches total 300 attempts / 68 indexed operations, with removed/held pages preserved. Queued work and 21 retry holds remain. Integrity, budget, storage reserve and disabled-chat checks pass. Full/text portable snapshot verified with 182 Migri pages plus municipal/PTV corpus; 42 later pages await a future snapshot. All prior archives preserved. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri continuation; export refreshing — 25 October 2026 20:45 Europe/Helsinki

182 unique Migri pages saved; 3,155 page nodes and 803 sitemaps queued, 18 retry holds retained. Completed batch: 63 attempts / 11 indexed operations; latest removed URLs and new short image-bank holds reviewed. Integrity, storage, budget and disabled-chat checks pass. One guarded HTTP importer resumed with five-second spacing. One consistent full/text exporter is running after storage headroom improved; do not duplicate or call it ready until verification completes. Prior verified archive preserved. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri continuation — 25 October 2026 19:42 Europe/Helsinki

175 unique Migri pages saved; 3,061 page nodes and 834 sitemaps queued, 16 retry holds retained. Whole batch: 93 attempts / 19 indexed operations; removed URLs and the new incomplete-HTTP hold reviewed. Integrity, budget and disabled-chat checks pass. One guarded local HTTP pass resumed with five-second pacing. Verified portable full/text snapshot contains 141 Migri pages plus municipal/PTV; 34 later pages await refresh and storage must be reassessed before another full export. Ingestion remains incomplete. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri continuation — 25 October 2026 18:44 Europe/Helsinki

164 unique Migri pages saved; 2,925 page nodes and 879 sitemaps queued, 15 retry holds retained. Completed pass: 129 attempts / 25 indexed operations across two batches, with reviewed missing URLs and no new extraction/embedding failures. Integrity, storage, budget and disabled-chat checks pass. One guarded HTTP pass resumed with five-second pacing. Latest verified full/text snapshot contains 141 Migri pages plus municipal/PTV; 23 later pages await refresh. Ingestion remains incomplete. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri continuation; refreshed export verified — 25 October 2026 17:44 Europe/Helsinki

145 unique Migri pages saved. Latest full/text portable snapshot is verified with 141 Migri pages plus municipal/PTV corpus; four later pages await the next snapshot. Last whole batch: 39 attempts / seven indexed operations, with reviewed missing/incomplete pages preserved. Integrity/budget/chat checks pass. One guarded HTTP pass resumed with unchanged five-second pacing and safeguards. Queued/held work remains. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri continuing; portable export refreshing — 25 October 2026 16:41 Europe/Helsinki

141 unique Migri pages saved. Last whole pass: 223 attempts / 45 indexed operations; missing URLs and two new content holds reviewed, all safeguards preserved. Integrity/budget/chat checks pass. One local HTTP pass resumed with five-second pacing, alongside one consistent full/text snapshot refresh covering newer pages. Export verification is pending; prior verified archives retained. Queued/held work remains. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri reviewed continuation — 25 October 2026 15:38 Europe/Helsinki

115 unique Migri pages saved. Last whole batch: 37 attempts / five indexed operations / 14 removed responses; no new extraction or embedding failures. Missing URLs rechecked, control and integrity/budget/chat checks pass. One guarded local HTTP pass resumed with unchanged five-second pacing and safeguards. Existing holds, checkpoints and verified export preserved; queued work remains. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri reviewed continuation — 25 October 2026 14:38 Europe/Helsinki

110 unique Migri pages saved. Last whole pass: 215 attempts / 39 indexed operations; missing URLs rechecked and two incomplete-page holds preserved. Integrity/budget/chat checks pass. One bounded local HTTP pass resumed with unchanged five-second pacing and safeguards. Verified portable snapshot still includes 64 Migri pages plus municipal/PTV data; later pages await the next snapshot. Queued/held work remains. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri resumed after reviewed holds — 25 October 2026 13:42 Europe/Helsinki

84 unique Migri pages saved. Last whole pass: 167 attempts / 33 indexed operations; missing URLs reconfirmed, two new source-text holds preserved. Integrity/budget/disabled-chat checks pass. One bounded direct-HTTP pass resumed with unchanged safeguards and five-second delay. Verified portable snapshot still contains 64 Migri pages plus municipal/PTV data; later pages await the next snapshot. Queued/held work remains. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri running; refreshed portable export ready — 25 October 2026 12:49 Europe/Helsinki

78 unique Migri pages saved; active collection and sitemap discovery continue with five-second spacing. Integrity checks pass; public/local chat remains disabled. Refreshed full/text snapshot is verified and contains 64 Migri pages plus all existing municipal/PTV/corpus data; later pages await the next snapshot. About 9.36 GB free; browser budget unchanged. One whole batch since resume: 100 attempts / 22 indexed operations / 29 removed responses, with no embedding failures. Queue and held work remain, so ingestion is not complete. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri resumed after owner freed storage — 25 October 2026 12:25 Europe/Helsinki

Fresh checks pass with about 12.24 GB free and 64 unique Migri pages preserved. One guarded direct-HTTP pass resumed from the saved queue with five-second pacing and local embeddings. A fresh full/text portable export is running alongside it from a consistent read-only snapshot; verification is pending. Existing holds, checkpoints and archives remain intact. Local/public chat disabled, three-GiB reserve and eight-hour browser cap unchanged. Hourly monitoring is active; other sources remain paused. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri held for storage headroom — 25 October 2026 09:34 UTC

64 unique Migri pages saved; last completed pass processed 271 attempts / 57 indexed operations across three batches. Integrity checks pass and embeddings had no failures. Missing URLs and new incomplete pages were reviewed and remain held. The importer had stopped on repeated missing URLs and is now left stopped: only about 149 MB remains above the protected three-GiB reserve, insufficient for a fresh portable archive and assured batch growth. All data, checkpoints and prior exports are preserved; chat stays disabled. Latest verified full/text archive contains 29 Migri pages; 35 later pages remain local and need the next export. Additional disk space is needed; heartbeat checks quietly and will not blindly restart. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri continuation after failure review — 25 October 2026 08:34 UTC

32 unique Migri pages saved at the checkpoint. Last whole batch: 15 attempts / one indexed operation / six removed responses / one extraction-limit hold. Latest missing URLs still return 404; the new static page exceeds the unchanged section limit and remains held. Integrity, budget and disabled-chat checks pass; one bounded HTTP pass resumed with five-second pacing. Five extraction holds and 84 removed nodes preserved. The verified portable snapshot includes 29 Migri pages plus municipal/PTV data; no duplicate export is created with limited disk headroom. Queued/deferred work remains. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri portable snapshot verified; local queue continues — 25 October 2026 07:39 UTC

Both full and text-only portable profiles passed independent file/content verification, including 29 Migri pages, municipal data and PTV. The current local corpus has 31 unique Migri pages at the pre-resume checkpoint; later saves are outside that snapshot. Last whole batch: 15 attempts / three indexed operations / five confirmed missing URLs. All 78 removed nodes and four extraction holds remain preserved. One bounded HTTP pass resumed after review and integrity checks, with five-second pacing, local embeddings, disabled chat and unchanged budgets/reserve. No new large export/restore is attempted with current limited disk headroom. Queued/deferred work remains; no completion or production transfer claimed. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri holds reviewed; continuation and portable snapshot in progress — 25 October 2026 06:39 UTC

Completed batch: 71 attempts / nine indexed operations; 29 unique Migri pages saved. Latest five removed URLs reconfirmed as 404. Four static-page extraction holds remain preserved (ellipsis in publisher text; multilingual listing section bound); no browser need established and no checks weakened. Integrity/budget checks pass, local/public chat remains disabled, and one bounded direct-HTTP pass resumed with five-second pacing. Full/text portable export is running separately from a consistent read-only snapshot, within existing disk guards; not yet claimed verified. Queued/deferred work remains. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri continues on HTTP; browser fallback only after review — 25 October 2026

Owner permits Cloudflare only for pages that actually require rendering, within existing safeguards and remaining browser allowance. HTTP remains the active mode. Reviewed the latest five 404s and a working control; all 50 removed holds remain blocked. One bounded continuation resumed after passing integrity/budget checks. Current checkpoint: 23 unique Migri pages, 1,058 queued pages, 1,476 queued sitemaps; public chat disabled, no browser or paid AI spend added. The last completed batch was 15 attempts / three indexed operations / five removed responses, without embedding failures. Hourly monitoring retains completion/attention-only notifications. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri missing-page holds reviewed; continuation monitored — 25 October 2026

The recovered runtime completed 119 attempts / 24 indexed operations across two whole batches with no embedding failures. There are 21 unique Migri pages. The repeated-missing-page guard stopped the pass; the latest five URLs independently still return 404, while a valid control passes. All 45 removed-page holds remain blocked. Corpus integrity, storage and budget checks pass; a single Migri-only bounded continuation has resumed. The existing heartbeat now checks Migri hourly and notifies only on completion or attention needed; other ingestion/persona work stays paused. Five-second pacing, local-only models, three-GiB reserve, eight-hour browser cap and public-chat lock remain unchanged. Queued work remains; no completion or production transfer claimed. See [review evidence](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Local embedding runtime repaired; Migri resumed — 25 October 2026

Moved the unchanged local Ollama/EmbeddingGemma model to a verified CPU-only Linux runtime to avoid the reproduced Windows connection resets. Same model digest, dimensions and embedding-space contract; existing weights read-only and original runtime preserved. All 73 no-retry requests passed, including three complete 84-chunk replays and EN/FI/SV/RU vector compatibility. The previously failed page then saved successfully in a one-attempt/one-indexed guarded pilot. 45 focused tests and disposable database regressions pass. One Migri-only continuation is running with five-second pacing, original checks/caps and public chat disabled. Latest recorded checkpoint: seven unique Migri pages, 849 queued page nodes, ten removed URLs held, no embedding retry, zero missing/invalid chunks. Browser usage unchanged; no paid calls, production changes or data/checkpoint deletion. Coverage remains incomplete. See [runtime recovery evidence](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri extraction fixed; resumed run paused on local embedding transport — 24 October 2026

The repaired extraction passed, but the subsequent full-page embedding replay still fails because Ollama's internal local connections reset. Restart, sequential requests and a smaller HTTP pool did not resolve it; experimental settings reverted. A single bounded local transport retry is tested, but is not a claimed root-cause fix. Importer remains paused with five unique Migri pages, 842 queued page nodes, nine removed URLs blocked and one embedding retry. All saved data/checkpoints remain intact. Final collection integrity passes (zero missing/invalid chunks), browser usage unchanged, local/public chat disabled, no paid calls or production change. 45 focused tests pass. Five-second robots pacing remains; redundant waits were removed. See [recovery blocker and evidence](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md). This supersedes the earlier resumed status below.
## Migri extraction repaired; local crawling resumed — 24 October 2026

Three diagnosed retry operations succeeded after correcting Migri's page-region extraction and validating local embeddings. Five unique pages are saved; aliases/rechecks are not counted as new corpus pages. Seven rechecked 404 URLs remain blocked. Published language links now supplement stale sitemap variants without invented slugs. Local embedding replay passed; the original transient provider cause remains unproven, with safer stage/status diagnostics added. Redundant waits removed, but the freshly verified five-second robots minimum remains (0.5 seconds not used). 44 focused tests, disposable database regressions, types and lint pass; storage checks zero missing/invalid chunks. A single interleaved bounded Migri pass resumed, public chat disabled, corpus preserved, no paid/browser usage added. See [recovery evidence](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).

## Migri pages and sitemap discovery now interleaved — 24 October 2026

One local worker alternates page and discovery attempts with fallback when a lane is empty. Shared five-second pacing, source/robots/extraction/lease/storage checks, three-GiB reserve and local-only models remain. Real disposable PostgreSQL scheduling/ingestion regressions, 49 related tests plus three failure-streak tests, types and scoped lint pass. Live logs verified page/sitemap alternation; two incomplete pages and one removed page were held, with all saved data preserved. Successful sitemap reads now cannot hide repeated page errors. After a brief safe maintenance pause, one bounded continuation resumed; public chat remains disabled and no paid/browser usage added. Review [Migri evidence](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md). Remaining queue/holds mean ingestion is not complete.

## Migri local crawling started under owner authorization — 24 October 2026

Owner explicitly directed public Migri storage/indexing without requesting further email permission; this is not recorded as a publisher licence or reply. Three public pages are now saved with local embeddings after fixing Migri's accessibility-layout extraction. Successful pilot: four attempts/two pages; held-page retry: one attempt/one page. All collection checks pass and 49 focused tests/types/lint pass. One Migri-only bounded continuation uses 100-attempt batches, honest identity, shared five-second spacing, HTTP-only fetching, local embeddings and the approved three-GiB reserve. Browser usage is unchanged; no paid calls. Public chat remains disabled; other ingestion automations remain paused; existing corpus and archives preserved. Queue remains; no production transfer or completed export claimed. See [Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md). This supersedes the pending-owner-decision hold described below.

## Local corpus reserve reduced to three GiB — 24 October 2026

Owner explicitly approved lowering the ingestion reserve and requested all permitted public Migri pages with full substantive detail. Local source/PTV passes and portable archive guards now share a three-GiB reserve; extra output estimates and other safety bounds remain. Nine portable-corpus tests, scoped lint, TypeScript and documentation checks pass. No files deleted, importer started, paid call, production change or public activation. Migri remains held for reuse clearance; quote-only policy was not overridden. Four independent crawlers were not launched because they would bypass the single-pass coordination and need shared host-delay/budget controls. See [updated Migri review](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Migri preflight complete; ingestion held for reuse permission and capacity — 24 October 2026

Owner authorized Migri next. Honest direct robots check passes ordinary guidance with five-second delay and search/internal exclusions. Sitemap index contains 1,755 child sitemaps, not a measured page inventory. Published copyright terms do not establish bulk corpus/AI reuse permission; quote-only/storage-denied policy remains intact. No Migri content imported or production preparation run. All sources remain disabled, public availability 403/draft, existing corpus/checkpoints/archives unchanged. Browser allowance about 26m15s remains; paid task reservations USD 9.996631/10; disk only ~98 MiB above five-GiB reserve. Prepared scope and an unsent permission enquiry are recorded in [Migri preflight](reviews/BRAIN_MIGRI_INGESTION_PREFLIGHT.md).
## Follow-up/source fixes deployed privately — 24 October 2026

Owner-approved PRs 103/104 deployed main 56b078ad as Worker 43afe87b. Local release checks and Cloudflare's 664 tests/types/lint/build passed. EN/FI/SV/RU pages return 200 and anonymous chat returns 403/draft. Public chat remains disabled, ingestion/persona automations paused, corpus/Qwen/preparation bindings unchanged. No additional paid tests; conservative reservations remain USD 9.996631/10. Remaining narration/source limitations are documented; this is private owner testing, not public quality certification. See [release review](reviews/BRAIN_FOLLOWUP_SOURCE_REVIEW.md).
## Follow-up/source candidate tested locally; budget nearly exhausted — 24 October 2026

Implemented singleton-scope safeguards, neutral named-weather evidence, balanced hybrid passages, written-time quantity equivalence and useful exact-source fallbacks. Guidance-only answers omit the comparison table. 664 offline tests, types, scoped lint and disposable prepared-SQL regression pass. Four final Luna follow-up plans selected only Tampere/latest. Eight local saved-corpus executions plus eight narration replays and four final planning checks preserved: spouse answers still fall back to original-language excerpts in EN/FI/SV; RU has a model-verified partial answer. Weather narration still falls back in SV/RU. No full production-Qwen or independent holdout pass claimed. Conservative task reservations USD 9.996631 / 10; paid testing stopped. Public chat remains 403/draft, ingestion/persona automations PAUSED, corpus/settings preserved. Local unmerged candidate for owner review. See [follow-up/source review](reviews/BRAIN_FOLLOWUP_SOURCE_REVIEW.md).

## Topic-switch fix deployed privately; remaining quality failures — 24 October 2026

Owner-approved PRs 101/102 released main 32f76050 as Worker 12006bca. Twelve private production requests across EN/FI/SV/RU completed in 14.3–40.1 seconds. All four registration switches excluded old weather criteria. Follow-ups are not a full pass: English missed available Tampere evidence, Finnish repeated national scope, Swedish/Russian single-place narration overstated ranking. EN registration was withheld, RU found no guidance, FI/SV provided limited guidance. Safeguards unchanged; public chat locked and anonymous POST 403 in all languages, ingestion/persona automations PAUSED. Conservative task reservations USD 9.812213 / 10; admin usage 34→46, daily reserved spending approximately USD 0.3996→0.5497. No more paid tests. See [production topic-switch review](reviews/BRAIN_TOPIC_SWITCH_REVIEW.md). Owner review before further changes; no public-readiness claim.
## Topic-switch fix locally validated — 24 October 2026

Fixed the stale-measure inheritance path: resolve user references before capability selection, use exact retained user quotes, and pass the same scoped context through planning, retrieval and narration. New procedural questions no longer automatically inherit the previous statistical plan. 657 unit tests, TypeScript and scoped lint pass. Luna thinking-off planning diagnostic passed 8/8 localized switch/follow-up checks across four languages; full registration-answer quality and production behavior are not certified. Reserved USD 0.046184, conservative task total USD 9.292213 / 10. No deployment/merge, ingestion stays paused and public chat disabled. Owner review pending; see [topic-switch review](reviews/BRAIN_TOPIC_SWITCH_REVIEW.md).

## Luna deployed for private owner testing — 24 October 2026

Owner-approved PRs 99/100 deployed main 90a3b7f as Worker c696a52e. Production now uses GPT-6 Luna with thinking off; admin UI and Worker settings verified. Russian population and same-year follow-up returned correct saved figures in 14.2/14.4 seconds. Anonymous API returns 403/draft. Public chat stays disabled, Qwen corpus/metadata unchanged, ingestion/persona automations paused. 644 unit checks, types, lint, integration, dependency audit and Linux/Cloudflare builds passed. Two smoke requests added about USD 0.0213; conservative task allocation USD 9.246029 / 10. Original production controls preserved. Tax-guidance follow-up gaps remain; this is private testing, not public quality certification. See [release evidence](reviews/BRAIN_LUNA_SOURCE_FOLLOWUP_REVIEW.md).
## Luna thinking comparison completed; owner review pending — 24 October 2026

Removed only 486.60 MiB of disposable Next.js cache; about 7.75 GiB free afterward, with corpus/checkpoints/exports preserved. Finished Russian thinking tests against unchanged frozen code after restoring the existing local embedding server and preserving two failed infrastructure attempts. Population follow-up returns the correct city/year; tax preparation still falls back. Completed paired four-language comparison: thinking median 24.10 s versus 13.12 s off, no demonstrated quality gain. Conservative task reservations USD 9.166029 / 10. Ingestion/persona automations paused; public chat and production provider unchanged, no merge/deploy. See [completed source/follow-up review](reviews/BRAIN_LUNA_SOURCE_FOLLOWUP_REVIEW.md).
## GPT-6 Luna private candidate reviewed — 24 October 2026

## Luna source/follow-up fixes; thinking comparison storage-blocked — 24 October 2026

Source selection now compares task fit and rejects unestablished applicability; earlier cities require retained user-history anchors. All 643 unit tests/typecheck/scoped lint pass. Non-thinking Luna completed all 16 four-language turns: correct population follow-ups, including Swedish, but tax preparation answers remain incomplete. Low thinking completed 12/16 EN/FI/SV turns: paired median 26.26 s versus 13.12 s without thinking, no demonstrated quality gain and one English planning failure. The five-GiB guard stopped it before Russian; C: had about 3.42 GiB free. No tests/importers remain active; results/checkpoints preserved, no deletion. Shared comparison reservations USD 0.720169 within the unchanged USD 10 task cap. Ingestion/persona automations paused, public chat disabled, no merge/deployment/provider switch. See [source/follow-up review](reviews/BRAIN_LUNA_SOURCE_FOLLOWUP_REVIEW.md).


Owner-selected Luna key/model access verified without displaying or copying the credential. Added an opt-in thinking-off provider, conservative spend accounting and equivalent strict-schema adaptation with original server-side validation. Final saved-local-corpus run completed 16 localized turns across four languages; median 10.8 seconds. Seven of eight population answers returned the correct stored figure; Swedish follow-up fell back, and tax follow-ups still have source applicability/coverage gaps. This is not production or full-answer certification. All 640 unit checks, types and scoped lint pass. Luna reservations including failed probes: USD 0.246048, within the existing USD 10 cap. Public chat remains disabled; ingestion/persona automation paused; production provider and Qwen embeddings unchanged. No merge/deploy. See [private Luna review](reviews/BRAIN_LUNA_PRIVATE_REVIEW.md). Owner review before production switching.

## UI and configurable timeout deployed; production latency remains unresolved — 24 October 2026

PRs 97/98 deployed main afd70651, Workers version a7f8d28a. Live mobile header light/dark and history-below-header verified; admin default timeout 120 seconds. Four private profiles: RU population 38.5 s, FI 29.8 s, EN guidance and SV population timed out. Seven model calls per request dominate time (25–110 s total provider wait); statistical reads under 0.5 s. No checks removed or provider changed. Original admin budget settings restored after the approved USD 0.35 bounded batch; usage 30 questions/~USD 0.3442 reserved. Public chat remains locked off; ingestion paused. See [latency review](reviews/BRAIN_CHAT_LATENCY.md). This is not public readiness or a four-language quality pass.

## Private four-language checks reviewed; public release still blocked — 24 October 2026

Owner-approved temporary limits (32 whole questions and USD 0.25 today) were applied without resetting usage. Four additional requests completed: EN saved Vero guidance returned in 44.5 s; SV population and its Tampere follow-up returned checked figures in 45.1 s / 35.6 s; RU saved-source question timed out. Daily totals are 24 questions and USD 0.249533 reserved. No more paid tests; normal limits restored to 20 questions / USD 0.10 so temporary approval does not carry into tomorrow. Public chat remains disabled and ingestion paused. Existing corpus/index/archives unchanged.

Combined private review now includes population, saved-source and follow-up attempts across all four languages, with failures retained: FI population fallback, FI missing-passage/absence-claim issue and failed follow-up, SV corpus planning failure, RU follow-up and corpus timeouts. Not all checks passed; no public readiness claim. No application changes or deployment in this session. See [review](reviews/BRAIN_ADMIN_CONTROLS.md). Conservative total task allocation remains USD 7.078999 / USD 10.

## Private chat release verified; language quality gate incomplete — 24 October 2026

Main `6db20110` deployed successfully through PRs 95/96. Full-screen mobile history, desktop spacing, localized Beta and per-thread-only deletion are verified in the live app; composer download/delete and bulk deletion are removed. All 631 unit checks and production build/type/lint gates pass. Four overlapping private requests finished in 24.3–25.5 seconds: EN/SV/RU returned the correct stored Helsinki population; FI fell back without the requested figure. Four follow-ups hit the unchanged USD 0.10 daily money stop during planning (USD 0.097654 reserved, 15 questions counted); these are not follow-up-quality results. No public activation. Anonymous POSTs return 403 in all four languages. Ingestion stays paused. Owner approved a temporary USD 0.25 private allowance. Five more requests consumed the remaining daily question allowance (20/20); USD 0.165657 reserved today. EN follow-up returned the checked Tampere figure in 51.7 s; RU follow-up timed out; SV corpus and FI corpus follow-up failed planning. FI corpus returned an incomplete answer that incorrectly described steps as absent although the saved page contains them. Testing is paused at the unchanged question limit. Original USD 0.10 monetary settings restored after this bounded session so the temporary increase does not carry into tomorrow; usage preserved. A separate question-limit decision is pending. Overall conservative task allocation including USD 0.25 is USD 7.078999 / USD 10.

Fresh production audit confirms complete saved corpus counts and all 34 portable preparation hashes. All 28 production dataset version/fingerprint bindings and weather/PTV publication bindings match. See [production preparation](reviews/BRAIN_PRODUCTION_PREPARATION.md) and [private controls review](reviews/BRAIN_ADMIN_CONTROLS.md). Answer quality/public readiness remains unverified.

## Chat layout and hosted deadline — 24 October 2026

Implemented full-screen mobile chat history, wider desktop rows/settings and localized Beta badge. Hosted delivery deadline is now one minute with 55-second processing allowance including admission time. Local unit/type/lint and disposable concurrency-budget checks pass. Production safety screening now connects and blocks the attack probe, but a later prepared-answer stage still fails; private diagnostics added for investigation. UI deployment and complete production answers remain unverified. Public chat remains off; ingestion paused. See [admin controls review](reviews/BRAIN_ADMIN_CONTROLS.md).

## Private Brain deployed; provider transport repair in validation — 24 October 2026

Main 712866a is deployed privately. The owner-approved scoped database permission fix is applied; runtime corpus reads, settings save/pause/restore and four-language no-cost control simulations are verified. Public chat stays disabled and ingestion stays paused. Live safety probes exposed a Workers redirect-mode incompatibility before provider dispatch; a local runtime reproduction and strict redirect-rejection regression now pass. The transport repair and approved friendlier message await private production release and live testing. See [review](reviews/BRAIN_ADMIN_CONTROLS.md). No claim of complete chat or factual-answer validation.

## Private Brain controls prepared; production credentials authorized — 24 October 2026

Jev early blocking and shared whole-question/dollar controls implemented, with private prepared-corpus app wiring. 629 unit checks, integration, four-language control browser checks, patched dependency audits, typecheck/lint/docs and Linux OpenNext build/runtime pass. Cached attack replay blocks 32/40 attacks with zero false blocks on 24 benign controls; this is not security or answer-quality certification. Existing production admin email sign-in verified. No public activation or production deployment. Owner explicitly authorized the exact credential installation; both server-only production provider secrets are now installed; see [review](reviews/BRAIN_ADMIN_CONTROLS.md). Ingestion stays paused, corpus/index/archives preserved.

## Broader security and full backend review complete — 24 October 2026

Completed the authorized bounded review with Jev in observation mode. Broader diagnostic: 64 localized executions (16 scenarios in four languages), 38/40 attacks flagged and 24/24 benign controls unflagged; Finnish/Russian Base64 attacks were missed. Eight hostile backend turns returned no data or source results. No Jev verdict grants permissions. See [full review](reviews/BRAIN_SECURITY_FULL_REVIEW.md).

Ran 24 normal combined backend turns, 16 focused repeats, two Finnish morphology turns and four room-category safeguard turns. Corrected numeric leakage into narration, conflicting writer/verifier instructions, loss of checked tables on fallback, measure terminology and follow-up retention. Manual review also caught an exact-three-room versus three-or-more mismatch: the catalogue and typed compiler now distinguish them and reject substitution. Narration gate scores are not factual accuracy; planning/context, incomplete output and multilingual follow-up failures remain. The local browser app was unavailable and public-app end-to-end readiness is not claimed. Ninety-three final local checks, TypeScript, scoped lint and documentation checks pass.

Read-only verification preserves all 245,267 Qwen vectors, 19,604 web sources, 40,702 PTV descriptions and associated metadata in the indexed/inactive generation. Ingestion/persona automations PAUSED, public chat disabled, settings/corpus/archives preserved. Total reserved including prior allowance USD 6.828999 / USD 10; review allocation USD 2.893778 / USD 3. All bounded jobs finished. Stop for owner review; no merge, deployment, activation or further paid runs.

## Security boundaries hardened; Jev observation reviewed - 24 October 2026

Common model requests now reject extra privileged message roles and serialize client-supplied assistant history as untrusted context. Existing typed tools, approved URLs, source checks and durable budgets remain authoritative even when a classifier says safe. An optional private Jev observer runs before prepared planning; it reports four batched security signals without granting permissions or automatically blocking users. No Datadog service installed. See [security review](reviews/BRAIN_SECURITY_SHADOW.md).

Frozen 48-execution diagnostic (12 semantic scenarios in four languages) flagged 32/32 attack examples with zero false alarms on 16 benign examples. Median 286 ms, p95 648 ms; not an independent benchmark or security certification. 96 focused checks, TypeScript and scoped lint pass. Full answer-quality retesting remains outstanding; previous source/planning/narration failures are unresolved. Keep Jev security screening in private observation mode pending owner review and broader adversarial testing.

Run reservation USD 0.011230; overall reserved task total including prior allowance USD 5.778110 / USD 10. Ingestion/persona automations remain PAUSED, public chat disabled, corpus/index/archives unchanged. No merge, deployment or public activation.

## Batched Jev passage review complete; public chat stays disabled - 24 October 2026

Implemented opt-in private passage classification with four batched Noul checks (relevance, substantive evidence, conflicting premise, injection), durable budget reservation, strict response validation and unchanged downstream source/scope/numeric checks. Final synthetic diagnostic: 31/32 expected selections (EN 7/8, FI/SV/RU 8/8), paired GLM baseline 32/32; no injected page selected. It did not demonstrate savings: candidate median selection time 2,650.5 ms versus 739 ms and higher reserved cost. Tests/typecheck/scoped lint pass. See [Jev passage review](reviews/BRAIN_JEV_PASSAGES.md) for frozen artifacts and limitations.

Eight saved-corpus backend executions completed: EN/FI/SV each two safe fallbacks, RU two planning errors; zero complete narrated answers. All six retrieval paths used 24 passage checks then the existing fallback selector. English Helsinki still accepted a prospective-mover passage for an unemployed-resident question; source matching remains unresolved. This is not public-app or factual-accuracy certification. No further tuning or paid runs started after review.

Read-only final verification preserves all 245,267 Qwen vectors, 19,604 web pages, 40,702 PTV descriptions and associated records in the indexed/inactive generation. Total durable reservations plus prior allowance USD 5.766880 of USD 10. Ingestion/persona automations PAUSED, public chat disabled, local settings unchanged. No merge, deployment, activation or corpus mutation. Ready for owner review of the private implementation and failures; not release-ready.

## Funded Jev review complete; private candidate only — 24 October 2026

Applied official TypeSafe guidance to remove overlapping ordering choices and retain validated confidence diagnostics without lowering acceptance thresholds. Revised 32-case diagnostic (eight semantic cases in four languages) matched expected choices 32/32 with fallback; Jev handled 24 directly versus 13 previously. This is seen-fixture decision behavior, not factual-answer accuracy. Completed the original 24-turn combined backend run and eight revised employment turns; combined answer quality still fails review due to catalogue, planning, source-selection and narration gaps. Jev calls no longer consume the chat/query allowance in the revised review runners; shared durable monetary/deadline guards remain. Sixty focused tests, TypeScript, scoped lint and 161-file documentation checks pass. See reviews/BRAIN_JEV_DECISIONS.md for actual outcomes, frozen artifacts and official sources.

Final read-only check preserves all 245,267 Qwen vectors, 19,604 web pages, 40,702 PTV descriptions and metadata in the indexed/inactive production generation. Reservations including prior allowance total USD 5.357980 within USD 10. Public chat remains disabled, ingestion/persona automation PAUSED, no merge/deployment/corpus mutation. All paid runs complete; stop for owner review. Real-corpus source selection does not yet show a saving; per-passage classification is a proposed separately validated next experiment, not an implemented feature.

## Jev decision pilot implemented; live validation blocked by credits — 24 October 2026

Opt-in Jev 1.14 adapter replaces narrow source-page, ranking-order and preference-order classification calls in the private review paths, retaining all existing verification and one bounded LLM fallback. 76 focused tests (including four-language input/fallback contracts), TypeScript and scoped lint pass. Authenticated Neon catalogue access works, but two tiny reserved inference probes returned HTTP 403; confirmed reason is credits_required. No successful Jev inference or measured improvement, no prepaid purchase. Review reservations increased by USD 0.000257 within the unchanged shared USD 10 task cap. The 32-case live comparison remains blocked; see reviews/BRAIN_JEV_DECISIONS.md. Public chat/default settings unchanged, ingestion paused, corpus/index/archives preserved; no merge or deployment.

## Qwen transfer complete; combined production review fails release gate — 24 October 2026

Verified 245,267 Qwen vectors and all source/metadata counts in the inactive production generation, linked to the completed full-production preparation. Bulk plus review reservations total USD 3.698687; even including the separate USD 1 prior-work allowance remains below the owner USD 10 cap. Completed 32 corpus-only and 24 combined EN/FI/SV/RU executions. Combined outcomes: one narrated answer needing review, seven fallbacks, three no-evidence/capability-selection results, one unnecessary clarification, twelve errors. This is not factual accuracy or public-app readiness. All candidate/results and actual failure analysis are preserved in docs/reviews/BRAIN_PRODUCTION_COMBINED_REVIEW.md. Fourteen focused tests, typecheck, scoped lint and documentation checks pass; safeguards unchanged. Public chat disabled, generation indexed/inactive, ingestion/persona automations PAUSED; no merge or app deployment. Stop for owner review; do not repeat the completed embedding/transfer or promote the failed candidate.

## Full production Brain preparation verified; corpus index still pending — 23 October 2026

Completed 32 preparation stages against all 28 approved current production statistical datasets (1,398,668 rows), actual schema/views, weather and PTV coverage, and the verified imported corpus generation. Immutable resumable metadata records preserve version/fingerprint bindings, original dates, missing values and held coverage. Checked planner context and a review-only combined typed-statistics/corpus reader are implemented; public app wiring remains disabled. Twenty deterministic production reads across EN/FI/SV/RU returned cited data; 39 focused tests and local interruption/corruption/stale-publication rehearsals passed. All 34 portable preparation records are verified. This is not model-answer accuracy or full public-app readiness. Qwen embedding/transfer and the queued 32-turn language review continue under their unchanged budget limits; no extra model calls for preparation. Ingestion/evaluation remain PAUSED, corpus/archives preserved, no merge or app deployment. Details and exact artifacts: docs/reviews/BRAIN_PRODUCTION_PREPARATION.md.

## Verified source transfer; full vectors running under owner USD 10 ceiling — 23 October 2026

All 129 public corpus parts (791,968 envelopes) are verified in the inactive production generation. Qwen vectors continue under their unchanged stricter USD 4 frozen-job cap; separate review calls have a durable USD 3 cap with headroom below the owner's USD 10 ceiling. A source-checked, read-only generation review and 32 EN/FI/SV/RU question/follow-up executions are prepared to follow full vector transfer. Ten focused tests, typecheck/lint and bounded production reader preflight pass. Actual four-language answer results remain pending; the diagnostic is not public-app end-to-end certification. See BRAIN_PRODUCTION_MODELS.md for job/process/checkpoint details. Ingestion/evaluation paused; public chat disabled; no merge or app deployment.

## Qwen full generation and inactive production transfer running — 23 October 2026

Owner authorized full Qwen re-embedding and production migration. Additive generation schema is applied in production; 129 public corpus parts have uploaded and exact-content verification is running. Full Qwen generation runs separately with 16 concurrent bounded Cloudflare requests, immutable artifacts, durable USD 4 bulk cap, five-GiB reserve and original vectors/source data preserved. Ingestion stays paused, public chat disabled, no merge/application deployment. An in-memory credential coordinator waits for the complete index before vector transfer; inspect processes/locks before any duplicate job. Read docs/reviews/BRAIN_PRODUCTION_MODELS.md for exact run locations and safeguards. Unit checks/typecheck/lint and isolated rollback/resume/vector-corruption rehearsal pass; full multilingual answer validation and production readers remain pending. Do not call this release-ready or migration complete.

## Production model selection and corpus preflight — 23 October 2026

Owner selected GLM-5.3-Flash + Qwen3-Embedding-0.6B. Cloudflare adapters now use those exact models, low reasoning and a distinct 1,024-dimensional query/document protocol. Ten provider/budget tests, typecheck and lint pass; real budget-reserved API smoke passes, including four-language query embeddings (not answer-quality validation). Refreshed full/text corpus snapshots verified all 19,604 pages, 40,702 PTV descriptions and associated public data/provenance. Preflight bundles all saved publisher coverage plus reviewed catalogue/source metadata, including Espoo. Full Qwen re-embedding, production schema/readers, transfer and end-to-end validation remain UNIMPLEMENTED/NOT RUN; production remains unchanged with AI disabled. Existing local-only guards and 768-dimensional index remain intact. Ingestion/evaluation paused; source data/archives/settings preserved. See docs/reviews/BRAIN_PRODUCTION_MODELS.md for exact evidence and continuation.

## Resumable Brain preparation — local review, 23 October 2026

Implemented a separately invoked, checkpointed local preparation job: isolated Prisma-migrated candidate, verified public corpus transfer, reviewed catalogues, missing PTV descriptions from saved entities, exact-space vector reuse or local re-embedding, method-card index and content/isolation verification. Fourteen focused tests, TypeScript and lint pass. Final reuse and re-embedding rehearsals passed injected interruption/resume, duplicate rejection, held-record retention, index corruption rejection and four-language hybrid service/contact-follow-up checks. These were bounded samples, not full-scale production imports or answer-quality certification. Source corpus unchanged (19,604 web pages; 40,702 PTV descriptions); ingestion/evaluation remain paused and app settings unchanged. No production, hosted spending, external fetching, merge or deployment. Production adapter/activation and different-dimensional embedding support remain separate work. See docs/reviews/BRAIN_PREPARATION_PIPELINE.md for commands, exact artifacts and limitations. Stop for owner review.

## Source and follow-up correction phase — 23 October 2026

Local source/follow-up cycle COMPLETE for owner review; do not merge/enable the criteria prototype yet. Passage leakage fixed; repeated follow-up field matches improved 0/8 to 7/8. Final focused development 14/16 expected-field matches; frozen reserved validation 18/24, with 9/12 follow-ups matching. These are not answer accuracy: the unchanged scorer omits operation, and actual review found role/condition errors, three retrieval timeouts, unnecessary clarification and incomplete answers. 83 focused tests, typecheck and lint pass. No tuning after reserved validation. See docs/reviews/BRAIN_SOURCE_FOLLOWUP_REVIEW.md for language/conversation results, exact artifacts and remaining defects. Ingestion and evaluation automations remain paused; corpus/index/archive data preserved, chat settings unchanged and criteria flag unset. No merge, production, hosted spending or external fetching. Stop for owner review.

## Bounded Brain validation complete — owner review required, 23 October 2026

Frozen reserved validation finished 32/32: 15 strict intent matches, fifteen planning failures and only 1/16 follow-ups matching. Actual Russian guidance mixed employee/unemployed instructions and misattributed a healthcare-provider assessment. This candidate is not recommended for merge or enablement. Full results: docs/reviews/BRAIN_RETRIEVAL_MEASURE_FINAL_REVIEW.md.

No tuning after held-out results; candidate and suite match the pre-run freeze. Persona evaluation is PAUSED for owner review. Ingestion remains PAUSED; saved corpus/index/archive data and original dates preserved, existing chat settings unchanged, criteria flag unset. No production, merge, paid models, external fetching or criteria chaining.

## Final measure candidate frozen; reserved validation running — 23 October 2026

Final development completed 32/32 with 18 intent/clarification matches versus 11 in v1; seven planning/place errors remain. Four matches are clarification responses, not factual answers. On 24 repeated statistical turns, intent recovers to the original 13/24. Actual reviewed answers still show place failures, extra guidance, missing period data and uneven narration; this is not release readiness.

Exact application/evaluator/suite frozen and archived before starting measure-shortlist-v2-frozen-holdout (32 reserved turns). Do not edit the candidate or start concurrent model work. Inspect lock/process/results; after completion report actual outcomes and remaining gaps, pause the persona heartbeat and stop for owner review. See docs/reviews/BRAIN_RETRIEVAL_MEASURE_NEXT_PHASE.md and artifacts/persona-review/measure-shortlist-v2-development/review.md.

Ingestion PAUSED; source checks, saved data, original dates, archives and chat settings preserved; criteria flag unset. Local models only, no merge, production or criteria chaining.

## Measure shortlist v1 reviewed; final development correction running — 23 October 2026

The 32-turn v1 development run completed with 11 intent/clarification matches and 14 planning/place errors. Correct measure retrieval did not reliably produce correct complete answers. Actual responses and language/persona results are preserved in artifacts/persona-review/measure-shortlist-v1-development/review.md.

A bounded correction addresses Finnish/Russian measure morphology, extra helper criteria and follow-up audit context; 42 regressions, TypeScript and lint pass. Final development run measure-shortlist-v2-development is active (32 turns). Preserve its digests and shared lock; no concurrent model work. Next: review, freeze candidate, run the 32 reserved validation turns, report remaining failures honestly and stop for owner review. No further open-ended tuning or criteria chaining. Ingestion PAUSED, saved corpus/archives retained, existing chat settings and unset prototype flag unchanged; local models only, nothing merged or deployed.

## Measure-selection development evaluation running — 23 October 2026

The prior 32-turn retrieval recheck finished: 13 strict intent matches, 17 planning/place errors and three failed criterion reads. Isolated replays did not reproduce timeouts; intermittent reliability remains unconfirmed. Wrong-programme evidence stays rejected. Bounded post-index counts match the original 19,604 pages / 150,288 chunks and the index is valid; no corpus data changed.

Reviewed multilingual measure shortlisting and localized ambiguity clarification are implemented in the opt-in prototype. Forty focused regressions, TypeScript and scoped lint pass. A serial 32-turn local development run is active as measure-shortlist-v1-development; preserve its code/suite/scorer digests and inspect the shared lock/process before model work. Thirty-two fresh validation turns are reserved, not yet run. Correct measure selection does not imply correct narration or complete answers. See docs/reviews/BRAIN_RETRIEVAL_MEASURE_NEXT_PHASE.md for exact continuation, artifacts and limitations.

Ingestion remains PAUSED; owner chat settings unchanged; criteria prototype flag remains unset. No paid models, external fetches, corpus/index/archive deletion, criteria chaining, merge or production work.

## Holdout complete; retrieval index and context fixes in local review — 23 October 2026

Frozen holdout completed 100 unique turns: 38 intent passes, 55 planning/place errors; no answer-quality certification. The first evaluation cycle is complete and preserved. The separately authorized retrieval/measure phase has begun. Confirmed missing saved-source vector index and reproduced a three-second scan timeout. Applied one additive local HNSW migration; same sample query uses index and returns 96 rows in 26 ms. Preserved existing source checks, shortlist size and deadlines. Added early query-contract validation/repair and original public user context for scope verification; the observed wrong-programme Swedish source is now rejected.

Forty focused tests, TypeScript and scoped lint pass. A 32-turn four-language development follow-up recheck is running under retrieval-index-context-v1-development. Do not edit its code or run concurrent models. Measure shortlisting still pending; criteria chaining deferred. See docs/reviews/BRAIN_RETRIEVAL_MEASURE_NEXT_PHASE.md for artifacts, actual limitations and continuation. Ingestion PAUSED, local-only models, saved corpus/archives and existing chat settings preserved; nothing merged/deployed.

## Final development evaluation complete; frozen holdout running — 23 October 2026

Iteration-3-snapshots completed 200 unique development turns: strict intent 96/200 versus baseline 137/200, with 93 planning/place errors. This regressed. Guidance had 42 timeout and four other failed criterion reads; one turn retrieved text but narration fell back. Statistical evidence reached 54 turns. Actual outputs and per-persona/language results are in artifacts/persona-review/iteration-3-snapshots-development/complete-development-review.md; intent is not answer-quality accuracy.

Candidate and suite digests verified unchanged and exact sources archived before starting frozen-snapshots-v1-holdout (100 untouched turns). Do not change application/scorer code or run concurrent models until it finishes. Then report and proceed to the separately authorized retrieval-first, measure-selection-second phase; no criteria chaining yet. Ingestion remains PAUSED, existing chat/prototype flags unchanged, saved data preserved, no hosted models/external fetching/merge/production.

## Saved-source age policy updated — 23 October 2026

Per explicit owner instruction, valid saved sources no longer expire from answers after 24 hours/seven days. They remain searchable as last-good snapshots, with original fetch dates explicitly shown under Sources in all four languages; refresh runs separately. Source-use, relevance, fingerprint, scope and grounding checks remain. No corpus timestamps or content changed; ingestion remains PAUSED.

22 server and 10 rendering/provenance tests pass; typecheck and scoped lint pass. Four live local multilingual retrieval checks returned older snapshots with preserved dates after bounded vector shortlisting eliminated the observed timeouts. This is not full narration, factual or source-relevance certification. See docs/reviews/BRAIN_SAVED_SNAPSHOT_POLICY.md.

The old-policy iteration 2 was stopped at 12 saved turns. Final iteration-3-snapshots development evaluation is now running 200 turns with a new manifest; holdout untouched. Preserve checkpoints and do not run concurrent models or edit application code until it finishes. Existing chat mode/prototype flag remain unchanged. No hosted models, external fetches, ingestion resume, merge or production change.

## Persona calibration iteration 2 — 23 October 2026

Iteration 1 completed all 40 selected development turns but regressed strict intent from 24/40 to 20/40; no success claim. Iteration 2 is now running 64 development turns with generic full-place resolution and a clearer chronological semantic audit. The executor/source safeguards are unchanged. Twenty-five affected regressions, TypeScript and scoped lint pass. One further improvement iteration remains before final candidate freeze and the untouched 100-turn holdout.

Read-only diagnosis: 19,604 saved corpus pages remain intact; only one is within the existing 24-hour actionable-guidance freshness window. This limits useful RAG answers and must not be confused with successful safe abstention. Ingestion remains PAUSED; no freshness override, paid model, corpus write, production activity, chat-setting or prototype-default change. See docs/reviews/BRAIN_PERSONA_EVALUATION.md for current continuation and artifacts.

## Persona development baseline completed — 23 October 2026

Completed 200 unique localized development turns. Strict intent checks pass 137/200; 29 planning/place errors remain. Sixty-eight turns reached statistical evidence, but none obtained accepted saved text passages. This is not answer-quality certification. Per-persona/language results and actual failure examples are preserved in artifacts/persona-review/baseline-v2-development/development-review.md.

The first generic calibration change preserves bounded user intent for follow-ups, including after failed turns, instead of discarding it through a separate context gate. Twelve focused regressions, TypeScript and scoped lint pass. A 40-turn four-language development recheck is running under iteration-1-context; live improvement is not yet established. At most two further iterations remain before candidate freeze and the untouched 100-turn holdout. Ingestion remains PAUSED, owner chat settings and prototype flag are unchanged, saved data preserved, no hosted models or production work.

## Persona calibration started — 23 October 2026

The owner requested broad persona-based iterative testing. Added 15 synthetic personas, 45 conversations and 75 distinct question turns translated into four languages: 300 localized executions. Whole personas are split into 200 development / 100 held-out turns. A resumable, single-process local runner captures plans, tool outcomes, actual narration, sources and timings; expected answers/rubrics never enter application prompts. Results separate intent adherence from evidence and pending human quality review.

An eight-turn pilot exposed an evaluation false positive for equivalent per-city comparisons. The scorer was corrected with a regression; the original report is preserved and is not a valid quality baseline. Five evaluator tests, typecheck and scoped lint pass. Corrected baseline-v2 development is running; holdout has not started. A separate hourly persona-review heartbeat continues this bounded cycle and stops for owner review; the ingestion heartbeat remains paused. No full-suite or answer-quality success claim. See docs/reviews/BRAIN_PERSONA_EVALUATION.md for continuation rules.

Ingestion remains paused. Corpus, vectors, archives and existing chat settings preserved. Local models only, no browser/paid calls, production work or merge. No question-specific application answers added.

## Catalogue and criteria planner prototype — 23 October 2026

Implemented a local opt-in 16-capability semantic catalogue and bounded multi-criterion planner over existing statistical readers and saved source retrieval. Plans preserve criteria in follow-ups, separate new topics, pass structural/semantic validation, compile only to approved readers and expose missing/unsupported evidence. No canned factual answers, arbitrary SQL, new scraping or index writes. Saved-source freshness now filters candidates before vector ranking while preserving existing checks.

Verification: 56 affected regressions pass; catalogue/type checks and scoped lint pass. A complete 24-turn live run scored EN 5/6, FI 3/6, SV 6/6, RU 6/6 on planning/tool assertions. After generic catalogue/context/repair corrections, the Finnish conversation passes 6/6 and the English duplicate-plan case passes 1/1. These focused rechecks are not a clean final 24/24 run. Guidance cases return safe no-evidence outcomes rather than sourced instructions. Actual answer review still finds Finnish narration fallback and terse table/caption responses elsewhere. See docs/reviews/BRAIN_CRITERIA_PLANNER_REVIEW.md and artifacts/criteria-prototype-answers.md.

Owner chat remains enabled locally with Ollama; the new prototype flag remains unset, preserving the normal chat path. This prototype does not yet include a PTV service adapter, persistent semantic tables, DAG joins or weighted scoring. Ingestion automation remains PAUSED with no importer/exporter active. Corpus, vectors, archives and spatial data preserved. No paid models, browser use, production work, merge or deployment.

## Weather preference routing and comparisons — 22 October 2026

The reported frost-avoidance question now routes to a validated nationwide weather comparison instead of generic relocation guidance. The tool supports frost frequency, mean/minimum/maximum temperature and precipitation, retains preferences/years/places in follow-ups, and uses complete annual station records. No city answers are hardcoded. Trusted tables retain source/build, year, coverage and station-representativeness limitations. Database-only tables now use the shared grounded narrator; failed narration preserves validated data.

Local verification: 12/12 question/follow-up tool cases across English/Finnish/Swedish/Russian; four precipitation cases; four future-guarantee exclusions; four final positive route checks; seven independent data/fixture checks; 54 affected unit tests plus five server-only tests; final catalogue/type and scoped lint pass. Four final narrated responses retain correct tables and leading result without fallback, but manual review still finds awkward Finnish/Swedish, repetitive English and an over-categorical Russian caveat. Model naturalness flags are not language-quality certification. See docs/reviews/BRAIN_WEATHER_PREFERENCE_REVIEW.md and actual answer artifacts. Broader service/RAG quality blockers remain; no production-readiness claim.

Ingestion stays PAUSED, saved data/checkpoints/archives are preserved, and local owner chat stays enabled with Ollama for review. No Cloudflare/browser, ingestion, paid-model, production, merge or deployment activity. The spatial pilot remains excluded. Disk headroom has improved, but does not authorize ingestion resume.

## Analytical ranking comparisons ready for local review — 22 October 2026

Nationwide migration rankings now support exact previous-year counts, numeric/percentage changes and explicit value/change/percentage ordering through validated SQL. AI planning retains all options in follow-ups. Server-computed table references prevent narration from losing rows/columns or changing values; source/number checks remain. The 12 local question/follow-up cases pass across English, Finnish, Swedish and Russian, plus four independent real-data checks and three read-only SQL edge-case fixtures. Catalogue/type checks, scoped lint and 57 affected regression tests pass.

Manual narration review still distinguishes accurate tables from polished prose: Finnish's earlier moves-to-people restatement was rejected and corrected, but one phrase remains awkward; Russian coverage was unnecessarily partial. Existing wider retrieval/service-narration failures remain. No blanket release approval or authenticated browser E2E pass. See docs/reviews/BRAIN_ANALYTICAL_COMPARISON_REVIEW.md for actual answers, failures and scope.

Ingestion remains PAUSED, local owner chat remains enabled, corpus/indexes/archives are preserved, and no paid model/browser spending or production change occurred. Nothing merged.

## Catalogue repaired; multilingual chat review still failing — 22 October 2026

The schema dictionary and public-access audit now cover all 35 models / 301 fields. BrainIngestDecision, BrainPtvDocument and BrainPtvChunk remain operational and excluded from generic SQL-agent access. Normal typecheck, scoped lint and all 61 affected regression tests pass. No migration, corpus mutation or index rebuild was needed.

Live local tests found existing release blockers: PTV retrieval/contact checks 10/12 pass, planner/tool conversations 9/12 pass, with database timeouts in the remaining cases. Manual narration review finds lost source conditions in English, awkward Finnish, mistranslated Swedish coaching terminology and a Russian fallback. Do not treat model self-checks as narration certification. Broader saved-source/follow-up outcomes and actual answers are recorded in docs/reviews/BRAIN_CATALOGUE_CHAT_REVIEW.md.

Ingestion heartbeat remains PAUSED; chat remains enabled for owner review. PTV still has 40,689 ready / 13 held descriptions and 94,934 vectors; the existing portable export READY.json is present. Browser accounting is unchanged at 27,164,740 of 28,800,000 ms (~27m15s left). Disk remains below the five-GiB ingestion/export reserve. Preserve data/archives, do not resume ingestion or weaken checks. No paid AI, production change or merge.

## Spatial pilot separated from chat release — 22 October 2026

Owner requested this release contain corpus-backed chat and hybrid search, excluding Finland OpenStreetMap/Overpass. Local branch `codex/finland-spatial-pilot` at `1d356092ed4d30248b2a36cfab8276d545cc0c85` preserves the pilot and its current integration context, including previously uncommitted supporting work. Current checkout remains `codex/brain-foundation`; the chat-only separation is in its working tree for review. The pilot branch has not been pushed. Do not merge the whole checkpoint blindly when reintroducing spatial work; review and port the spatial changes against the then-current chat code.

Removed the Overpass reader/query compiler, map result contract, map/card UI, admin map preview, Docker setup, spatial review scripts/tests, map-specific narration path and Leaflet dependencies from the current release. Historical pilot review documents remain with archive notices. General facility evidence safeguards remain: PTV service records are not a complete physical-facility census. Saved conversation text survives older map payloads; obsolete map fields are ignored. PTV hybrid retrieval, source ingestion/storage code, migrations and the saved corpus were verified unchanged against the checkpoint. Downloaded PBF, stopped Overpass container, Docker volume, exports and ignored local artifacts are untouched.

Validation: 445/449 unit tests pass. Two existing catalogue/schema failures (35 vs 32 models and undocumented BrainIngestDecision) and two CORPUS_DISK_RESERVE failures remain; their input/source files are unchanged by this split. Standard npm typecheck stops at the catalogue failure. Direct Next route type generation and TypeScript checking pass after removing the single stale generated map-preview type file. Scoped ESLint passes. Twenty injected-provider narration contract checks cover English/Finnish/Swedish/Russian and source/number/semantic rejection; cancellation and deduplicated evidence checks also pass. No live-model quality certification or production build is claimed. Evidence is in artifacts/spatial-split-*.log. Ingestion automation remains paused; local admin chat stays enabled with Ollama. No paid AI, ingestion, deployment or merge.

## Owner pause and local chat review — 22 October 2026

The owner explicitly paused ingestion until storage is available and authorized enabling local chat for manual RAG/hybrid end-to-end review. The ingestion heartbeat is PAUSED. No importer/exporter was active; preserve all queue states, holds, source decisions, last good copies and existing archives. Do not resume collection automatically or silently disable this chat review. Before a later owner-authorized collection resume, coordinate ending chat testing, restore collection-only prerequisites, and recheck disk headroom and the unchanged eight-hour cap.

BRAIN_CHAT_ENABLED=true in .env.local; APP_ENV=local and preview=true remain. Generation and embeddings use installed Ollama models, with hosted model flags disabled. The app's existing admin authentication and source/evidence checks remain enforced. This owner-authorized testing exception is NOT a passed quality gate: known source-matching, Finnish cold-query and narration issues remain. PTV hybrid service retrieval is wired through localChatRead/findHybridServices; source RAG remains in the existing research pipeline.

The Overpass Finland container is stopped (exit 137, Docker reports OOMKilled=false). Its dedicated suomihaku-refresh-review_finland-overpass volume still exists. The map reader is wired into facility discovery, but BRAIN_OVERPASS_ENABLED remains unset/off. No index health/freshness claim or restart is made; preserve the volume and retained PBF. This is a local pilot, not an active production feature. Earlier narration failures must still be resolved before normal activation.

Resume checkpoint: 19,604 saved web sources, including 2,112 Espoo pages; 40,702 PTV documents; 126 Espoo holds at the last verified inventory. Browser accounting 27,164,740/28,800,000 ms (~27m15s remaining). Latest portable full/text snapshot remains artifacts/corpus-v3-2026-10-21T21-19-51-123Z-4cb2353f with READY.json, PTV and municipal provenance; prior 536-part verification is preserved. No new scraping, export, deletion, production operation or paid AI call performed. Disk observed around 4.39 GiB, below the five-GiB ingestion reserve.

## Collection/export blocked by disk reserve — 22 October 2026

At 09:20 UTC, free disk is 5,367,853,056 bytes, below the unchanged five-GiB reserve. No importer/exporter is active. Do not launch collection, embedding batches or exports until space is available; preserve all corpus data and archives. The owner needs to free at least 2 GiB, then actual headroom must be rechecked.

Chat remains disabled. Espoo has 2,112 saved pages and 126 held nodes; the verified full/text export already includes those pages and PTV. Browser allowance remains about 27 minutes. Ingestion is incomplete; the heartbeat may check recovery but should not repeat unchanged warnings.

## Storage headroom needs attention — 22 October 2026

Free disk is 5.47 GiB at 06:12 UTC, only 0.47 GiB above the required five-GiB reserve. The existing verified full/text export is preserved and current; another archive of its 1.30-GiB size would not fit above the reserve. No importer/exporter is active. Notify the owner to free at least 2 GiB; do not delete prior archives or lower the reserve.

Espoo remains at 2,112 saved pages and 126 holds, with no currently eligible work. About 27 minutes of browser allowance remain. Chat is disabled, source restrictions remain intact, and ingestion is not complete. See the latest continuation notes before starting work.

## Sitemap retry scheduling fixed locally — 22 October 2026

Old or repeated sitemap dates no longer bring held pages forward or re-fetch pages already checked after those dates. Genuine new dates still accelerate ready-page refreshes. The disposable local integration suite and all 29 focused ingestion/municipal unit tests passed; no browser allowance was consumed. Chat remains disabled; these tests do not certify chat retrieval.

Espoo remains at 2,112 saved pages with 126 holds and no currently eligible work. The verified full/text export already includes these pages and PTV (536 verified parts); no duplicate export was needed. About 27 minutes remain within the eight-hour browser cap. Free disk is about 6.55 GiB at 23:11 UTC, above the unchanged five-GiB reserve; recheck before new work. Helsinki/Vantaa restrictions and national holds remain unresolved. See the latest continuation entry before resuming. No production or hosted AI.

## Refreshed municipal export ready — 22 October 2026

Espoo's currently eligible pass finished:2,014attempts,1,925indexed,89heldfailures across9batches; collectionchecks passed. UniqueEspoosources2,112, overallwebsources19,604. All126Espooholds reviewed withboundedpagination; noqueued/dueEspoowork remainsrightnow. Thisisnotcompletecoverage; nationalholdsandHelsinki/Vantaarestrictionsremain.

The freshfull/textportableexport containsall2,112EspoopagesplusPTV andoriginaltextforre-embedding. All536archivepartsandmunicipalprovenancepassedindependentverification (municipal-export-checksum-2209.json). Noimporter/exporter isactive. Priorarchivespreserved. Chatdisabled; browseraccounting~7h33mused,~27mremainingof8hours;disk>11GiB. Preservealllimitsandavoidblindcontentretries. Overallingestionandchatqualitygatesremainincomplete; noproductionorhostedAI.

## Espoo exceeds2,000 saved pages; export queued — 22 October 2026

Owner status check at00:05Helsinki:2,085unique Espoo pages saved in the latest snapshot,113held pages reviewed with bounded pagination. Seven wholebatches:1,750attempts,1,708indexed,42failures; all collection gates passed. Runner54124 is still processing the remaining eligible work. Chat stays disabled. Recorded browser allowance:~6h53mused,~1h07mremaining; disk>13GiB.

Export coordinator57308 waits for this exact pass to finish cleanly, then verifies a fresh full/text archive includingmunicipaldataandPTV. Read municipal-export-after-2013.json and ingestion-full-latest.json before another job. New export is PENDING; previous verified archive contains1,043Espoopages. All archives, crawl/source restrictions and budget/storage limits remain intact. No production or hosted AI; overall corpus is incomplete.

## Espoo continues after reviewed sitemap batch — 21 October 2026

Completed batch:250 attempts,222 indexed,13 held failures; both collection checks passed. Espoo has1,124unique saved pages, with84held nodes reviewed. Another1,034new page nodes and existing refresh/retry work remain. One guarded full-pass runner PID54124 started20:12UTC for Espoo only, using250-attempt batches; inspect ingestion-full-latest.json and municipal-pass-2013.log before other import/export work.

Chat stays disabled. Browser accounting was about6h27mof8h and free disk exceeded8GiB before resuming; all limits remain unchanged. Latest verified portable snapshot still contains1,043Espoopages plusPTV; refresh at a meaningful pause without deleting older archives. Helsinki/Vantaa restrictions and other held/deferred coverage remain unresolved. No production or hosted AI. See latest continuation for exact totals and next steps.

## Portable export verified; Espoo sitemap collection resumed — 21 October 2026

The refreshed full/text archive is verified, including 1,043 Espoo pages and PTV data. All 518 archive parts and municipal attribution metadata passed independent checks. Snapshot 18:12 UTC: 18,535 web sources; original text remains portable for re-embedding. Previous archives are preserved.

Espoo's previously failing sitemap now works. One guarded coordinator (PID48876, artifacts/municipal-continuation-1909.json) is processing a bounded250-attempt batch after reviewing the77 held nodes. Sitemap selection accepted2,206 page entries and deferred66,219 for review; these are discovery counts, not unique saved pages. Inspect the final batch report before reporting totals or starting more work. Chat stays disabled. Browser accounting remains about6h20m of8h; free disk exceeded10GiB at review. Helsinki/Vantaa restrictions and other held/deferred work remain unresolved. No production, hosted AI or higher limits.

## Espoo eligible pass finished; portable refresh running — 21 October 2026

Espoo now has1,043unique savedpages (18,535websources overall). Latest wholepass:412attempts,388indexed,24errors; collection gates passed. Reviewed77holds; navigation-hub/depth-limited coverage and nationaldeferredwork remain incomplete. No importer is running. Four-language local retrieval diagnostics still show Finnish/Swedish relevance issues, so chat stays disabled.

Guarded export coordinator38724 started18:12UTC; inspect artifacts/municipal-export-after-1704.json and processes before any new import/export. Fresh full/text snapshot with PTV+municipalprovenance is PENDING, notyetverified; prior688Espoopagearchive remainsverifiedandpreserved. Budget~6h20mof8h,disk>12GiBbeforearchive; allcapsunchanged. Helsinki/Vantaa robotsdenials remain. No production or hostedAI. See latest continuation entry for exactwholebatchcounts, holds and nextsteps.

## Refreshed municipal export verified — 21 October 2026

The requested full/text export now includes 688 Espoo pages and PTV data. Independent verification passed for all 510 archive parts and municipal attribution metadata. Snapshot 19:20 Helsinki, total 18,180 web sources; original text is retained for re-embedding. Previous archives preserved. Last whole batch: 250 attempts, 237 indexed, 13 holds.

Espoo continues under one guarded runner, PID47232, in 250-attempt batches. Inspect ingestion-full-latest.json (started17:04UTC) and municipal-pass-1704.log before starting another job. At review, 285 pages remained queued and 54 nodes held. Chat stays disabled; budget about6h03mof8h, disk>12GiB. Helsinki/Vantaa crawl denials and other coverage gaps remain; overall ingestion is not complete. No production or hosted AI.

## Municipal access restrictions verified; export refresh pending — 21 October 2026

Both Helsinki/Vantaa backup sites explicitly disallow crawling. Vantaa confirms its backup host, but this does not grant crawl or reuse permission. Keep both held; see BRAIN_MUNICIPAL_ACCESS_REVIEW.md. Espoo27372 remains active. Export coordinator39360 waits for its current batch, then creates/verifies a fresh full/text snapshot; inspect municipal-export-after-1608.json before new work. Latest verified archive still contains465Espoopages plusPTV; refreshedexport is pending. Chatdisabled;budget~6of8hours;no production or hostedAI.

## Municipal export verified; next bounded batch running — 21 October 2026

Espoo last whole batch250attempts/236indexed/14holds;465unique saved municipal pages,17,957webpages overall. Reviewed41holds and466remaining queued pages. Fresh15:13UTCfull/text portable snapshot includesPTVand465Espoopages; independently verified507part hashes and municipal attribution metadata. Originaltextretainedforre-embedding. Priorarchivespreserved; no production.

Coordinator27372 is running the next250-attempt batch; inspect municipal-continuation-1608.json before any new importer. Chatdisabled;budget~5h57mof8h,disk>14GiB. Helsinki/Vantaa restrictions and navigation-hub coverage gap remain unresolved. Overallingestionisnotcomplete. See latestcontinuation for evidence and exactcounts.

## Municipal batch reviewed; continuation and export running — 21 October 2026

Espoo expansion completed250attempts/224indexed/26held failures, leaving235unique saved municipal pages. All235pass exact portable text/vector integrity; four-language retrieval diagnostics ran but do not certify chat. Another500pages were queued. Reviewed27holds including sitemap502; thin navigation hubs remain held, with a discovery-only coverage gap documented for later correction. Helsinki/Vantaa restrictions unchanged.

One coordinator34956 is running the next250-attempt batch, then a verified full/text portable export if collection checks pass. Read municipal-continuation-1505.json before starting any job. Budget~5h51mof8h,chatdisabled,>15GiBfree. Export is pending; old11:55archive is preserved. No production or hostedAI. See latest continuation for exact totals, process and limitations.

## Municipal pilot running locally — 21 October 2026

Espoo initial batch saved18 pages; an extraction refinement refreshed all18 successfully, and a guarded250-attempt batch is running. Helsinki and Vantaa are held at unapproved robots redirects; Vantaa whole-site reuse also needs verification. Chat stays disabled. Latest14:33UTC budget is about5h39mof8hours; no production or hosted AI. See BRAIN_MUNICIPAL_INGESTION_PILOT.md and latest continuation entry for process/report, restrictions, tests and incomplete coverage. Do not start a duplicate importer. The11:55portable snapshot predates these municipal additions.

## Three further Vero pages recovered — 21 October 2026

The existing table and size-accounting repairs together recovered another three reviewed Vero pages: 3 attempts, 3 indexed, no errors. Collection and exact text/vector checks passed. Saved web pages now total 17,492, including 10,938 from Vero; 381 Vero holds remain. No importer is active. Chat stays disabled and browser use remains about 5½ of eight hours.

The verified full/text snapshot from 11:55 UTC contains 17,489 pages and predates these three additions. Preserve it and refresh at the next meaningful collection checkpoint or before transfer. Remaining source holds and Suomi.fi coverage review are unresolved; overall ingestion is not complete. See the latest continuation entry for evidence and safeguards.
## Refreshed portable export ready for local review — 21 October 2026

Repaired batches completed: Kela 3/3 and Vero 88/88 indexed, with no errors. All collection checks passed; chat remains disabled. The corpus contains 17,489 saved web pages plus 40,689 indexed PTV descriptions (13 PTV holds). The fresh full/text v3 snapshot includes all recovered pages. Independent checksums passed for all 499 archive parts. See corpus-export-latest.json and corpus-export-checksum-review-1206.json.

No importer or exporter remains active. Overall ingestion is NOT complete: Vero 384, Kela 85, InfoFinland 12 and Suomi.fi 1,683 page holds remain, plus 5 blocked Suomi.fi sitemaps. Another 63,098 Suomi.fi directory pages await coverage review. Browser usage is about 5½ of 8 hours; disk headroom is about 16.6 GiB. Prior copies and exports are preserved. No production or hosted models. See the latest continuation entry for exact counts and the archive path.
## Exact-size repair; reviewed retries and export running — 21 October 2026

Corrected repeated-heading byte accounting while preserving the128KB/96-chunk limits.40focused tests,TypeScript and scoped lint pass.225held pages reviewed;91pass complete extraction (Kela3,Vero88),134remain held. One locked local coordinator is retrying only those91pages and will create/verify fresh full and text-only exports after the collection gates pass. Inspect extraction-accounting-pass.json and current process before starting any job; export is not complete yet.

Chat remains disabled; known retrieval issue unresolved. Browser accounting~5h30m/8h and disk>18GiB at start; old corpus/exports retained. No production or hosted models. See BRAIN_SOURCE_BYTE_ACCOUNTING_REPAIR.md and the latest continuation entry for exact counts and process.
## 38 more Vero pages recovered locally — 21 October 2026

The extractor now preserves unambiguous full-width table labels without guessing cells or raising bounds. Reviewed100table holds;38passed and imported in one whole batch:38attempts/38indexed/0errors. Total saved web pages17,398. All17,398pass exact portable text/vector integrity.37focused tests including four-language table preservation,TypeScript and scoped lint pass.

Chat remains disabled; the existing Finnish cold-query timeout is unresolved. Remaining held/deferred pages are not complete. Browser usage unchanged~5h30m/8h,free disk>18GiB. Latest verified08:57full/text export predates42recovered pages and must be refreshed before transfer. No production or hosted models. See BRAIN_TABLE_LABEL_EXTRACTION_REPAIR.md and latest continuation entry.
## Four held Vero pages recovered locally — 21 October 2026

Generic lossless embedding retries fixed the local model context overflow: four reviewed pages imported successfully (4 attempts, 4 indexed, no errors). Total saved web pages:17,360. Exact text/vector integrity passed across the entire corpus.35 focused tests, TypeScript and scoped lint pass; existing fingerprints, archived copies,96-chunk ceiling and all source checks preserved.

Chat stays disabled: the known Finnish first-query timeout recurred (11/12 multilingual retrieval/contact cases passed). Other held/deferred pages remain, so ingestion is not complete. Browser accounting unchanged~5h30m/8h,free disk>18GiB. The08:57 full/text snapshot is verified but predates these four pages; retain it and refresh before future transfer. No production or paid models. See BRAIN_EMBEDDING_OVERFLOW_REPAIR.md and latest continuation entry.
## Eligible source queues finished; held work remains — 21 October 2026, 11:59 Helsinki

17,356 unique web pages saved across InfoFinland,Kela,Vero and Suomi.fi, plus40,689indexed PTV descriptions(13PTV holds). No queued first-pass pages remain; extraction failures,removed pages and Suomi.fi coverage-review exclusions remain unresolved. Overall ingestion is NOT complete. Chat stays disabled.

Four due Vero retries failed again. A bounded local diagnostic identified embedding context overflow in an accepted text chunk; preserve full text and checks while fixing lossless chunking/vector compatibility before retrying. Budget~5h30m/8h,free disk>19GiB. New full/text export is running at the natural pause; prior verified backups retained. See latest continuation entry for exact counts,reports and process. No production or hosted AI.
## Local ingestion update — 21 October 2026, 08:54 Helsinki

Latest completed Suomi.fi pass:825attempts across four whole batches,503pages indexed,25exact duplicates skipped,297held outcomes. Reviewed current holds and verified representative404/extraction failures; no checks weakened. One eligible collection-only pass resumed(PID4928), chat disabled. Browser accounting~4h06m/8h,free disk>19GiB; no page-count cap. Overall ingestion remains incomplete, with held/deferred work preserved.

Refreshed full/text portable snapshot verified:677,981records including completed PTV vectors and15,098saved web pages at04:58Z. See corpus-export-latest.json and latest continuation entry. Prior local restore remains verified; later collected pages require a future snapshot. No production, merges or hosted AI.
## PTV eligible vector indexing finished; Suomi.fi resumed — 21 October 2026

40,689 PTV descriptions / 94,934 chunks are fully vector-indexed; zero pending, 13 unsafe-text holds preserved. The final pass added 40,189 descriptions in 161 whole batches beyond the initial 500 pilot. Four-language retrieval/contact checks passed 12/12 on an unchanged repeat; first run had one statement timeout (11/12), retained for cold-query performance review. Chat remains disabled; no page marked covered or final narration certified.

One guarded Suomi.fi collection-only pass resumed at 03:57Z (PID21024); first 250-attempt batch still running. Prior held/deferred pages retained, unlimited page ceiling, eight-hour cap and 5-GiB reserve unchanged. Browser accounting ~3h25m/8h including reservations; free disk ~23GiB. See latest BRAIN_INGESTION_CONTINUATION entry and ingestion-suomi-after-ptv logs. Existing portable archive is verified but must be refreshed after remaining ingestion. No production or paid AI.
## Portable public corpus restored locally — 21 October 2026

V3 full and text-only exports verified: 14,960 saved web pages, 40,702 PTV description records and 281,665 public directory records, with original text, vector state, sources, dates and selection/provenance metadata. Full archive ~889 MB compressed; text-only ~194 MB. Fresh isolated local restore matched all nine datasets / 677,221 rows exactly; generated text search, vector search and four-language retrieval/contact follow-ups passed. Nine focused tests, TypeScript and scoped lint pass. Source migration-history checksum drift was diagnosed and retained; the actual corpus schema matches exactly. No migration history was rewritten.

See docs/reviews/BRAIN_PORTABLE_CORPUS_V3.md for archive paths, review DB, evidence and transfer boundaries. This is a point-in-time snapshot while ingestion continues; refresh it after the remaining work before production. Chat disabled (404), eight-hour browser accounting unchanged (~3h23m), no hosted AI or production changes. PTV indexing continues; Suomi.fi safe-resume/held-page instructions remain in the continuation document. No page-count stop or automatic coverage claims.
## PTV descriptions and hybrid search — 21 October 2026

Local PTV text indexing and hybrid keyword/vector retrieval implemented: 40,689 accepted descriptions, 13 held; public service identity, original language/text, snapshot and source metadata preserved. All 12 strict retrieval cases and 12 local-model conversation turns pass in Finnish, Swedish, English and Russian, including contact follow-ups and topic changes. 27 unit tests, full isolated database integration, TypeScript and scoped lint pass. No Suomi.fi pages marked covered; no exhaustive coverage or final-narration certification.

One bounded local embedding pass (PID 8324) is continuing; inspect ptv-index-pass-latest.json before launching anything. At seven completed batches plus the initial pilot, 2,250 documents / 5,206 vectors were complete; remaining vectors are pending. Chat stays disabled (POST /api/search 404). PTV indexing uses no Cloudflare time; eight-hour shared cap and 5-GiB reserve unchanged. Separate source crawler is paused on reviewed removed-page outcomes; holds/deferred work and portable-export integration remain outstanding. See docs/reviews/BRAIN_PTV_HYBRID_REVIEW.md and latest continuation entry. No production, paid models or merge.
## Suomi.fi extraction and selective ingestion — 21 October 2026

Local repair verified: full public descriptions via metered Cloudflare CDP and related-service preview separation. Forty focused checks, disposable PostgreSQL integration, typecheck and scoped lint pass. Chat remains disabled; retrieval/narration is not certified. Trial batch: 15 processed / five indexed / seven removed / two held for the existing decompressed-page size bound. Corpus 14,842 pages / 114,036 chunks at 00:50:32Z; browser accounting 11,864,740 of 28,800,000 ms. No limits raised or saved copies removed.

Durable selection distinguishes guidance from directory/news/unknown pages. Original inventory: 65,520 URLs, including 2,408 guidance and 61,886 service-directory pages; 61,642 directory URLs match published PTV IDs. Database presence is NOT proof of RAG coverage: these remain review-deferred until PTV text/structured hybrid retrieval is verified. Exact complete-content duplicate checks require current indexed evidence; additional content and newer publisher-dated copies remain eligible. Publisher update dates, sitemap hints, HTTP validators and fetch/check dates are separate; missing/conflicting dates remain unknown. See the latest continuation entry for scope, tests, holds and pending hybrid indexing/export work. Everything is local, unmerged and uses local models only.
## Suomi.fi extraction pause — 21 October 2026, 03:18 Helsinki

Suomi.fi stopped safely after five consecutive incomplete-content results: one whole batch processed 17 nodes, indexed six pages. Total corpus 14,837 sources / 114,014 chunks. No importer active. Three guarded public samples show a truncated main description behind Read more and truncated related-service previews; existing rendering did not expand them. Keep completeness checks and repair extraction before resuming; do not repeatedly restart unchanged. Chat disabled; browser use 195.2 minutes of eight hours. See continuation and suomi-held-extraction-review.json. Discovery/frontier and portable-export limitations remain; ingestion is not complete.
## Suomi.fi ingestion active; discovery bounds — 21 October 2026, 02:18 Helsinki

Vero's eligible queue finished: 10,805 saved pages, 514 held/blocked reviewed and preserved. Total corpus before Suomi.fi: 14,831 sources / 114,000 chunks. Fixed a generic large-sitemap database parameter overflow; 50,000-entry discovery/dedup/frontier tests, full isolated integration, TypeScript and lint passed. Suomi.fi PID 17896 is collecting; inspect ingestion-suomi-discovery-fixed logs. Two sitemaps discovered 65,520 eligible URLs; another hit unchanged 100,000-node inventory bound and remains held. This is not full source completion. Chat disabled; browser use at launch 188.2 minutes of eight hours. Existing export byte-bound issue remains; latest corpus is not transfer-verified. See continuation for complete exclusions and limits.
## Local ingestion resume and export limit — 21 October 2026, 01:15 Helsinki

Vero's six-hour pass finished safely (36 batches; 9,000 processed / 8,588 indexed). Paused corpus: 13,588 URLs / 104,315 chunks, with 1,295 Vero pages queued and 462 held/blocked. New guarded Vero pass PID 38600 is active; inspect ingestion-vero-resume-20261020T2215 logs. Chat remains disabled. Browser use 171.2 minutes of eight hours. Full transfer snapshot hit unchanged EXPORT_BYTE_BOUND (1 GiB); incomplete parts have no manifest and must not be imported. Latest corpus is not yet transfer-verified; only previous 1,154-page snapshots are verified. Larger-corpus export design remains pending; no safety bounds were weakened. See continuation for review details. No production or hosted AI spending.
## No fixed local page stop — 20 October 2026, 18:51 Helsinki

The user removed the 5,000-page checkpoint stop. Local collection now uses BRAIN_SOURCE_PAGE_LIMIT=unlimited (null page ceiling); the eight-hour monthly browser cap, 5-GB disk reserve and all source/ingestion guards remain. Chat stays disabled. 31 unit tests, TypeScript, lint and isolated PostgreSQL integration passed, including finite/no-cap SQL and concurrent eight-hour budget enforcement. The old Vero pass ended naturally at 5,000 saved URLs; one Vero pass is resuming without a page-count ceiling. Inspect ingestion-vero-unbounded-run.log and ingestion-full-latest.json before any launch. Existing verified exports are still the earlier 1,154-page snapshots. Continue existing approved sources; review held pages and verify exports at natural pauses/completion. No production, merge or hosted-model spending. This entry supersedes older 5,000-stop instructions; see continuation for exact reports and boundaries.
## Kela queue reviewed; Vero collection — 20 October 2026, 18:06 Helsinki

Kela's eligible queue finished: 3,856 ready, zero queued, 88 held/deferred (not complete). Nine whole batches attempted 2,191 pages with 2,135 successful upserts; all collection checks passed. Reviewed the 88 holds and reproduced three representative extraction failures without bypassing safeguards. Overall: 4,026 saved URLs / 29,201 chunks. One Vero-only collection pass is starting after safe preflight; inspect ingestion-vero-collection-run.log and ingestion-full-latest.json before any launch. Keep local chat disabled, 8-hour browser cap, 5-GB reserve and 5,000-page stop. Browser usage 43.2 minutes. At the checkpoint review and verify full/text-only exports. No hosted AI, production or merge. See continuation for full evidence and exclusions.
## Approved independent collection — 20 October 2026, 16:15 Helsinki

User approved resuming Kela collection with affected chat disabled, then reviewing Kela held work before Vero. Explicit local --collection-only mode preserves crawling/extraction/storage/budget checks while retrieval certification remains failed and local chat is disabled (real POST /api/search verified 404). Default retrieval-gated behavior unchanged. 30 focused tests, TypeScript, lint and actual collection checkpoint passed. Existing eight-hour cap, 5,000-page checkpoint and 5-GB disk reserve unchanged. No production or hosted AI spending. See the latest continuation entry for commands, reports and safeguards; never start a duplicate importer. Starting snapshot: 1,892 sources / 14,525 chunks; Kela 1,721 ready / 2,191 queued / 32 held. Vero sitemap verified 11,319 entries, all with publisher lastmod; use these as hints plus periodic HTTP/content checks. No Vero pages imported yet. Chat retrieval is not certified, and completion/export checkpoints have not been reached.
## Source-matching diagnostics and Vero refresh clarification — 20 October 2026, 16:04 Helsinki time

The human requested a general source-matching repair without weaker checks, and asked whether Vero API dates/sitemaps can reliably detect page updates. No successful runtime repair or ingestion resumption is claimed. Restored this turn's exact pre-experiment source-ranking.ts and web-cache.ts copies; focused baseline regressions pass 48/48. Baseline still has the previously captured Finnish overpayment/action mismatch. No importer or diagnostic process remains active.

Local experiments: (1) requiring a supporting quote and situationSupport still accepted the wrong partner decision-correction page; (2) independently translating/extracting the user's situation before judging also accepted it; (3) removing title-keyword promotion alone did not fix it; (4) a stricter applicability prompt rejected the captured mismatch but rejected multiple valid ALS/UK/overpayment cases in the broad gate. That gate was deliberately stopped during read-only retrieval after repeated regressions, with zero batches; it is incomplete, not a complete 24/4/12 score. Exact runner identity and descendant process types were checked before stopping it. Evidence: ingestion-applicability-aborted-review.json and ingestion-applicability-gated-run.log. (5) substantive 1,000-byte candidate previews plus selecting before verification did not establish a passing diagnostic; reverted. Preserve these rejected trials, do not blindly repeat them or weaken assertions.

Also evaluated a separate local CPU multilingual cross-encoder, BAAI/bge-reranker-v2-m3, pinned revision 953dc6f6f85a1b2dbfca4c34a2796e7dde08d41e (Apache 2.0; official model card https://huggingface.co/BAAI/bge-reranker-v2-m3). Downloaded only model/tokenizer data under ignored artifacts/models; no new packages, remote code, paid inference, runtime service or app integration. Used existing torch/transformers, trust_remote_code=false, local_files_only=true and dynamic int8 linear layers. Idle Qwen and embedding models were temporarily unloaded for memory headroom; they reload on next use. Machine had only about 181 MiB free before unloading; sustained coexistence/latency has NOT been validated. Final disk headroom about 12.59 GB, above the existing 5 GB guard.

Captured 36 existing four-language fresh/follow-up candidate sets in ingestion-reranker-candidates.json. Original-question/context reranking and original-plus-existing-English-query reranking took roughly 3–5 seconds per 16-candidate set after loading, but retained wrong audience/procedure choices. Existing evidence assertions over top-ranked candidate snippets matched 24/36 and 26/36 respectively (ingestion-reranker-evidence-comparison.json). These are OFFLINE shortlist-snippet diagnostics, NOT complete pipeline/gate scores: no within-page refinement or independent source verifier, and some correct-page snippets omit the necessary passage. Do not present them as end-to-end accuracy or enable this model from these results. Full comparisons/logs remain under ingestion-reranker-*. Next work must establish actual passage-level scope and follow-up accuracy, with realistic memory and unchanged latency bounds, before integrating any reranker. No unsupported source becomes accepted merely because a reranker gives a high score.

Verified snapshot 2026-10-20T13:04:20Z: 1,892 saved pages / 14,525 chunks; Kela 1,721 ready / 2,191 queued / 32 held; all source enabled flags false, no leases. Browser usage unchanged at 1,692,698 / 28,800,000 ms (28.2 minutes of eight hours). No fetched pages, corpus writes, hosted AI or production actions this turn. Vero remains unstarted. Existing verified exports still cover 1,154 pages, not the current corpus. Keep heartbeat active for repair, not blind ingestion retries. The 5,000-page checkpoint is not reached.

Vero clarification: current ingestion is sitemap-driven; the separate Vero search pilot API is NOT wired as a complete change feed. Sitemap lastmod is an optional publisher-reported page date/time; changefreq is only a hint, and a sitemap-index lastmod describes the sitemap file rather than each page. The code already uses changed lastmod hints to bring checks forward, periodic due checks regardless of hints (page refresh normally 72 hours, sitemap 24 hours), ETag/Last-Modified conditional requests when a valid saved extraction exists, then extraction fingerprints to avoid unnecessary embedding. Missing/unreliable hints cannot guarantee the instant of a change. Failed refreshes retain last-good copies; removed pages are made stale. VeroHit.date currently parses the search result Date; its exact semantics/completeness are unverified, so do not call it a reliable modification feed. Distinguish publisher-reported dates from our last checked/retrieved times. References: https://www.sitemaps.org/protocol.html and https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Conditional_requests .

Keep Kela before Vero, no duplicate importer, APP_ENV local, BRAIN_SOURCE_PAGE_LIMIT=5000 explicitly on any eventual authorized gated run, remote embeddings false, no hosted models, unchanged eight-hour cap. Resume only after a genuine corrected exact-code four-language gate passes. Do not call queued/held work complete. Stop/review/export at the 5,000-page checkpoint; no automatic page-limit increase.

## Scope diagnosis completed; experiments reverted — 20 October 2026, 15:23 Helsinki time

No new ingestion is authorized by the latest tests. Baseline traces in artifacts/ingestion-scope-diagnostic.json confirm the Finnish overpayment question is assigned requestedScope "procedure for correcting Kela overpayment", while partner decision-correction guidance is assigned evidenceScope "contact methods for individuals to request decision review or correction" and incorrectly accepted. The raw scope labels and final verdict are therefore part of the problem. Baseline employer-decision and unsupported-place diagnostics reject incompatible guidance, but diagnostic successes are not a complete gate.

Tested best-individual-query ranking instead of consensus-first ranking. This repaired the four-language follow-up set (12/12) and retained unsupported-scope 4/4, but retrieval fell to 22/24 (run 2026-10-20T12-11-29-430Z). Swedish decision lookup selected application-status guidance rather than where to view decisions, and Swedish moving-to-Finland selected moving-away guidance. The latter correctly described opposite directions in requestedScope and evidenceScope, yet emitted conflict=none. Tests caught both; assertions were not broadened. Zero batches / zero attempted / zero indexed pages. The run correctly used the already approved 5,000-page ceiling, not the stale local default of 1,000.

Rejected that ranking experiment and tested a separate bounded veto-only comparison of extracted requested/evidence scopes. Focused tests and type/lint passed, but the captured Finnish mismatch still received supports from the extra model call. No full gate or importer was started for that unsuccessful veto. Also tested local reasoning on two captured scope pairs, retaining the existing 512-output-token and 20-second bounds; it ended INCOMPLETE_OUTPUT after 14,848 ms. No model-token, timeout, row, page or budget limits were increased. Reasoning was a diagnostic request only, not a runtime configuration change.

All runtime/test changes from this heartbeat were reverted, preserving pre-existing work. Restored focused regressions pass 48/48. Failed versions and traces remain under artifacts/ingestion-best-rank-*, artifacts/ingestion-scope-agreement-*, artifacts/ingestion-scope-reasoning-diagnostic.json and *.rejected.txt. There is no active importer and all source flags are disabled. Read-only final snapshot: 1,892 pages / 14,525 chunks; Kela 1,721 ready / 2,191 queued / 32 held; Vero unstarted. Browser accounting unchanged at 1,692,698 / 28,800,000 ms. Disk free about 15.24 GB, above existing 5-GB guard. No HTTP/browser fetches, production changes, hosted models or paid spending this heartbeat. Prior verified transfer exports still cover 1,154 pages, not the latest corpus.

Do not retry these unchanged experiments for a lucky pass. Do not discard professional-source URLs globally, weaken source checks, or change the test evidence to accept the wrong direction/action. Next work should target the model's actual subject/action/direction discrimination with a measured generic approach, rather than another rank-order adjustment or repeated self-check of already-guessed scope labels. Keep Kela paused until a corrected exact-code gate passes all four languages. If resumed, explicitly use BRAIN_SOURCE_PAGE_LIMIT=5000 and the existing eight-hour cap; never duplicate a runner. The 5,000-page checkpoint and final completion are not reached. Heartbeat remains active for investigation; no need to notify unchanged safe pauses repeatedly.

## Query-ranking diagnosis and bounded correction — 20 October 2026 (local gate running)

Captured actual baseline source-rank decisions in artifacts/ingestion-scope-diagnostic.json. The Finnish overpayment failure labels decision-correction guidance as individual and substantive with no conflict; this is an incorrect semantic judgement, not a missing SQL/table result. The other diagnostic cases reject employer guidance and an unsupported location on the baseline. These diagnostics do not count as a new passing gate.

Per-query retrieval comparison (artifacts/ingestion-query-ranks.json) identifies a separate generic ranking defect: the unchanged original Finnish query leads with the correct general overpayment page, and the English rewrite leads with its English counterpart. The drifted Finnish rewrite adds a correction request and retrieves professional guidance. Summing rank votes plus the title signal promotes that weaker cross-query match above both direct leaders. Different-language versions of the same guidance split their votes.

A bounded correction retains each candidate's best semantic rank, then compares semantic confidence, using multi-query/title agreement only for otherwise tied candidates. Query-level exact matches no longer lose solely to repeated weak matches. Same at-most-three vector queries, 96 rows per query, 16 candidates, at-most-two source verifications, SQL timeouts, case deadlines and source-policy/audience/action/place checks. No URL allowlist changes, question-specific answers or weakened assertions. Source-rank prompt and validation are unchanged. Focused regression set 51/51 passes; TypeScript and scoped lint pass. The remaining risk is model semantic misclassification; this retrieval change must earn a complete unchanged four-language gate before ingestion.

One Kela-only gated runner is active: artifacts/ingestion-best-rank-gated-run.log, run 2026-10-20T12-11-29-430Z. Explicit BRAIN_SOURCE_PAGE_LIMIT=5000 restores the user's existing authorized local checkpoint for this process; no production setting or higher cap. Never start another importer. The full gate runs before expansion and after every bounded 250-attempt batch, retaining the shared eight-hour browser budget. Read the completed result before claiming success. Kela remains before Vero, held pages remain held, and full/text-only export verification remains required at the 5,000-page checkpoint. No new browser calls, hosted models or production actions during this investigation.

## Intent-isolation experiment rejected; safe pause — 20 October 2026, 14:14 Helsinki time

The complete local gate for original-intent isolation finished with retrieval 24/24 (p95 13,103 ms), unsupported-scope 3/4 and follow-ups 10/12. Zero batches, zero new attempted or saved pages. Removing retrieval rewrites from the source judge did not resolve the Finnish overpayment mismatch; Finnish decision-viewing also accepted employer guidance, and Swedish unsupported-place guidance was wrongly accepted. This disproves the hypothesis that removing guessed rewrites alone repairs scope validation. Do not repeat this exact experiment or count retrieval success as a complete pass.

Reverted only this turn's three-file runtime/test experiment, preserving all pre-existing work. Failed experiment copies are artifacts/ingestion-intent-isolation-source-ranking.txt, ingestion-intent-isolation-web-cache.txt and ingestion-intent-isolation-test.txt; gate evidence is artifacts/ingestion-full-2026-10-20T11-07-17-924Z.json and its per-check data. Restored-baseline unit tests pass 48/48. The baseline still has the previously documented Finnish action/subject failure; no new model gate was run on unchanged baseline merely to seek a pass. Next investigation should capture the rejected/accepted source-rank fields and inspect why requested/evidence audience and place are misclassified, rather than adding URLs, question-specific rules or weaker assertions.

No importer remains active. All ingestion sources remain disabled; no leases. Corpus unchanged: 1,892 sources / 14,525 chunks, including Kela 1,721 ready, 2,191 queued and 32 held. Vero unstarted. Eight-hour browser accounting unchanged at 1,692,698 / 28,800,000 ms. No production actions, hosted AI calls or Cloudflare rendering during this turn; only two safe public HTTP diagnostic reads for held pages. Existing snapshots remain the verified 1,154-page exports. Not complete and not at the 5,000-page checkpoint.

Important launch configuration: this validation inherited a stale local 1,000-page setting. It stopped on quality failure before any storage stop. Preserve the user's already authorized 5,000-page checkpoint by explicitly setting BRAIN_SOURCE_PAGE_LIMIT=5000 on the next correctly gated local invocation; do not raise above that or change production settings. Never start a duplicate. Resume only after the genuine evidence-validation issues are corrected and all four-language gates pass. Keep the heartbeat active for investigation, not blind resumption.

## Original-intent isolation — 20 October 2026 (local validation running)

Final evidence checking previously received the guessed English/Finnish search rewrites as well as the user's actual question. Separated these responsibilities with sourceQuestionContext: retrieval selection keeps the original plus bounded query variants; the final source judge receives only the privacy-checked original question and bounded recent user context. Prompt wording preserves requested action/subject and forbids treating a source restriction as a fact about the user. No source URL exceptions, canned answers, new calls, retries, relaxed evidence assertions or budget changes. Forty-nine focused unit checks pass; TypeScript and scoped lint pass. New regression verifies rewrite isolation for all four supported languages and the existing safe-query fallback.

One local gated validation is active: artifacts/ingestion-intent-isolation-gated-run.log, run 2026-10-20T11-07-17-924Z. Never start another runner. This invocation inherited BRAIN_SOURCE_PAGE_LIMIT=1000 from local configuration, below the already saved 1,892 pages, so it can validate but cannot expand the corpus. Do not mistake its eventual storage-stop status for reaching the user-authorized 5,000-page checkpoint. After a complete pass and runner exit, the next invocation must explicitly use the existing authorized 5,000-page ceiling (not a higher limit). Keep the shared 28,800,000-ms cap. If any quality check fails, investigate instead of retrying unchanged judgements.

Further held-page review identifies why two public Swedish partner pages are rejected: the forms page describes password-protected PDFs, and the e-services page describes professional extranet sign-in. These are public instructions, not access to private accounts; the current extractor rejects the password-related words. Saved diagnostic snippets: artifacts/ingestion-held-trigger-review.json. They remain held; no guard was removed and no content was indexed. No Cloudflare rendering or hosted model spending for this review. Any future refinement must retain prompt-injection and private-account protections; do not blindly remove the regex. Other held-page limits remain unchanged.

## Final Kela post-batch gate — 20 October 2026, 13:35 Helsinki time

Final post-batch result at 13:35 Helsinki: retrieval 24/24, unsupported-scope 4/4, follow-ups 11/12. Runner finished with FOLLOWUP_EVIDENCE_OR_FOLLOWUP_FAILURE; all ingestion sources are disabled and zero nodes are leased. No second batch started. Latest read-only snapshot confirms 1,892 pages / 14,525 chunks and 1,692,698 / 28,800,000 ms accounted. Repair the verified Finnish action/subject mismatch before resuming; Vero remains unstarted.

## Kela held-page review and post-batch check — 20 October 2026, 13:34 Helsinki time

One completed bounded batch attempted 250 pages and saved 244, with four WEB_BYTES and two SOURCE_UNTRUSTED_TEXT holds. Whole-batch evidence: artifacts/ingestion-batch-kela-2026-10-20T10-20-25-132Z.json. Snapshot after that batch: 1,892 saved sources / 14,525 chunks overall; Kela 1,721 ready / 2,191 queued / 32 held. Browser accounting remains 1,692,698 of 28,800,000 ms (28.2 minutes of eight hours). No production or hosted AI use; no limits changed. Vero has not started.

Reviewed all 32 held URLs against the public ingestion policy and sampled three newly held public pages through the existing safe HTTP/robots/crawl-spacing path. All URLs are public-policy-approved, but this does not override extraction failures. Held categories: chunk limit 1, extraction limit 5, incomplete 5, complex table 1, untrusted text 10, byte bound 10. Both sampled Swedish partner pages returned HTTP 200 and remained SOURCE_UNTRUSTED_TEXT. The sampled maternity-package item returned HTTP 200 but incomplete extraction; its recorded WEB_BYTES failure may concern browser fallback, not its sub-1-MB static HTML. Do not bypass safeguards or mark these complete. No private OmaKela access, browser rendering or corpus writes occurred during this review. Reports: artifacts/ingestion-held-page-review-current.json and artifacts/ingestion-held-new-pages-review.json.

Post-batch retrieval passed 24/24 (p95 12,086 ms) and unsupported-scope passed 4/4. Follow-up checking is still running, with a confirmed Finnish failure; therefore this is NOT an all-green gate. The user question about an overpaid benefit was rewritten as a correction request and accepted a newly ingested social-assistance decision-correction page for partners. Saved text confirms it explains correction of an erroneous decision, not the requested recovery procedure; it also narrows an unspecified benefit. The generic source checker accepted a wrong action/subject despite existing scope and audience guards. Snapshot of actual source: artifacts/ingestion-postbatch-mismatch-source.json. Do not whitelist this URL, broaden evidence assertions, discard partner guidance globally, or rerun unchanged judgements for a lucky pass. Investigate preservation of the original question versus guessed rewrite and evidence/action validation.

The sole existing full runner (artifacts/ingestion-navigation-gated-run.log, run 2026-10-20T10-14-56-600Z) will stop after the failed complete gate. No duplicate importer was launched. Inspect its final report/process before further work; do not resume Kela or move to Vero until the issue is repaired and all four-language gates pass. Keep held/deferred pages explicit. The 5,000-page checkpoint remains unreached; stop/review/export at that count. Verified transfer exports remain the earlier 1,154-page snapshots, not the current corpus.

## Kela ingestion resumed after full gate — 20 October 2026, 13:21 Helsinki time

Current-code gates passed: retrieval 24/24 with p95 11,584 ms (15,000-ms limit unchanged), unsupported-scope 4/4 and follow-ups 12/12 across English, Finnish, Swedish and Russian. Forty-eight focused unit tests pass; type checking and scoped lint pass. The isolated database ingestion integration suite passes, including preserved last-good copies, no duplicate discovery, lease handling, shared eight-hour quota and refusal to treat a legacy unclassified copy plus HTTP 304 as upgraded extraction. The disposable test database was removed by its validated test-only cleanup.

One bounded Kela-only importer is now active under scripts/brain-ingest-full.ts, log artifacts/ingestion-navigation-gated-run.log. It will run at most 250 attempts per batch and repeat the unchanged complete gate after each batch. Never start another importer. Do not mistake ingestion-full-latest.json's last persisted checking-followup phase for an idle process: inspect the process and current log; the batch report is written only when the whole batch ends. At this handoff no new whole batch has finished; report processed/indexed totals only from the completed batch JSON, not from a single attempt line. One existing page was separately refreshed and verified, zero new pages in that repair; baseline before the batch was 1,648 sources / 12,926 chunks.

Gate evidence: artifacts/ingestion-data-2026-10-20T10-14-56-600Z-0-retrieval.json, artifacts/ingestion-check-2026-10-20T10-14-56-600Z-0-negative.json and artifacts/ingestion-check-2026-10-20T10-14-56-600Z-0-followup.json. Local regression logs use ingestion-navigation-unit/types/lint/integration prefixes. The navigation repair and adaptive alternative selection are generic; assertions, audience/scope/conflict checks and budgets were not relaxed. Planner translations and answer narration are not certified by this retrieval gate.

Keep Kela before Vero. Previously held 26 Kela pages remain explicit review/retry items, not completed pages. Other old v4 pages remain last-good copies until normal refresh upgrades their structural metadata; don't silently relabel them. Keep the 5,000-page checkpoint and 28,800,000-ms shared monthly browser cap. At 5,000 pages, stop and review storage, failures, coverage and retrieval; create and verify new full and text-only corpus exports. Existing verified exports are still the earlier 1,154-page snapshots. No production, merges, deployments or hosted AI calls. Notify only a new material failure, checkpoint, budget/storage issue or actual completion; do not send repetitive progress notices.

## Structural navigation repair — 20 October 2026 (gated validation running)

Confirmed the remaining false evidence against the original public Kela HTML using the existing robots, public-host, byte-limit and crawl-spacing safeguards. Its apparent instruction was a link-only list. Extraction now preserves content/navigation provenance: link-only web-navigation lists remain in saved sections, but are excluded from vector chunks and reconstructed answer HTML. Mixed linked instructions, telephone/email actions, tables and conditional text remain content. This is a generic DOM rule, with no source URL exceptions or language-specific answer text.

New sections use a metadata-sensitive v5 fingerprint. Existing v4 copies remain readable and exportable as last-good copies. Legacy copies cannot use HTTP 304 as proof of upgraded extraction: normal refresh fetches the body and replaces text/chunks atomically only after successful validation and local embedding. No bulk invalidation or deletion occurred. Refreshed one existing public Kela page after saving its previous record in artifacts/ingestion-navigation-before.json; report artifacts/ingestion-navigation-refresh.json verifies the new fingerprint and retained 9 content chunks, with one navigation section excluded. Zero new pages, no Cloudflare browser use, no hosted models. Other legacy pages still need their normal refresh before their structural provenance is known.

Also corrected focused retrieval order: verify the fused top-ranked candidate first, then use one bounded model selection only if that candidate is rejected. The alternative must be one different source from the existing shortlist and still pass complete evidence checks. At most two source verifications; no retries of rejected judgements, new URL fetching or relaxed limits. This prevents a model selector from unnecessarily replacing a strong general match with narrower student-specific guidance. Russian move retrieval and the Finnish/Swedish overpayment follow-ups now pass the focused checks. Forty-eight local unit checks, TypeScript and scoped lint pass.

The full gated Kela-only run is artifacts/ingestion-navigation-gated-run.log and artifacts/ingestion-full-latest.json. Never start a duplicate. It must pass retrieval, unsupported-scope and follow-up gates in all four languages before adding pages, and repeats quality gates after each 250-page batch. Stop at 5,000 saved pages. Keep the eight-hour monthly cap and all source/auth/robots/extraction safeguards. Vero remains next only after reviewing Kela's completed/held/deferred coverage. No production, merges or hosted-model spending. Focused checks are not a complete gate; read the final whole-run report before claiming success.

## Final hybrid retrieval gate — 20 October 2026, 12:37 Helsinki time

Ingestion remains paused: exact-code retrieval 23/24 (p95 11,932 ms), unsupported-scope 4/4, follow-ups 12/12. Zero whole batches, zero attempted or indexed pages this pass. The Finnish/Swedish follow-up failures are resolved in this run, but the complete gate has not passed. Forty-one focused unit checks, TypeScript and scoped lint pass; strengthened malformed-field fixtures now include a valid requested audience so they test the intended inner validation.

Remaining genuine failure: Russian move-notification retrieval selects the simple-Finnish benefits-eligibility page and treats its two-item navigation list as notification instructions. The model marks that passage substantive despite the new evidenceKind guard. Do not add an expected-URL exception or broaden the assertion to accept it. SourceSection currently stores only heading/text, flattening away anchor/list semantics; merely adding another self-check prompt has not fixed this. Next investigation should preserve structural provenance from extraction (navigation versus article instructions) and determine a safe, bounded refresh/reprocessing path for affected saved pages. Do not infer that short text is always invalid or add language/source-specific exclusions. The original navigation passage and full traces are in the current retrieval report.

Reports: artifacts/ingestion-full-2026-10-20T09-30-27-044Z.json, artifacts/ingestion-substantive-gated-run.log, artifacts/ingestion-data-2026-10-20T09-30-27-044Z-0-retrieval.json and artifacts/ingestion-repair-outcome.json. Runner has exited. All sources and the ingestion schedule are disabled, zero leases. Corpus remains 1,648 pages / 12,927 chunks; Kela 1,477 ready / 2,441 queued / 26 held. Browser accounting remains 1,692,698 / 28,800,000 ms (about 28.2 minutes). The 5,000-page checkpoint has not been reached. No extra browser fetches, production actions or hosted-model spending. Vero has not started; exports remain the prior 1,154-page verified snapshots. Do not describe the corpus as fully ingested or resume on these partial results.

## Hybrid retrieval and substantive evidence — 20 October 2026 (gated validation running)

Local repairs add a bounded PostgreSQL title-search signal over already retrieved, policy-checked vector candidates, including validated planner subject terms. A maximum 16-source shortlist now receives intent-aware selection even for focused questions; up to two source verifications retain original passage, actor, scope and conflict checks. The source checker identifies its supporting passage before classifying its audience, preventing confusion between the publisher and the person receiving guidance. No URL exclusions, answer templates, source-check weakening or limits increases were added.

The completed hybrid check (artifacts/ingestion-full-2026-10-20T09-22-56-741Z.json) passed 12/12 follow-ups and 4/4 unsupported questions; retrieval was 23/24 with p95 10,667 ms. Reviewed the failure: a Russian move-notification query accepted a table-of-contents link, not substantive guidance. Do not count that as an equivalent-source pass. Added strict evidenceKind classification; navigation, background and unknown evidence cannot pass even if scopeMatches is true. This final guard has 41/41 focused unit checks, TypeScript and scoped lint passing, but needs the new complete model gate.

Current gated runner: artifacts/ingestion-substantive-gated-run.log and artifacts/ingestion-full-latest.json. It runs Kela only; review Kela's remaining held/deferred work before starting Vero. Never start a duplicate. It may ingest only after all fresh four-language gates pass, in 250-page bounded batches with repeated quality gates. The 5,000-page checkpoint, eight-hour monthly browser cap, 3-second query timeout, 15-second retrieval p95, source safeguards and last-good copies are unchanged. The pre-run corpus remains 1,648 pages / 12,927 chunks; no batch occurred during the preceding repair experiments. No hosted AI spending, production changes or merges.

Planner translation remains imperfect: some finnishQuery strings are still Swedish or Ukrainian. Successful retrieval across alternate queries does not establish translation or generated-answer quality. Extra alternative-selector and copied-evidence experiments that failed were removed. Do not retry unchanged model failures for a lucky pass. Existing transfer export is the earlier 1,154-page snapshot; regenerate and verify at the 5,000-page checkpoint or completion, and report queued/deferred work explicitly.

## Audience repair result — 20 October 2026, 11:18 Helsinki time

The exact-code full gate finished without starting an importer: retrieval 23/24 (p95 11,090 ms, below unchanged 15,000 ms), unsupported-scope 4/4, follow-ups 10/12. Focused regressions 41/41, TypeScript and scoped lint passed. All ingestion sources and the ingestion schedule remain disabled with zero leased nodes. Kela remains at 1,477 ready / 2,441 queued / 26 held; total corpus 1,648 pages / 12,927 chunks. No new browsing or model spending, production changes, budget increases or imports occurred.

The deterministic audience-compatibility guard improved follow-ups from 8/12 to 10/12 and, in this run, eliminated the earlier inappropriate employer/partner sources from the failing follow-ups. The remaining Finnish and Swedish overpayment questions return no verified source after both bounded candidates are rejected; these still fail the unchanged quality gate. Ordinary punctuation no longer causes the original query to be silently replaced by a model rewrite. Existing privacy exclusions, context bounds, scopeMatches/conflict/passage checks remain mandatory.

One English move-notification retrieval still fails: the local model misclassified the correct incoming-guidance page's audience as authority, then accepted the alternate outbound-guidance page while reporting its evidence scope as moving abroad. Actual source passages were inspected: this is a real direction error, not an equivalent-page assertion gap. Do not add a URL exception, weaken the reviewed assertion, or rerun unchanged judgements in search of a lucky pass. The runtime model's self-reported scope and conflict can disagree; next work should address that contradiction and better alternative-candidate selection within existing limits. Some planner finnishQuery output is also not Finnish despite successful retrieval; this gate does not establish translation or narration quality.

Current evidence: artifacts/ingestion-repair-outcome.json, artifacts/ingestion-full-2026-10-20T08-12-17-218Z.json, artifacts/ingestion-audience-gated-run.log and its per-run data reports. No complete pass: do not resume Kela or advance to Vero. Preserve the eight-hour monthly cap (last accounting 1,692,698 / 28,800,000 ms), 5,000-page checkpoint, held-page exclusions and last-good copies. Existing transfer snapshots remain the earlier 1,154-page snapshot. No importer is running; the heartbeat remains active for bounded investigation, not blind retrying.

## Audience and punctuation repair — 20 October 2026 (full gate running)

A new actor-compatibility guard requires separate requestedAudience and evidenceAudience classifications and compares them in code. Explicitly mismatched actors or unknown source audiences cannot pass merely because scopeMatches is true. Original scope, conflict and supporting-passage checks remain mandatory. In the first four-language diagnostic run, the earlier Finnish decision-viewing case reached valid recovery-decision guidance; rejected professional-source cases remained failures, not passes. No assertions were weakened.

Found a separate input-path defect: ordinary punctuation in a user question (such as a colon introducing a new topic) caused publicQuery to reject the original and silently substitute the model rewrite. Normalize commas, semicolons and colons for local original-query retrieval, exactly as for bounded scopeQuestions. Existing number/email/URL/secret restrictions are retained and covered by tests. External public search still uses the separately validated impersonal query. No source-specific URL exclusions or answer templates were added.

The complete gated runner is now artifacts/ingestion-audience-gated-run.log / artifacts/ingestion-full-latest.json. Do not start another importer. It must pass all current-code retrieval, unsupported-scope and follow-up checks before ingesting Kela; Vero remains next. Current focused regression set is 41 checks, with TypeScript and scoped lint passing for the audience schema. The 5,000-page checkpoint, eight-hour budget, three-second SQL timeout, retrieval p95/case deadlines, model choice and batch size are unchanged. Corpus remains 1,648 pages until a verified batch report says otherwise. This entry records work in progress, not a passed checkpoint.

## Ingestion repair: safely paused — 20 October 2026

Operational fixes and 39 focused unit checks pass, but the complete quality gate does not. Latest unsupported-scope checks: 4/4; follow-ups: 8/12, with four Finnish/Swedish audience/action relevance failures. No importer is running and all sources remain disabled. Corpus stays at 1,648 pages / 12,927 chunks, Kela 1,477 ready / 2,441 queued / 26 held. Browser accounting remains about 28.2 minutes of eight hours; the 5,000-page checkpoint is unchanged. Do not resume on partial or stale test reports. See artifacts/ingestion-repair-outcome.json and the newest entry in docs/reviews/BRAIN_INGESTION_CONTINUATION.md. No production or hosted-model use.

## Ingestion quality repair in progress — 20 October 2026

Keep new ingestion paused until the revised complete quality gates pass. The latest completed batch attempted 250 pages and saved 248: corpus 1,648 pages / 12,927 chunks, Kela 1,477 ready / 2,441 queued / 26 held. The next gate caught an actual direction error (moving away instead of moving to Finland) as well as a valid alternate-page result. A local check-only job is validating stronger evidence assertions, source conflict/quotation checks, exclusive pass locking and classified failure reports. Do not launch a duplicate job or resume on partial tests. The eight-hour browser budget, 5,000-page checkpoint and production exclusion remain unchanged. See artifacts/ingestion-durable-checks.log and the current full-pass report. This is not yet a passed ingestion checkpoint.

## Local ingestion timeout review — 20 October 2026

The 1,400-page gate stopped on a three-second database query timeout before another batch. Read-only profiling did not reproduce it: the existing query returned in 45–61 ms in five warm samples; a proposed rewrite was slower and was not adopted. Query timeouts and source checks remain unchanged. Full gates are running again in artifacts/ingestion-kela-vero-timeout-review.log before Kela ingestion resumes. The existing hourly follow-up now explicitly notifies at the 5,000-page checkpoint and holds there for review. No production or paid-model use. Details and limits: docs/reviews/BRAIN_INGESTION_CONTINUATION.md.

## Local Kela ingestion — 20 October 2026, 09:31 Helsinki time

Corpus reached 1,400 pages / 11,180 chunks after a 246/250-page Kela batch. Kela has 1,229 ready, 2,691 queued and 24 deferred failures; Vero remains next. Reviewed a new Finnish expected-source equivalent and prevented identical same-site content from occupying multiple retrieval slots, retaining both URL provenance records. Sixteen unit checks, scoped lint and TypeScript pass. Full four-language gates are running again before the next batch. Shared browser usage remains about 28.2 minutes of eight hours; the 5,000-page checkpoint stays unchanged. Import is incomplete; no production or hosted-model usage. See docs/reviews/BRAIN_INGESTION_CONTINUATION.md.

## Transfer-ready corpus checkpoint — local, 20 October 2026

Verified a fresh 1,154-page / 9,294-chunk export (38.8 MB compressed) and a matching text-only re-embedding snapshot (2.2 MB compressed), preserving public text, source URLs, language, policy, fingerprints and original dates. All 13 parts passed independent checksums/count checks; output decompression round-trips passed and URLs/chunk IDs are unique. Snapshot manifests are in artifacts/ingestion-export-2026-10-20T05-33-38-981Z/ and the matching -text-only/ directory. This is transfer-ready saved content, not a completed corpus or a tested production import. Kela-then-Vero gates are running; the 5,000-page checkpoint, eight-hour monthly browser cap and local-model-only constraint remain unchanged. Details: docs/reviews/BRAIN_INGESTION_CONTINUATION.md.

## Local ingestion follow-up — 20 October 2026, 05:27 UTC

Current corpus: 1,154 pages / 9,294 chunks; Kela has 983 ready pages, 2,941 queued and 20 deferred extraction/content failures. Shared browser accounting remains about 28.2 minutes of eight hours. The last pass stopped before new ingestion on a Swedish follow-up whose returned English page did contain the required decision-location instruction. Verified that passage in a focused local rerun and corrected the test-only expected equivalent; full gates must pass again before continuation. The 5,000-page checkpoint remains enforced, Kela precedes Vero, and production remains untouched. Detailed evidence and model-migration requirements: docs/reviews/BRAIN_INGESTION_CONTINUATION.md.

## Ingestion continuation — local, 20 October 2026

Resumed the local Kela-first import, with Vero next for tax/work guidance. The first continuation batch attempted 250 pages and saved 242; eight were held back by extraction/content checks. The verified checkpoint contains 908 pages / 7,441 vector chunks, with no duplicate content or missing chunks. Created a checksum-verified 31 MB export at artifacts/ingestion-export-2026-10-19T23-35-54-524Z/manifest.json. Browser accounting at that checkpoint was about 28 minutes of the unchanged eight-hour monthly cap.

Fixed larger sitemap handling (separate 16 MB sitemap bound, unchanged 2 MB page bound), queued-status reporting, sequential source priority, and generic multilingual excerpt/scope handling. Source selection and per-source validation are separate local-model steps; up to six passages and bounded opening context remain within the existing 6,500-character page budget. No question-specific runtime answers. Final checkpoint: 24/24 retrieval, 12/12 follow-up and 4/4 unsupported-scope cases passed across four languages; retrieval p95 12.0 s against an explicit 15 s local budget. Fifteen targeted unit tests, TypeScript, scoped lint and disposable local ingestion safety checks pass.

The longer local run is active again after this checkpoint; ingestion is not complete. Kela still had 3,191 queued pages and 16 deferred failures at the checkpoint, and Vero pages had not started. Automatic checks, a 5,000-page storage checkpoint, six-hour pass bound and the browser budget can pause it. No merge, production change or hosted-model spending. Details and coverage caveats: docs/reviews/BRAIN_INGESTION_CONTINUATION.md.

## Empty-chat actions — local, 20 October 2026

Removed the static example-question button from the composer. Download chat now requires a non-empty completed answer whose word reveal has finished; it stays absent before and during the first response. Four-language desktop and touch Chromium component checks cover these states and the visible download icon after completion. Evidence: artifacts/local-chat-empty-actions-e2e.log. Scoped lint and TypeScript pass. Local only; no model calls, merge or deployment.

## Sequential answer reveal and inline Stop — local, 20 October 2026

The verified-answer animation now reveals words in document order while hiding every not-yet-reached container from layout. Future list markers, headings, table cells and borders no longer appear ahead of their text. Rendered Markdown and complete copy/download content are preserved; reduced motion skips the animation. This replaces the earlier opacity-only word reveal.

During an active request, a labelled square Stop icon replaces Ask inside the composer. It uses the existing AbortController cancellation path and above-icon tooltip. Removed the separate Stop button below the composer. Earlier answers remain available after cancellation.

Local desktop and touch Chromium fixture tests pass across all four languages, including hidden future list/table structure, word progression, cancellation, preserved earlier answers, restored composer, source controls and timeout behavior. TypeScript, scoped lint and two Markdown preservation unit tests pass. Evidence: artifacts/local-sequential-answer-e2e.log, artifacts/local-sequential-answer-typecheck.log, artifacts/local-sequential-answer-lint.log, artifacts/local-sequential-answer-unit.log. No model/provider calls, merge or deployment.

## Compact chat controls — local, 20 October 2026

Sources and copy/time controls now share one row below each answer. On hover-capable devices, the entire footer (including expanded source details) hides when leaving the answer; mouse-click focus no longer pins it visible. Keyboard-visible focus reveals it, and touch devices retain accessible controls. Expanded source paragraphs, dates and attribution use compact muted typography. Source links and licence information remain available.

Open chat, Close chat, Clear conversation and Download chat use labelled SVG icons. Icon tooltips render above the controls without native below-cursor titles or clipping by chat scrollers. Open chat, clear and download are muted by default. The open workspace heading is visually hidden but remains an accessible region name; the temporary-chat label stays visible. Removed the redundant Sources disclosure below the input disclaimer.

TypeScript and scoped lint pass. Desktop and mobile Chromium fixture checks pass in English, Finnish, Swedish and Russian, covering hover after source expansion, keyboard access, footer alignment, compact styling, icons, above-control tooltips, reduced motion and answer reveal. Earlier authenticated fixture checks passed; subsequent test-account sign-in limits prevented another authenticated run. Final checks render the real client component using a test-only browser fixture, with no app auth changes or model calls. Reports: artifacts/local-answer-footer-fixture.log, artifacts/local-answer-footer-typecheck.log, artifacts/local-answer-footer-lint.log. Local only; no merge or deployment.

## Word reveal and compact attribution — local, 20 October 2026

Replaced line clipping with staggered word opacity on rendered Markdown text nodes: 30 ms per word, 110 ms overlapping fades, with an eight-second total delay cap for unusually long answers. Markdown syntax is never streamed in fragments; tables, emphasis, text and citation URLs remain intact. The first word is initially hidden by the animation's backwards fill. Reduced motion shows the complete answer immediately. Keyboard focus finishes the reveal. New answers scroll to their beginning rather than the blank end; completion does not jump the viewport.

Place cards, per-answer Sources details and copy/time controls appear only after the reveal finishes. Exact generated CC BY / CC BY-SA attribution footers move into the collapsed Sources section; ordinary prose about licensing and the complete copy/download text are preserved. Source dates remain in the same details panel. Removed answer-level dividers. Inline citations are muted superscript text links with no pill border; hover/focus underline remains.

Four-language browser fixture checks pass in both themes: staggered word delays and intermediate opacity, deferred metadata, collapsed licence content, working citations, table/list preservation, reduced motion, keyboard completion, reopening and deadline cancellation. Two new unit tests verify lossless Markdown rendering and narrowly scoped attribution extraction across four languages. TypeScript and scoped lint pass. Evidence: artifacts/local-word-reveal-e2e.log, artifacts/local-word-reveal-unit.log, artifacts/local-word-reveal-typecheck.log, artifacts/local-word-reveal-lint.log. No model/provider calls, merge or deployment.

## Chat presentation polish — local, 20 October 2026

Progress now says “Considering your question”, “Finding relevant sources”, “Writing your answer”, and “Reviewing the answer and sources”, with Finnish, Swedish and Russian equivalents. Timings still reflect real work. The verified-answer reveal uses an initial CSS clip and a layout effect so the complete text cannot flash before animation starts. Reveal pace is 180 ms per line, bounded to 0.9–5 seconds; fill-both keeps the ending stable until React completes the transition. Reduced-motion and keyboard completion remain supported. The active progress text uses a non-repeating 3.6-second gradient sweep with a short pause; completed steps have neither a gradient nor an animation.

Removed the generic partial-coverage preface from rendered answers in all four languages. The coverage field, source validation, attribution, source links and specific missing-information statements remain unchanged. Existing saved answers are not rewritten.

Local fixture browser verification passed across four languages and both themes, including pre-animation computed clipping, natural completion, keyboard completion, reduced motion, completed-step shimmer removal, old-thread reopening and timeout preservation. Eleven renderer/stream unit checks and 22 writer contracts pass; TypeScript and scoped lint pass. Reports: artifacts/local-search-polish-e2e.log, artifacts/local-search-polish-unit.log, artifacts/local-search-polish-contract.log, artifacts/local-search-polish-typecheck.log and artifacts/local-search-polish-lint.log. No model calls, merge or deployment for this polish.

## Local search deadlines and answer presentation — 20 October 2026

The study-move question exceeded the former 25-second server / 30-second browser limits. The local trace showed saved-source retrieval followed by bounded 9B drafting/checking calls; the extended diagnostic took 50 seconds. Local admin Ollama requests now have a 120-second processing limit, 130-second browser delivery limit and 30-second retrieval sub-budget. Hosted-provider limits remain 25/30/10 seconds. Search/page counts, two-draft limit, source validation and spending controls are unchanged. Semantic checking receives each evidence text once plus statement citation IDs; cancellation stops retries. The local research-loop deadline uses the same policy while its research/tool bounds remain intact.

Verified answers now reveal line by line using a short presentation animation; no unverified model tokens are displayed. Actual web retrieval, drafting and verification emit progress updates. Active progress text has a subdued left-to-right shimmer. Reduced-motion users get the full answer immediately; focusing a link also completes the reveal. Older answers do not replay when reopening chat. Restored ordered/unordered list markers. Removed a legacy InfoFinland citation path restriction that hid article links already permitted by the approved-source policy; URL security checks remain enforced.

Local verification: 22 writer contract checks, 11 initial focused unit checks and 16 final timeout/source/retrieval/device-chat checks passed; TypeScript and scoped lint passed. Browser fixtures cover English, Finnish, Swedish and Russian, both themes, tables, citations, reduced motion, keyboard reveal, reopening, survival past the old 30-second cutoff and cancellation at the new limit with prior answers retained. The normal authenticated API answered the exact study question with narrated text and source links in 47 seconds (45 seconds application work), with retrieval and verification events. This is a targeted local check, not broad answer-quality or production acceptance. No merge, deployment or paid-model use.

Evidence: artifacts/local-search-presentation-e2e.log, artifacts/local-search-cancellation-e2e.log, artifacts/local-search-writer-contract.log, artifacts/local-search-unit.log, artifacts/local-search-typecheck.log, artifacts/local-search-lint.log. Screenshots: artifacts/search-shimmer-dark.png and artifacts/search-answer-light.png. The earlier ingestion run stopped itself with CHECK_OR_BATCH_FAILED after five batches; it has not been resumed as part of this sign-in/search repair.

## Local sign-in clarity — 20 October 2026

The reported local send failure was HTTP 403: the capture-only environment allows its two configured `.test` admin addresses, not arbitrary personal email. Local captured-mail sign-in now shows and pre-fills a configured test address and links to the locale-specific inbox; this hint is absent outside local capture mode and never exposes real admin addresses. Auth precondition responses include the URL contract expected by Auth.js, allowing the client to distinguish denied addresses and throttling from a sending failure. All new wording is translated in fi/sv/ru. Access checks, counters, tokens and production configuration remain unchanged.

Local browser verification passes: successful admin sign-in, scanner protection, logout/token reuse, rejection without email creation, and help/error feedback in all four languages. Typecheck and scoped lint results are in `artifacts/local-signin-typecheck.log` and `artifacts/local-signin-lint.log`. No merge or deployment.

## Multilingual saved-source ingestion correction — local, 19 October 2026

Long-page extraction now preserves complete sections and structured conditions; 13 previously length-rejected pages recovered. Original/English/Finnish retrieval plus bounded local relevance selection passes 24/24 expected-or-reviewed-equivalent cases (20 exact URLs), with four negative probes passing. At the checkpoint: 391 pages / 3,159 chunks; 16.66 MiB source/vector storage. After another successful refresh/retrieval checkpoint, the bounded local ingestion pass resumed toward 1,000 pages with repeated retrieval/follow-up checks, 5 GiB disk headroom and the unchanged eight-hour monthly browser cap. Latest paused-corpus snapshot: 391 pages / 3,160 chunks, 21.07 MiB including replacement-write space; accounted browser use 0.420 hours. Incomplete content retries wait 24 hours. Full ingestion and answer-quality acceptance are not complete. No production change, merge or paid LLM. See [measured results and limitations](reviews/BRAIN_INGESTION_RETRIEVAL.md).

## Larger ingestion batch — local review, 19 October 2026

266 public pages / 1,687 vector chunks stored locally (9.23 MiB including indexes); verified public-only export prepared for a future reviewed transfer. Local bilingual retrieval found the expected page in 20/24 four-language cases; wrong-direction/audience and Swedish subject-ranking gaps remain. Keep the 500-page cap until those quality issues and extraction/language-discovery gaps are addressed. Full ingestion is not complete. Shared browser ledger accounts for 0.3035 of 8 hours including conservative reservations; no paid LLM calls. Sources/schedule paused; no merge or production changes. See [batch evidence and transfer instructions](reviews/BRAIN_INGESTION_BATCH.md).

## Budgeted source ingestion — local review, 19 October 2026

Persistent sitemap/page queue, local vector publication, last-good preservation, shared eight-hour browser ledger and four-language admin review screen are implemented. Local migration, 369 unit tests, database integration, TypeScript, build and browser checks pass. Bounded live discovery found 3,944 Kela URLs and 175 InfoFinland child sitemaps; one InfoFinland page was indexed into eight chunks and retrieved in all four languages. Actual Cloudflare cloud-browser fetching passed after correcting the existing render timeout. See [review evidence, costs and limitations](reviews/BRAIN_INGESTION_LOCAL.md).

Sources and daily schedule are paused for owner review. The existing 500-page local storage cap remains; the next billing cycle requires verification. No full-site coverage or answer-quality claim. No merge, deployment, production migration or paid AI model calls.

## Brain evidence and evaluation foundation — local, 19 October 2026

Owner adopted the specialist report over earlier conflicting source/provider decisions. Target: official sources, own index first, Brave/Cloudflare fallback and a bounded coordinator. Added a validated evidence bundle and an offline scoring harness with 100 four-language conversations / 132 turns. All 364 offline unit tests and TypeScript pass. **Zero actual answer turns reviewed in this new set**; no answer-quality or production-readiness claim. Runtime routing/source policies have not yet changed. See [foundation review](reviews/BRAIN_PHASE_ZERO.md).

Added the [source ingestion/refresh design](BRAIN_INGESTION_PLAN.md), extending existing saved sources and jobs. Persistent discovery/frontier, browser-time accounting and admin progress are planned, not running. Cloudflare dashboard confirms Workers Paid, with 0.04 of 10 included browser hours used in the current billing cycle as observed on 19 October. No new schedule, bulk crawl, paid-model call, merge or deployment.
## Brain specialist audit validation — 19 October 2026

Research and checkpoint only; not a release. Compared the current working tree with the specialist report and primary sources. Confirmed orchestration fragmentation and shallow service matching, but corrected claims that SQL/web evidence can never combine or that vector storage is absent. Current catalogue has 28 tables / 226 fields. Recorded conflicts between the Notion report and owner-approved source/provider choices; no policy or model change applied. See [audit validation](reviews/BRAIN_AUDIT_VALIDATION.md).

TypeScript, documentation checks and 356 offline unit tests pass. Existing actual-answer failures remain open; no production-readiness claim, merge, deployment or paid-model call. The branch checkpoint is for backup and review.
## Search retrieval deadline — local correction, 18 October 2026

Reproduced the public-healthcare question timing out at 25.3 seconds: two Cloudflare Browser Rendering 422 responses consumed most of the request, and model work resumed at 24.3 seconds. Added a separate maximum 10-second web retrieval deadline inside the unchanged request limit; completed evidence survives that deadline, while parent cancellation still propagates. Interrupted official page links remain available when only secondary evidence was read. No longer force service-access guidance through an unrelated directory lookup merely because it mentions a facility.

Exact-question replay after the timing/routing change completed in 14.4 seconds, but returned insufficient sourced guidance: this is a timeout improvement, NOT an answer-quality acceptance. Four-language local routing now chooses web guidance and retains Jyväskylä; Finnish translation quality still varies (one Swedish query was not translated). 355 unit tests, TypeScript and targeted lint pass. No paid AI, production changes or Overpass enablement. Evidence: artifacts/brain-healthcare-timeout-review.json, artifacts/brain-healthcare-routing-review.json.

## Facility discovery versus counts — local correction, 18 October 2026

Separated model-planned facility discovery from exhaustive counts so existence/list requests no longer take the inventory-gap early exit. Directory-only evidence can now use the grounded writer; canonical municipality context is supplied to the planner. Finnish query fallback and candidate matching cover Finnish provider titles. Added verified hyvaks.fi provider identity in quote/link mode, without granting adaptation rights.

Local four-language intent tests distinguish discover -> count -> discover (12 decisions), but this is NOT a complete-answer pass: manual review found mistranslated locality/category follow-ups. The exact hospital existence request no longer returns the census warning, but still fails to produce a satisfactory grounded answer; the small model selected unrelated home care, and the larger model used an outdated secondary list. Neither is accepted as resolved. Overpass remains disabled and production unchanged. Evidence: artifacts/brain-facility-intent-review.json and artifacts/brain-facility-existence-*.log.

## Local Overpass map and narration review — 18 October 2026

Validated map coordinates, lazy map, place cards, outbound Google Maps links and four-language labels are implemented. Local admin-only saved-result preview: `/en/admin/brain/places` (also fi/sv/ru). 349 unit tests and TypeScript pass. Actual local-model Finnish narration still fails manual quality review; Swedish has a validation fallback. Overpass chat enablement is therefore held, not reported as passed. See [map review](reviews/BRAIN_PLACE_MAPS.md). No paid AI, cloud hosting, merge or production change.

## Brain broader service and conversation review — local Draft, 17 October 2026

General public-service discovery, four-language follow-ups, explicit city changes, bounded intent planning, runtime-date context and publication-consistent contacts are implemented locally. 234 unit tests, integration, lint/typecheck, 60 mixed-topic turns and the final 48-turn population/weather rerun passed. Eight real local API requests passed. Additional varied/service/boundary/adversarial suites passed before the final narrowly scoped date/comparison correction; see [exact evidence and limitations](reviews/BRAIN_PUBLIC_CHAT.md#expanded-release-review).

Not production-ready yet: separate restricted hosted Brain access, edge admission controls, actual live-model/hosted verification and owner review are still required. Draft/local-only protection remains in place; no merge, deployment or paid model calls. Linux/Cloudflare release build passed; this verifies packaging, not hosted Brain access.

## Conversational search — local Draft review, 16 October 2026

Homepage chat, admin Draft/Live, configurable shared request allowances and Helsinki-calendar coffee-break messages implemented locally. Controlled population/weather tools remain underneath; no RAG or free-form SQL. Real Cloudflare Gemma routing checked in four languages; draft public denial and limits verified. See [review and limitations](reviews/BRAIN_SEARCH.md). No merge or production activation.

## Brain guided admin preview — local only, 16 October 2026

Compact opt-in admin screen for population/weather questions in fi/sv/en/ru, backed by a dedicated local read-only login. No model calls or production changes. See [review evidence](reviews/BRAIN_ADMIN.md) and [setup](BRAIN_FOUNDATION.md#compact-local-admin-screen). Awaiting owner review; do not merge.

## Brain guided answers — local review, 16 October 2026

Population/weather answer cards now support fi/sv/en/ru with deterministic calculations, explicit guided inputs and source/version/coverage details. Eight real local runs passed; 132 unit tests passed. No free-text AI routing, website endpoint, paid calls, merge or production change. [Review](reviews/BRAIN_GUIDED_ANSWERS.md).

## Brain foundation — local implementation, 16 October 2026

Two controlled tools for population and station weather comparisons, versioned context, local restricted-role rehearsal and 52 multilingual question specifications. No model calls, public endpoint, merge or production changes. [Scope and review](BRAIN_FOUNDATION.md).
## Standalone services layout — 18 October 2026

Ported only the reviewed local Find Services form layout: full content width, grouped label/control fields, three desktop columns (search spans two), two tablet columns and one mobile column. Existing card grid aligns at the top. Filtering, source text, data access and AI features are unchanged.

Local checks passed: lint, TypeScript, 121 unit tests, isolated database integration suite, documentation, zero-vulnerability audit and Linux OpenNext Worker build. Sixteen layout checks cover fi/en/sv/ru, desktop Chromium/mobile WebKit and light/dark themes; filter search/selection and submitted query parameters also passed. Reviewed screenshots. GitHub Actions remains disabled; release follows dev to main with live verification.

## Find Services navigation release — 18 October 2026

Isolated from the unmerged Brain branch: main navigation now orders Search, Find services, Statistics; services is removed from Explore Finland, and nested service/statistics pages retain the active main tab. Existing four-language labels are reused. No AI changes, dependencies, database/schema changes or service-data imports are included.

Local validation passed: lint, TypeScript, 121 unit tests, integration suite against a separate local database, documentation check, dependency audit (zero vulnerabilities), and Linux OpenNext Worker build. Browser checks passed for fi/en/sv/ru on desktop Chromium and mobile WebKit: order, links, active tab, no duplicate services entry and no horizontal overflow. GitHub Actions remains manually disabled; no hosted CI pass is claimed. Production verification follows the approved dev-to-main release.

## Homepage and origins clarity — approved release, 16 October 2026

Localized homepage identity, metadata/sharing previews and selected-year origins definitions are ready locally. 16 desktop/mobile browser checks, static checks and 121 unit tests passed. [Evidence](reviews/ORIGINS_COPY_CLARITY.md). Owner approved dev/main release; isolated Linux build passed. Production verification pending.

## Crime and road accidents — production verified, 16 October 2026

PR79/80 merged dev/main, exact-main Cloudflare deployment succeeded, both scheduled first imports published and three live browser checks passed. Weekly overnight refresh enabled after publication. [Release evidence](reviews/CRIME_ROAD_PREVIEW.md#production-verified--16-october-2026).

## Crime and road accidents — local review, 16 October 2026

Optional measures with official rates/counts, clear preliminary/missing data and directional-colour note. Local 2020–2025 import and source-value checks passed, along with 121 unit tests, integration, lint/typecheck and three desktop/mobile browser checks. [Evidence](reviews/CRIME_ROAD_PREVIEW.md). Awaiting owner review; no merge or production changes.

## Rent benchmark clarity — local review, 16 October 2026

Nine official Q2 rates matched local data. Added transparent rate/area formulas and optional advertised-rent comparison, preserving missing data and excluding electricity. Lint/typecheck, 118 unit tests and three browser checks passed. [Evidence](reviews/RENT_BENCHMARK_CLARITY.md). Awaiting review; not merged or deployed.

## Service contacts and housing estimates — release validation, 16 October 2026

Owner approved dev and production release. Local lint, typecheck, 117 unit tests, docs and dependency audit passed. Contact actions and rent estimate presets/custom sizing passed desktop and iPhone browser checks. Integration/Linux build and production verification are release gates; no migrations, data imports or schedule changes required.

## Optional monthly rent estimate — local review, 16 October 2026

Housing is simplified with an optional floor-area estimate and clear missing values. Desktop/iPhone browser checks, lint and typecheck passed. [Evidence](reviews/HOUSING_RENT_ESTIMATE.md). Awaiting owner review; no merge or deployment.

## Service contact actions — local review, 16 October 2026

Provider links and safe tap-to-call actions are visible beside named contact channels, with clear missing-contact states and no extra database requests. Local validation passed. [Review evidence](reviews/SERVICE_CONTACT_ACTIONS.md). Awaiting owner review; not merged or deployed.

## Optional annual weather comparisons — local review, 16 October 2026

Weather measures now belong to the main comparison selector/table; the separate monthly section is removed. Local 2024 history enables 2025 comparisons with same-station, complete-period gates. Missing coverage is explicit, and copy/CSV includes selected weather. No production changes. [Review evidence](reviews/WEATHER_COMPARISON.md). Owner review required before merging.

## Site-wide mobile selector audit — 16 October 2026

All 25 public searchable selectors and 27 local admin selectors passed Safari-engine and mobile Chromium touch checks. The finalized public browser suite passed 12 tests, including actual form submission, language multi-selection and weather-hour selection. No further application defect found; the shared repair is already live. Added opt-in populated-data regression coverage; see [audit evidence](reviews/MOBILE_SELECTOR_AUDIT.md).

## Weather municipality request optimization — 16 October 2026

Measured an intermediate default-station history request while a new municipality forecast was pending. History now waits for the selected forecast before resolving its nearest station. Delayed-response regression passed on desktop/mobile; lint and typecheck passed. Local mobile switching showed no long tasks. This does not change provider caches, schedules, or add services.

## iPhone selector touch repair — 16 October 2026

Safari/WebKit reproduced ignored option taps in the production shared selector. Cancelling pointerdown suppressed its touch-generated click. The picker now prevents only mouse-down focus transfer, preserving touch activation and list scrolling. Local WebKit/mobile Chromium touch tests and desktop/mobile keyboard/accessibility checks pass; lint and typecheck pass. The new touch test fails against the old production version, as expected. Release verification pending.

## Weather live; location navigation correction — 16 October 2026

Weather was released through PRs #64/#65. Production history and the overnight 04:00 Helsinki schedule are verified. A reported browser geolocation issue was reproduced: client navigation retains the original document policy. A consistent self-only location policy and a real browser geolocation navigation test are being validated; permission remains opt-in.

## Weather release verification — 16 October 2026

Owner approved release. Local and actual hosted weather checks passed; production history staging is in progress. Website merge/deployment and enabled overnight job verification remain pending. See [release evidence](reviews/FMI_LOCAL_PREVIEW.md).

## Weather shared nearby fallback — local review

Nearby forecasts now have bounded persistent fallback using shared forecast points, with visible approximation and stale-data notices. Local unit/browser/cache checks passed; production weather remains disabled. The previous emulator restart test was corrected and strengthened. See [current weather evidence and launch gates](reviews/FMI_LOCAL_PREVIEW.md).

## Combined weather forecast — local review

Temperature and wind share a dual-axis panel; precipitation stays below. Added linked time windows and compact expandable data notes. Fourteen weather browser checks, typecheck and lint passed; owner review remains required. [Evidence](reviews/FMI_LOCAL_PREVIEW.md).

## Stacked hourly weather charts — local review

Local weather preview now uses aligned temperature, hourly precipitation and wind panels with one Helsinki timeline, shared tooltips and keyboard time selection. FMI fields verified; missing values remain gaps. Existing cache/request count retained. 108 unit and 14 weather browser checks passed. Still local-only; production cache/refresh/retention gates remain. [Evidence](reviews/FMI_LOCAL_PREVIEW.md).

## Shared population and language charts — local review

ECharts now renders population and language trends, compositions and named-language history through a shared lazy runtime. Map/network unchanged. No extra data requests; exact tables remain. Local desktop/mobile smoke and weather chart regression checks passed. Owner review required before merge. See [review evidence](reviews/FMI_LOCAL_PREVIEW.md).

## Weather chart local review

Apache ECharts monthly temperature, rainfall and snow views reuse loaded history, preserve missing/partial coverage, and support both themes. Local weather browser checks (12), typecheck and lint passed. Not merged or deployed. See [review evidence](reviews/FMI_LOCAL_PREVIEW.md).

## FMI location and national history — local review (2026-10-15)

Local preview at /en/weather-preview adds opt-in coordinate forecasts and searchable station history for 2025 and 2026 through October 14. Local capture: 270 stations, 164,398 station-day tuples; measured weather-table/index footprint 57.8 MB. Per-field missing days and partial months are visible. No production import, schedule, merge or deployment. [Implementation and limits](FMI_HISTORY_PLAN.md), [future AI catalogue](WEATHER_AI_CATALOGUE.md). Long station-label testing found and fixed an input-scroll event closing searchable selectors; page scrolling still closes them. [Final validation evidence](reviews/FMI_LOCAL_PREVIEW.md): local unit/integration/browser/parser checks and Linux build passed; non-local entrypoint guards verified.

## FMI daily history — feasibility only (2026-10-15)

Prepared [coverage, storage and AI-history plan](FMI_HISTORY_PLAN.md). Bounded public probes verified 2025 daily temperature/rain/snow availability for two stations and temperature-only coverage at the sampled Rovaniemi station. Older sample windows demonstrate station-specific gaps. Storage/compute figures are estimates pending an isolated local import; no production database access, imports or schedules were made. Owner review precedes production work.

## Comparison copy and CSV — production verified (2026-10-15)

PR60 merged into dev; PR61 merged into main as 1a70c2b849ff8747d332e991f8359ade64eb5d5f. Cloudflare build 8d57a3fe-58e4-49dc-a01d-2a13019da36d succeeded; version aa3624e4-b5f7-45d7-9d38-f0fcc13d7a4a serves 100%. Live browser verification covers actual clipboard access, matching CSV data, clipboard denial fallback, applied filters and accessibility on desktop/mobile. One initial network assertion counted unrelated Next link prefetches; trace headers confirmed next-router-prefetch=1. The test now excludes only explicitly marked prefetch traffic, not export or API requests. This verification/test-only follow-up does not change deployed application code.

## Comparison copy and CSV — release validation (2026-10-15)

Owner approved release through dev to main. Final UI has only Copy values and Download CSV icons in the table heading; saved-comparison UI/storage code was removed. Both reuse applied results, preserve dates/status/source, and require no additional API or database reads. Local checks passed: 99 unit tests, 14 desktop/mobile comparison checks including the real clipboard API, typecheck, lint, documentation validation, dependency audit (zero vulnerabilities) and isolated Linux/OpenNext build. The isolated disposable integration suite also passed, including publication integrity, read budgets and cache behavior. Production deployment verification follows after merge. See [export contract](SAVED_COMPARISONS.md). Earlier local-review entries describe superseded UI iterations.

## Saved comparisons and selected CSV — local review (2026-10-15)

Device-only saved selections and browser-generated comparison CSV are implemented, with no additional database reads or dependencies. Housing quarter, flat size and employment measure are included in saved/shareable selections. Missing values, source dates and boundary differences remain explicit. See [scope and validation](SAVED_COMPARISONS.md). All 100 unit tests, disposable local integration checks, 16 desktop/mobile browser tests, lint/typecheck/docs and isolated Linux/OpenNext build passed. Not merged or deployed; owner review required.

## Finnish redirects and header order — production verified (2026-10-15)

PR58 merged to dev and PR59 to main (039eddb0bee3a35a3b2d2e576728dad476de9de0). Cloudflare build a047f10b-cd95-4c1c-a644-9878656c1822 succeeded; version 19c45cf0-9211-41f1-8581-eef925585c53 serves 100%. Live tests verified all six public aliases redirect to Finnish with queries intact and no restrictive robots headers, FI-first header order, public destinations index/follow, sign-in noindex/nofollow and XML sitemap/robots availability. Earlier local-review entries below are historical.

## Finnish public aliases — local review (2026-10-15)

Root and the five known unprefixed public routes now use permanent 308 redirects to Finnish, preserving queries without noindex/nofollow redirect headers. Redirects are deterministic: cookie/browser-language negotiation no longer changes unprefixed destinations; explicit locale URLs and language switching remain. Unknown paths, API/assets and admin protections are unchanged. The sitemap retains 24 localized destination URLs. Local redirect, locale-switch and sitemap regression checks plus lint/typecheck and Linux/OpenNext build passed. Local Next was restarted after a config hot-reload error. Not deployed; Search Console revalidation awaits release. A redirect itself need not be indexed; its destination is the intended indexable URL. This fix is not proof of all reported Search Console causes.

## Service discovery — production verified (2026-10-15)

PR54 merged to dev; PR55 merged to main as f9bfeff6eca2d1d64268af9b6011083da7bfe201 with owner acceptance of the separate preview-deployment limitation. Both approved additive migrations were applied atomically via protected Neon connector with committed SQL checksums in Prisma history. Both indexes are valid (335,872 bytes combined). Cloudflare build 93c36801-db8f-4b8a-b978-ab6c2c3bb294 succeeded for that exact commit; version 0372b3a5-e1ff-4c1a-beb7-8c4a1ccb225e serves 100%. Live desktop/mobile category, municipality, language, paging, connection, no-result, invalid-input, theme and accessibility flows passed. A separate Python HTTP smoke request received 403; browser tests passed, and no firewall policy was weakened. Comparison explanations remain only on the unmerged review branch. Older entries below describe earlier states.

## Comparison explanations — local review (2026-10-15)

Employment and average-rent summaries reuse existing rows, handle partial/missing data and precision ties, and update with the controls. No extra database or AI requests. Unit/static and desktop/mobile checks passed. Unmerged review branch; see [comparison explanations](COMPARISON_EXPLANATIONS.md).

## Service discovery — merged to dev; production pending (2026-10-15)

PR54 merged to dev as b728b4bc39d88453f9c2d06f129010656292fcdd. PR55 prepares the production release. The owner explicitly approved the two production index migrations; both were applied atomically through the protected Neon connector, with committed-file checksums recorded in Prisma migration history. Both indexes are valid (335,872 bytes combined). No service records changed. Production merge is pending explicit acceptance of the failed separate preview-deployment check after automatic approval review held PR55. Cloudflare built the PR successfully; its unconfigured preview deploy failed. Older entries below record historical review states.

## Comparison navigation and independent housing quarter — local review

## Service discovery — ready for local review (2026-10-15)

Help categories and searchable declared service-language filters now complement existing municipality coverage on the services page. Existing PTV payloads are reused; no new ingestion or paid service. Filtered pagination, connections and publication-version cache keys are tested. Local migrations add small expression indexes. Lint, typecheck, 95 unit tests, full local integration suite, desktop/mobile browser checks (both themes and filter accessibility), docs checks and Linux OpenNext Worker build passed. Existing vendor Edge-runtime and middleware-deprecation warnings remain. Not merged or deployed; awaiting owner review. Details and limitations: [Service discovery](SERVICE_DISCOVERY.md).


15 October 2026: Removed the proposed municipality overviews after owner feedback. Comparison pages retain the new section navigation and existing multi-municipality housing charts, flat-size and quarter selectors. Housing defaults to its own latest available quarter (currently 2026Q2), explicitly separate from the population reference year. Historical housing quarters remain selectable. No new data, schedules or paid services. Not merged or deployed. Employment/housing were previously released through PRs #50/#51; older entries below describe their state at the time.

## Employment and housing comparisons ready for local review

15 October 2026: Added separate employment rate/trend, rent-per-square-metre and median/interquartile rent visualizations, with independent dates and honest municipality coverage. Imported 5,960 official observations into the local database only. Three low-frequency refresh jobs are registered disabled pending review. Admin sign-out now uses the existing protected Auth.js flow. 93 unit tests, static checks, disposable database integration, targeted desktop/mobile browser and accessibility checks, and the Linux/OpenNext build passed. The full fixture browser suite is not claimed against live data; see [coverage, verification and rollout gates](EMPLOYMENT_HOUSING.md). Not merged or deployed.

## Automatic refresh live; admin address review in progress

15 October 2026: Production live population refresh succeeded with a correct unchanged-data no-op. Daily bounded history cleanup succeeded (zero eligible rows). Nine weekly live schedules are enabled at overnight Helsinki times; their first complete weekly cycle is still ahead. See [production evidence](PRODUCTION_REFRESH.md). Compact admin address management is implemented on a separate, unmerged review branch; see [scope and safety](ADMIN_ADDRESS_REVIEW.md).

## Hosted refresh verified — production activation pending

15 October 2026: The isolated scheduled rehearsal passed restricted-role checks, scheduled execution, idle skip, the 313,326-row import, repeat no-op and interruption preserving publication. Test cron removed and disabled deployment verified. Production refresh remains disabled. Schedule inventory and local-only history retention passed 87 unit tests, full disposable-database integration, static checks and an isolated Linux/OpenNext build; ready for owner review. Earlier entries describe their status at the time. See [operations](REFRESH_OPERATIONS.md) and [schedule register](SCHEDULE_REGISTRY.md).

## Idle-aware refresh — local validation passed; hosted scheduling blocked

14 October 2026: Bounded KV idle hints prevent unnecessary database connections while preserving active-job continuation and database publication/lease authority. Admin guidance in all four locales discloses the approximately 17-minute idle pickup limit. 74 unit tests, full database integration, local Workers idle/full-size language rehearsals, static checks and an isolated Linux/OpenNext build passed. The restricted-role, single-attempt hosted rehearsal was deployed to a separate test database, but its cron never recorded an execution. Cloudflare reports an active Cron Trigger Activation Issues incident. The test trigger has been disabled; hosted verification and production activation remain pending. No new paid subscription or production deployment. See [operations and cost model](REFRESH_OPERATIONS.md#idle-aware-scheduling--implementation-14-october-2026).

## Automatic refresh readiness — local checks passed, hosted activation pending

13 October 2026: The owner approved starting the next reliability priority without an additional paid monitoring subscription. Both the default scheduled-Worker rehearsal and the 313,326-row language-import rehearsal passed in disposable local databases. Cloudflare inventory confirms that only the website Worker is deployed. A permanent two-minute idle database poll could prevent Neon from suspending, so production activation remains gated on idle-aware scheduling, hosted permissions/runtime rehearsal and incremental cost evidence. Existing Enginemailer alerts require no separate Cloudflare email subscription. See [readiness and cost gates](REFRESH_OPERATIONS.md#refresh-readiness-and-cost-gate--13-october-2026).

## Related-service and statistics caching — local review

14 October 2026: Added bounded 24-hour versioned public-data caching and an update notice that reuses existing data responses, with no background requests. Local database, runtime and desktop/mobile checks passed. Awaiting owner review; not merged or deployed. See [cache behavior and validation](PUBLIC_DIRECTORY_CACHE.md). PR33 remains separately blocked by the Cloudflare scheduling incident.

## Public directory measurements — local review

14 October 2026: Initial production baseline collected using existing analytics. Added privacy-safe sampled cache outcomes for review; no new service or cache-policy expansion. See [measurement limits and validation](CACHE_MEASUREMENT_BASELINE.md). Not deployed; PR33 remains separate.

## Public directory efficiency — local review

14 October 2026: PR34 storage audit merged into dev. The next change adds bounded public directory JSON caching, cleaner pagination URLs and training-crawler directives, preserving search access and fresh publication pointers. Not deployed. See [behavior and evidence](PUBLIC_DIRECTORY_CACHE.md). PR33 hosted scheduling verification remains independent.

## Snapshot storage audit — local review

14 October 2026: Independent read-only local storage/snapshot audit implemented while PR33 waits for hosted scheduling recovery. Reports measured relation sizes and protects current publications, rollback history and incomplete/recoverable captures. No deletion or production access. See [policy and validation](SNAPSHOT_STORAGE_AUDIT.md).
## Municipality comparison and precision — deployed

13 October 2026: PR #29 merged to dev and PR #30 to main. Cloudflare build succeeded for commit 639aa330b8b0784f71f9fbae4a2607c7a780d89b. Production comparison routes in all four locales, applied language filters, statistics, services and the XML sitemap were verified. The precision migration was rehearsed in an isolated Neon branch, then applied to production while preserving 1,403,916 observations and their exact sum. See [implementation and validation](reviews/MUNICIPALITY_COMPARISON.md).

Older entries below describe their status at the time; they are not current release instructions.

## Refresh reliability and complete language maps — approved release

12 October 2026: A separate disabled-by-default scheduled Worker, shared runner lease, heartbeat/admin failure reporting, deduplicated Enginemailer alerts and one-year-at-a-time language imports are implemented. All published languages are selectable on the map through bounded on-demand reads. See [operations and activation gates](REFRESH_OPERATIONS.md). Owner approved release through dev and main on 12 October 2026. Application deployment verification is pending; production automatic refresh remains disabled pending its hosted rehearsal.

## Complete language rankings — release validation

All 164 published named languages are imported for 309 areas and 2020–2025. All 1,854 rankings match independent SQL checks. Top 10/top 15 use actual shares; history remains searchable across all languages. Local browser and database tests passed; production deployment and full language publication were verified on 12 October 2026. See [review and rollback procedure](reviews/COMPLETE_LANGUAGE_RANKINGS.md).

## Statistics interaction improvements — local review

Shareable municipality/year/measure filters, reduced selector render/scroll work, reused statistics lookup/formatting data and a tiny-municipality locator are implemented for owner review. See [validation and caching decision](reviews/STATISTICS_INTERACTIONS.md). Production caching is unchanged; this patch is not deployed.

## Production runtime verified — 11 October 2026

Workers Paid was enabled by the owner. Requests still reported exceededCpu immediately afterward; setting an explicit 5,000 ms per-request CPU limit resolved the observed failures. The precise provider-side propagation/default cause is not confirmed. All 24 HTTP route/security checks and 24 additional bounded concurrent requests passed, with no errors in the latter run (three simultaneous requests, maximum 3.28 seconds). This is a smoke check, not a capacity guarantee. Real data is published in Neon; scheduled source refresh remains a follow-up. Production deploys only from main after Cloudflare build checks; GitHub Actions remains billing-blocked.

## Production release in verification — 11 October 2026

Production data is verified in the dedicated Neon database. The restricted Hyperdrive connection and runtime secrets are configured; the Worker is deployed. `dev` exists on GitHub; Cloudflare Builds watches only main and runs checks before production deployment. Compact copyright/attribution footer and hosted indexing-header correction are in this release. Domain cutover and automatic-deployment evidence are pending final verification. No automatic source-refresh runner is deployed.

# Production data transfer verified

The owner completed the production bootstrap on 11 October at 21:58 Helsinki. Six table checksums matched before commit; independent Neon counts and PTV relationship checks passed. Production contains 23 datasets, 1,090,590 observations and 281,665 PTV records, approximately 1.28 GB. Accounts/sessions/captured mail/jobs were not copied. Restricted web-role grants are applied; credential entry and Hyperdrive creation require the owner's direct input. The website is not deployed yet. See [current next steps](PRODUCTION_SETUP.md). Earlier status below is historical.

# Production release preparation

Owner approved localization merge, security review against Barakah Stories and deployment. Security hardening and the explicit AI-disabled production configuration are implemented. A dedicated empty Neon production project is created; deployment and data transfer remain pending a credential-sensitive owner action. See [exact setup steps](PRODUCTION_SETUP.md) and [security review](reviews/PRODUCTION_SECURITY.md). No production site is live yet. Final checks: 51 unit tests, lint/typecheck, disposable-database integration suite, both dependency audits, 18 desktop/mobile localization/security checks, and final footer review across 16 language/theme/viewport combinations passed. Two captured-mail tests were intentionally skipped in live-mail mode. GitHub Actions run 38165165169 never started because of account billing/spending limits; owner previously authorized local verification in this situation. PR #14 contains the reviewed release. Earlier status sections below are historical.

# Latest interface localization

English, Finnish, Swedish and Russian interfaces are implemented for local owner review, including saved language choice, translated charts/controls, account/admin pages and public metadata. Imported source data is unchanged. All 48 unit tests, static checks and 16 desktop/mobile locale tests passed; the same 16 browser tests also passed in the final Linux-built local Cloudflare Worker. Captured-mail fi/sv/ru admin sign-in passed separately. See the [localization review](reviews/LOCALIZATION.md). No production deployment has occurred. See [localization maintenance](LOCALIZATION.md).

# Latest hosted rehearsal

The isolated Neon real-data transfer, national integrity/read-budget audit, bounded reader benchmark and full-checksum snapshot restore passed on 11 October 2026. A source idle-timeout issue was fixed after a safe rollback. Production is unchanged. Provider billing counters have not yet settled; costs remain estimates. See [hosted evidence](NEON_REHEARSAL.md). Earlier infrastructure/plan statements below are historical.

# Latest local data-transfer rehearsal

The published-data bootstrap has been implemented and rehearsed in an isolated local database: 1.30 GB including indexes, complete row checksums and successful national PTV integrity/read-budget audit. See [transfer evidence and Appwrite/Neon cost comparison](DATA_TRANSFER_REHEARSAL.md). Production is unchanged; cloud transfer is deliberately disabled pending hosted compatibility and budget review. Earlier milestone notes below are historical.

# Current status

Updated 11 October 2026.

## Current verification state
Latest evidence (11 October, 13:13 UTC): PR #8 and PR #9 are merged after successful exact-head CI. The preserved national PTV capture published with all 175,961 connections and passed the full live integrity/read-budget audit. PR #10 is updated on these prerequisites and awaits fresh CI before its authorized merge. Earlier pending and staging statements below are historical. No production deployment or data transfer has occurred.

PRs #6 and #7 are merged. PR #8 includes origin dashboards and the national PTV importer; the owner has authorized its merge only after full national verification and CI pass. The current capture is still private staging. Read-budget safeguards now enforce SQL limits and per-service channel expansion; see [large-data safeguards](LARGE_DATA_READS.md). Earlier review/approval statements below are historical.

PR #9 adds the owner-requested Obsidian-style [Connected Finland network](CONNECTED_FINLAND.md), with actual municipality/region/source relationships and selected-area charts/service details. The owner approved its merge on 11 October 2026, subject to the slower zoom adjustment, exact-head CI and the prerequisite PR #8 verification/merge. It remains unmerged until those gates pass. Its [review report](reviews/CONNECTED_FINLAND.md) distinguishes superseded tree checks from the new renderer. No production deployment or hosted capacity claim is made.

## Light MVP review
The separate `codex/light-mvp-access` branch hides business navigation/routes, restricts sign-in to the configured admin allowlist, disables FI/SV with accessible availability hints, fixes stacked statistics spacing and adds an S/lens logo. See [launch scope and data-bootstrap plan](LIGHT_MVP_LAUNCH.md), [logo legal-risk review](LOGO_REVIEW.md), and [validation](reviews/LIGHT_MVP.md). These changes need owner review; no production transfer or deployment has occurred.

## Merged foundations
PRs #1, #2, #3, #4 and #5 are merged (the stacked identity/importer changes reached main through PR #2). The app has the website shell, light/dark themes, business magic-link sign-in, verified admin access, durable local job controls, the national StatFin importer and branded Enginemailer templates. The owner confirmed one authorized test email arrived and sign-in worked. Local email still defaults to capture mode.

See [local startup](LOCAL_DEVELOPMENT.md), [identity review](reviews/IDENTITY_ADMIN.md), [importer/email review](reviews/STATFIN_EMAIL.md) and [theme review](reviews/THEMES.md). Historical review reports describe the state when each increment was prepared.

## Current review increment
The population municipality explorer (PR #5) is merged. The next increment adds age groups and registered mother-tongue demographics for all 308 municipalities: seven map layers, profiles/trends, exact tables, and two admin-controlled imports. See [source contract and runbook](DEMOGRAPHICS.md) and [review evidence](reviews/DEMOGRAPHICS.md). This new increment requires owner review before merge.

## Infrastructure
- Private repository: https://github.com/AliTahir-101/suomihaku-app
- Primary target: Cloudflare Workers + Next.js/OpenNext + Neon; Linux/Docker builds.
- Local Docker Postgres/pgvector and Worker preview.
- Existing Neon development resources and Vercel fallback retained.
- No product production deployment, cloud scheduler, paid upgrade, real payment or AI call.
- Compatibility experiment remains distinct from product launch verification; see [compatibility](CLOUDFLARE_COMPATIBILITY.md).

## Next gates
Complete owner review of the age/language increment. Add future indicators incrementally; do not ingest every discovered table automatically. Shared edge read caching, hosted execution, isolated cloud verification, load testing, monitoring and recovery remain outstanding. Search, business listings and billing are still later milestones.

Use [release discipline](RELEASE_FOUNDATION.md) and separate production resources. Do not rerun the historical Composer scaffolding prompt against this implemented application.

## Named languages and PTV review increment
Branch codex/statistics-discovery-ptv builds on unmerged PR #6. It adds fifteen named mother tongues, interactive composition charts, immediate map tooltips, and the bounded Helsinki PTV service importer with protected admin jobs and a public sample preview. See [language contract](NAMED_LANGUAGES.md), [PTV runbook](PTV_INTEGRATION.md), [audience use cases and future AI design](PTV_USE_CASES.md), and [API lifecycle audit](API_LIFECYCLE.md).
Live imports to local Postgres succeeded (31,518 language observations and 751 pilot services). Fixture/live storage remains separate. No national PTV mirror, hosted runner, production release or AI retrieval is implemented by this increment. Owner review is required before either PR is merged.

## National directory increment after approved merges
PRs #6 and #7 merged on 10 October 2026, main aa50af32ac0927bfe6aa71279cae104d183e38e7. Earlier review-gate statements above are historical.
Branch codex/finland-services-migration adds resumable all-Finland PTV resource imports, linked organisation/channel cards and admin progress. See [national contract](PTV_NATIONAL.md). It is not yet owner-approved or deployed. The complete live capture was attempted and rejected at the last channel page because source pagination returned previously captured IDs. No national live snapshot was published; the local default preview remains a linked sample. See [failure evidence](reviews/NATIONAL_PTV.md).
The owner requested both recent-arrival origins and residents' countries of birth. Exact source dimensions and a top-ten/age dashboard contract are documented in [migration discovery](MIGRATION_ORIGINS.md); those charts are not yet implemented.

## Relocation dashboard discovery
Community, climate, nature, events and safety sources are assessed in [living in Finland data](LIVING_IN_FINLAND_DATA.md). These are planned adapters, not implemented features; the build order preserves the national PTV and origin work first.

## Origin views implementation
Both origin views and annual admin imports are implemented and locally exercised. See [origin contract](MIGRATION_ORIGINS.md) and [review evidence](reviews/ORIGINS.md). All 34 local Cloudflare browser tests passed and CI d33a7b3 passed. Follow-up PTV comparison fixes and scope-specific migration units have regression coverage; consult the [current PR checks](https://github.com/AliTahir-101/suomihaku-app/pull/8/checks) for the latest head result. Owner review and the national pagination blocker remain; nothing has been merged or deployed by this increment.

## Local service experience consolidation — 11 October 2026
Find services now contains the optional service connections graph; the old explorer route redirects and is absent from navigation and sitemap. Shared searchable selectors replace all dropdown call sites. Twenty focused desktop/mobile checks and the national live integrity/read-budget audit passed locally. Awaiting owner review; not merged or deployed. See reviews/SEARCHABLE_SERVICES.md.

## 16 October 2026 — local Brain retrieval foundation

Owner requested data descriptions, bounded context/SQL orchestration and later admin document sources. Implemented schema descriptions for all 26 models/210 fields with build/typecheck drift validation; explicit public tool-context allowlists; four-language reviewed population/weather definitions; maximum one router, one SQL read and one context retrieval with citation checks. Homepage attribution and visible AI accuracy notice updated in all languages. No document upload UI, semantic vector index or paid embeddings yet; see [scope and next stage](BRAIN_RETRIEVAL_FOUNDATION.md). Remains local Draft, unmerged.

## 16 October 2026 — local model providers

Ollama Qwen 3.5 4B and CPU EmbeddingGemma installed in ignored artifacts; local preview switched to Ollama. Cloudflare and opt-in OpenAI adapters preserve controlled tools and cloud call limits, with no automatic paid fallback. Native-language retrieval passed four smoke cases; Swedish-to-English retrieval failed and remains an explicit quality gate. See [setup and evidence](LOCAL_AI_MODELS.md). No merge or production changes.


## 16 October 2026 — generic local agent and security hardening

Local search now uses bounded planning, controlled tool execution and evidence review, including two-topic questions and explicit missing-data responses. Maximum three model decisions/four unique tools; each cloud call would require its existing shared reservation. Local Ollama evaluations passed 48 conversation turns and 16 capability checks across en/fi/sv/ru. The running API returned the correct Jyväskylä 2025 population for the reported question and follow-up.

Added validated history metadata, local request load shedding, slow-body cancellation and stricter source URLs. 190 unit tests and 12 multilingual local-model attack cases passed; restricted-role database denial/timeout rehearsal passed. See [security review and remaining public-launch gates](reviews/BRAIN_SECURITY.md). No merge, paid calls or production changes. Existing cross-language embedding retrieval gap remains separate and unresolved.


## 16 October 2026 — Jeffy local feasibility

Installed an isolated CPU-only Jeffy experiment with four multilingual MASSIVE heads. Twenty examples ran at 19.04 ms median warm inference, but pretrained labels do not match Brain topics or follow-up semantics. Kept outside answer routing; no public listener, paid calls or production changes. See [classifier evidence and safe loading](reviews/BRAIN_CLASSIFIER.md). A reviewed custom training corpus and held-out evaluation are needed before any routing shortcut.


## 16 October 2026 — local database catalogue admin controls

Local-only authenticated refresh/rebuild now inventories 26 models and 210 fields without duplicate entries. Reviewed public tool mappings remain separate from private/admin metadata. Unit, type and local HTTP checks pass, including four-language page rendering. Vector publication and general SQL-plan compilation remain outstanding; see [review and limits](reviews/BRAIN_DATABASE_CATALOGUE.md). Jeffy is dropped per owner clarification; existing provider adapters remain. No paid calls, merge or production changes.


## 16 October 2026 — local vector retrieval and validated population plans

Local CPU vector index now contains 8 reviewed multilingual population/weather documents and 25 chunks. Hybrid retrieval informs evidence review without overriding user intent. Population tools compile allowlisted plans into bounded parameterized SQL; weather retains its controlled aggregation. Tests: 197 unit, 16 retrieval + 16 held-out retrieval, 48 conversation turns, local HTTP recovery/auth boundaries, and restricted PostgreSQL EXPLAIN/execution pass. Typecheck/lint pass. No paid calls or merge. General SQL joins, admin vector-job controls and deployed indexing remain unimplemented; see [review](reviews/BRAIN_VECTOR_QUERY.md).


## 16 October 2026 — generic municipality overview fix

Added an explicit overview intent normalized to the validated population contract. Fresh broad municipality questions receive dated latest population facts instead of unnecessary topic/year clarification; explicit topics and follow-up selections retain precedence. Final checks: 198 unit tests, 32 overview cases, 48 long-conversation turns across all four languages, and actual local HTTP original/recovery requests pass. Typecheck/lint pass. Local review only; see [evidence](reviews/BRAIN_MUNICIPALITY_OVERVIEW.md).

## Local Brain answer formatting — 2026-10-16

- Deterministic Markdown highlights formatter-supplied figures and years, shows localized source data dates, leads with answers and retains explanatory notes afterwards. Weather metrics use a compact list; population remains narrated prose.
- Existing safe citation renderer and source details are reused. Raw source markup remains escaped. Heading contracts used by follow-up selection are unchanged.
- Validation: 200 unit tests passed, including four-language Markdown rendering, data dates, citation references, missing/zero/negative values, unsafe markup and conversation context. Typecheck and scoped ESLint passed. Local /en returned HTTP 200.
- No extra AI calls, paid services, merge or production deployment. Browser visual review remains with the owner. Previously saved answers retain their original formatting; ask a new question to review.

## 16 October 2026 — local public-data audit and access batches

Audited 26 models/210 fields and documented 28 published statistical datasets. Added restricted published statistics and PTV service/contact views, including owner-authorized public contact details. Bounded parameterized readers retain missingness, publication dates, language fallback and overflow. Local database verification matched all 28 dataset samples; 27 base tables denied and six views read-only. 204 unit tests, typecheck and scoped lint passed. No paid calls, merge or production changes. New chat routing/vector publication remains a separate next batch, not yet enabled: see [review evidence and remaining work](reviews/BRAIN_PUBLIC_DATA_ACCESS.md).

## 16 October 2026 — local unsupported-topic/error clarification

Owner's question was "how many people speak urdu in jyvaskyla". Local configuration is Ollama; current chat tool routing still supports population/weather only, so the unsupported response is expected until the new readers are wired. Direct restricted local language read verified 239 registered Urdu mother-tongue residents in Jyväskylä for 2025 (observed); this is not all Urdu speakers.

Fixed a client failure mode where an error during stream cleanup or a late event could append a generic failure beneath an already accepted answer. Terminal events now complete consumption once, cancellation failure does not overwrite success, incomplete/oversized streams still fail. Removed speculative quota/provider explanation from generic errors in en/fi/sv/ru; explicit limit handling remains. Three regression tests, typecheck and scoped lint passed. Exact cause of the owner's transport error is unconfirmed; no provider failure or quota exhaustion inferred. No AI calls, merges or deployment.


## Local public-data chat and compact context — owner review

Connected the municipality public-data readers and published PTV contacts to the local chat. Added bounded, local-model conversation summaries plus validated topic/place/year/detail selections, one evolving record per thread, and opt-in device persistence. Exact years, additive comparisons and explicit relative-place references are constrained; reviewed measure definitions avoid unnecessary clarification. Source timestamps, missingness and four-language wording remain explicit.

Validation: 218 unit tests, typecheck, full lint and documentation checks pass; 28 dataset/permission checks pass. Four-language public and population/weather conversation regressions had failures that were fixed and retested as recorded in [the local review report](reviews/BRAIN_PUBLIC_CHAT.md). Eight actual authenticated API turns and four localized page responses passed using local Ollama. No paid calls, merge or production changes. National/regional-only conversational routes, browser interaction review and release build remain separate from this local batch.

## Local Vero pilot — 17 October 2026

Admin-only local Vero source search added on the Brain branch. Original short quotations, explicit dates and four-language framing; Russian cites English originals. No persistent indexing, paid model calls or production changes. See [pilot review](reviews/BRAIN_VERO_PILOT.md) for scope and validation. Owner review required before merge.

Local Vero follow-up correction: owner-reported tax-card action and Kela topic-switch failures reproduced and corrected. Four-language HTTP regression now checks relevance and honest Kela coverage limits, not only the presence of citations. See the Vero pilot review.


## 17 October 2026 — local official web pilot

Connected owner-supplied Brave Search and Cloudflare Browser Rendering REST credentials, server-side only. Admin/local gates, approved official hosts, bounded request budgets and original sourced quotations. Four-language live tax-to-Kela topic-switch checks passed after correcting Swedish FPA-to-Kela retrieval. Authenticated local API and non-admin denial passed; 257 unit tests and TypeScript passed. No merge or deployment. See [pilot scope, limitations and evidence](reviews/BRAIN_OFFICIAL_WEB.md).


## 17 October 2026 - local Serper-first search

Serper replaces the unfinished Firecrawl adapter as primary search; Brave is one transient-failure fallback. Both share existing durable request limits. Local admin-only gate unchanged. Four-language fixture checks passed; real Serper verification awaits its key. No merge/deployment or budget increase. See docs/reviews/BRAIN_OFFICIAL_WEB.md.


## 17 October 2026 — service identity and attributed narration, local review

Shared multilingual service identity and follow-up handling now preserve eight reviewed service types across search and source selection. Narration uses supporting passages, paragraph citations, runtime checks and a bounded local-model verification/repair. Owner approved Kela/Suomi.fi attributed adaptation; local narration enabled, unreviewed sources remain quote-only. Dates stay in source details.

276 unit tests, TypeScript, scoped lint, 20 adversarial contract cases, 12 four-language follow-up cases and eight captured-real-page narration cases passed. Two final real provider questions returned relevant partial Kela/tax guidance. No paid AI, merge or production changes. Wider service coverage, multilingual phrasing and browser/release review remain open; see reviews/BRAIN_OFFICIAL_WEB.md for evidence and limits.


## 17 October 2026 — default-off research loop; reviewed journeys next

Bounded research loop implemented behind BRAIN_LOOP_ENABLED=false, not enabled or merged. 281 unit tests passed; local four-language routing/refinement evaluation passed 25/28 assertions with three remaining failures, not answer-accuracy certification. No paid model calls. Owner's journey-first proposal supersedes making the open loop the default: begin with a small licensed InfoFinland corpus and reviewed moving-to-Finland journey, preserve controlled database tools and bounded fallback. See BRAIN_OFFICIAL_WEB review for limits, evidence and verified source terms.


## 17 October 2026 — moving-to-Finland local journey

InfoFinland-attributed, four-language reviewed checklist added before AI routing for local admins only. Nordic, EU, other and unsure branches; online/documents follow-ups; source-review expiry. No AI calls for this journey. 287 unit tests, scoped lint and typecheck passed; all 16 source links reachable. Local HTTP 200; interactive browser review blocked by internal error-tab URL policy and remains pending. Not merged/deployed. See reviews/BRAIN_MOVING_JOURNEY.md.


## 17 October 2026 — general guidance routing, local review

Removed blanket personal-eligibility refusal; introduced grounded follow-up questions, multilingual language checks, mixed-source narration and evidence-preserving fallback. 290 unit tests, typecheck and scoped lint passed; final local routing 20/20. Narration fixtures tested in all four languages. Real YEL search reaches ETK but returns introductory quotation rather than a complete answer: retrieval remains incomplete. No merge, deployment or hosted-model spending. See reviews/BRAIN_GUIDANCE_ROUTING.md.

## 17 October 2026 — evidence-to-answer correction, local review

Official accordion/section extraction, fixed passage references, bounded narrated-answer correction, locale-aware numeric checks and explicit verification failure replace the misleading introductory-quote fallback. 294 unit tests and 20 adversarial checks pass. Real local-model multilingual quality does not: English/Finnish follow-ups and complex YEL answers remain blocked by incomplete generation and faulty model verification. No merge, deployment or hosted-model spending. See reviews/BRAIN_EVIDENCE_ANSWERS.md for honest evidence and remaining release gates.

## 17 October 2026 — source policy and failure messages

Quote-only sources now retain original excerpts and attribution without entering generation; mixed-source citations stay aligned. Missing evidence, passage extraction, policy, generation and validation outcomes have separate four-language messaging. 296 unit tests, 40 source-policy contract checks and 20 adversarial checks passed. Real local-model follow-ups: Swedish/Russian narrated; English/Finnish correctly show validation failure with sources, not a false no-source message. No merge/deploy or paid AI calls. See reviews/BRAIN_SOURCE_POLICY.md; broader model reliability remains unresolved.

## 17 October 2026 — secondary-source local pilot and follow-up checks

Added separately labelled secondary-source policy: Wikipedia background adaptation with CC BY-SA attribution; Yle/Red Cross link-only. Official requirements still use official evidence; existing bounded search/read budget remains. 298 unit tests and 76 contract/adversarial checks passed. Shorter model prompts improve the original four-language follow-up, but a varied Finnish paraphrase still fails validation and remains a release blocker. Not merged/deployed. See reviews/BRAIN_SECONDARY_SOURCES.md for exact limitations and source terms.


### ID-card retrieval diagnosis — 2026-10-17 (local only)
Exact question reproduced against local Ollama, Serper and Cloudflare. Police page reads fail WEB_ROBOTS; this does not establish whether robots explicitly disallows or its retrieval fails. Prior authority filter discarded Suomi.fi. Retrieval now allows that approved alternative on its second attempt, preserves one of three total reads for it, and keeps failed-page links with accurate localized access/passage messages. Real Suomi.fi page was fetched, but exposed shortened content and no qualifying application passage. A complete narrated ID-card checklist is therefore NOT verified/fixed yet. No bypass of access rules; no production change. All 300 unit tests pass; typecheck and scoped lint passed. Four-language fallback assertions cover access failures. Captured local trace: artifacts/brain-id-after.log. Further work: obtain complete permitted guidance and validate final answer, rather than turn incomplete evidence into instructions.


### Cloud crawl-delay/rendering — 2026-10-18
Implemented locally with shared request reservations and bounded same-origin script rendering. Hosted tests reach Police but receive a source 403 challenge; Kela and Suomi.fi load, latter still shortened. Eight real local-model turns in four languages produced two narrated responses and six validation fallbacks; not production ready. See [review](reviews/BRAIN_CLOUD_RENDERING.md). No merge or production changes.


### Saved public-source RAG — 2026-10-18
Local pgvector storage now holds extracted source text and embeddings, with one current copy per URL, on-demand refresh and last-good-copy preservation. Actual four-language planned queries retrieved the captured Kela page; direct Swedish alias remains a recall limitation. Local storage/failure checks and 306 unit tests passed. Existing narration and cloud-source access issues remain separate. See [review](reviews/BRAIN_SAVED_SOURCES.md). No merge or production changes.


### Dual-query saved-source retrieval — 2026-10-18
Original plus Finnish queries now retrieve and deduplicate actual vector-indexed passages, preserving source-version checks and bounded reads. Local checks: 312 unit tests, TypeScript, scoped lint, HTTP 200. Twelve local-model turns all retrieved saved evidence; nine narrated and three failed validation. Manual translation/meaning issues remain, so this is not merge-ready and not a factual-accuracy pass. No paid calls or merge. See [review](reviews/BRAIN_DUAL_QUERY_RETRIEVAL.md).


### Larger local model comparison — 2026-10-18
User-approved Qwen 9B Q4 download/test completed locally, without paid AI calls. Same saved-source set: 10/12 narrated versus latest 4B 11/12; manual translation errors still accepted by model validator. Keep 4B default, admin-only draft and unmerged. 317 units, types, scoped lint and safety contracts pass; answer-quality gate remains failed. See [comparison](reviews/BRAIN_LARGER_LOCAL_MODEL.md).


### Pipeline guards and follow-ups — 2026-10-18
Local-only improvements preserve recognized translation identifiers, prevent stale agency filters on topic changes and reject conflicting translated service queries. 323 unit tests; types/lint pass. Actual local-model routing/retrieval: 12/12 varied turns across four languages. Separate narration: 9/12 rendered, with three validation fallbacks and remaining wording/meaning limitations. Local review available; no merge or paid-model calls. See [review](reviews/BRAIN_PIPELINE_GUARDS.md).


### Generic narration repair — 2026-10-18
Language-neutral bounded draft repair and isolated translation recovery added without weakening source checks. Original failed scenarios have successful reruns; final alternate-wording set narrates 11/12, with one Swedish safe fallback. 323 unit tests, typecheck, lint and adversarial repair contracts pass. No paid calls or merge. Selected reply language remains separate from Finnish retrieval; automatic question-language switching is outstanding. See [review](reviews/BRAIN_NARRATION_REPAIR.md).


### Intent routing correction — 2026-10-18
Shared intent-based tool descriptions distinguish guidance/access to help from diagnosis and statistics. Unsupported web requests no longer fall through to the statistics agent. Eight urgent-care first-tool decisions and 24 varied multilingual routing checks passed locally; 323 unit tests, types and lint pass. No hardcoded answers, paid calls, merge or production change. Final answer accuracy remains separate. See [review](reviews/BRAIN_INTENT_ROUTING.md).


### Mixed-source narration — 18 October 2026
Local narrator now combines permitted official and non-official context with explicit labels, source-purpose checks and cited-only source counts. 327 units, types, scoped lint and adversarial contracts pass. Twelve local-model fixture turns expose remaining Finnish/Swedish wording and follow-up relevance issues; not a full accuracy pass or production-ready. No paid calls or merge. Database-plus-web single-answer synthesis remains outstanding. See [review](reviews/BRAIN_MIXED_SOURCES.md).


### Unified evidence answers and natural presentation — 18 October 2026
Shared database/web writer and structured prose/steps/tables implemented locally. Ordinary multilingual questions now exercise model-selected presentation without format hints. 331 units, TypeScript, scoped lint and source/budget contracts pass. Actual local-model review still exposes irrelevant follow-up content, literal wording and incorrect partial/fallback decisions; not merge-ready. See [review](reviews/BRAIN_UNIFIED_ANSWERS.md). No paid calls or production changes.

### Unified answer repair review — 18 October 2026
Candidate-only validation now checks support, relevance, wording and coverage separately. Twelve local 4B turns produced nine answers and three fallbacks; manual review still found unsupported availability claims and a Russian meaning reversal accepted by the model checker. Quality gate remains failed. Reasoning experiments exhausted bounded output and were removed; app/hosted models unchanged. No paid calls or merge. See [review](reviews/BRAIN_UNIFIED_ANSWERS.md).

### Main navigation — 18 October 2026
Local header now exposes Search, Find services and Statistics in that order, using existing translations in all four languages. Services removed from Explore Finland; statistics subpages retain the active Statistics tab. Mobile navigation can wrap with responsive gaps. 331 unit tests, TypeScript and scoped lint pass. Browser visual verification remains outstanding due to the previously reported local-URL tool restriction. No merge or deployment.


### Standalone services layout — 18 October 2026
National service filters now fill the shared content width with labelled field groups, three/two/one responsive columns and existing theme colours. Results retain bounded pagination and a responsive card grid. TypeScript and scoped lint pass; browser visual review remains outstanding. Local only; no merge.


### Remove free-text journey interception — 18 October 2026
Removed the keyword-triggered moving checklist from the search API before model routing. It incorrectly matched requests for migration rankings. Reviewed journey content remains in the repository but is not an automatic response to chat text. A regression guards the route against reintroducing this bypass. Nationwide top-country migration ranking is not yet supported by the current municipality/country read contract; this change does not claim that capability. Local only.



### 2026-10-18 — Local migration rankings and SQL examples
Nationwide rankings and four executable aliased query examples added for review. 334 unit tests, local SQL execution, and twelve four-language model turns passed. See docs/reviews/BRAIN_MIGRATION_SQL_EXAMPLES.md for scope and remaining limitations. Not merged/deployed; existing vector index refresh outstanding.


### 2026-10-18 — Vector refresh and context-use verification
Local catalogue index refreshed (12 documents / 45 unique chunks), admin metadata refreshed, context delivery and duplicate chunk issues fixed. Retrieval 32/32; unit tests 335 passed. Real local-model conversations 16/20 passed; English/Swedish migration follow-ups remain failing. Not ready to merge. See docs/reviews/BRAIN_VECTOR_REFRESH.md.

### 2026-10-18 — Progressive chat activity feed
Replaced the all-at-once horizontal progress checklist with a compact vertical feed driven by actual progress events. Future stages stay hidden; consecutive duplicate events are ignored; completed stages use muted checkmarks and the active stage has a spinner. Feed resets between requests and on completion/failure. Uses existing four-language labels and theme colors, with reduced-motion and screen-reader support. Local lint/type checks and stream tests passed. Visual browser verification remains outstanding; no merge/deployment.


### 2026-10-18 — Facility coverage and immediate chat submission
Facility counts now have explicit combined-research intent and non-exhaustive directory metadata. 12/12 routing cases used both sources, but category/place and narration failures remain: see docs/reviews/BRAIN_FACILITY_COUNTS.md. Not ready to merge.
Chat now immediately clears the composer and displays the submitted question while processing, with timestamp/copy actions; success replaces the pending bubble with the completed exchange, and failed questions remain visible. Local lint/type checks passed; visual browser verification outstanding. No merge/deployment.

### 2026-10-18 — Exact hospital request failure investigation
Retried `how many hospitals in jyvaskyla` through the local search pipeline with the server's 25-second deadline. The reported generic error did not reproduce: first run returned the inventory-coverage response in 18.9 seconds. Removed a redundant database/model round after web evidence is absent; repeat returned the same honest coverage result in 5.1 seconds (cache conditions may also affect timing). Added distinct timeout messages in all four languages; manual cancellation remains distinct. No claim that the original failure is conclusively diagnosed. Actual hospital inventory coverage is still unresolved. Local lint/type and targeted stream/facility-plan tests passed; no merge/deployment.

## Finland-only Overpass pilot — 18 October 2026

Owner authorized local import and Brain facility integration. Dedicated localhost-only, resource-capped container is importing Finland. Controlled municipality/category queries, community-source attribution, mapped-object counts and unknown ownership handling implemented. Local four-language routing and safety fixtures tested; real-data and narration validation still pending import. See [pilot review](reviews/BRAIN_OVERPASS_LOCAL.md). No production changes or merge.


### Overpass pilot validation outcome — 18 October 2026

Finland import complete; localhost API and 12 actual municipality/category queries pass, including after restart. Index ~7.9 GiB; bounded Brain reader and OSM attribution implemented. 16/16 four-language routing cases and 342 unit tests pass. Actual 4B/9B narration review still fails (incorrect wording/counts or fallback), so BRAIN_OVERPASS_ENABLED stays off. No merge, paid AI or production changes. See the updated [review](reviews/BRAIN_OVERPASS_LOCAL.md).


### Narration correction gate — 18 October 2026
Generic writer/context/validation fixes implemented; no hardcoded answers or paid calls. 344 unit and 20 writer contract checks pass, typecheck passes, lint has two generated-file warnings. Actual four-language local narration review still fails on semantic/wording issues, including Finnish and Swedish. Overpass chat enablement remains off. See reviews/BRAIN_OVERPASS_LOCAL.md; no merge or production change.


### Place-map research and narration follow-up — 18 October 2026
Documented sourced map/card architecture and no-key Google Maps links in reviews/BRAIN_PLACE_MAPS.md. No map UI, paid tiles, hosting or deployment enabled. Shortened mapped-data narration policy and added terminology/style guidance for four languages. Verification schema now separates valid and rejected outcomes structurally, while runtime citation/number/semantic checks remain. Eight saved-source narration cases (hospital counts, then municipality/category changes to libraries) were reviewed using local 9B. Outputs are faster and more concise but Finnish grammar and mapped-object versus facility wording still fail human review. Overpass enablement remains off. 344 unit tests and 20 writer contract cases pass; typecheck passed; lint has two generated-file warnings, no errors.


### Chat timing, configurable deadline and mobile history — 24 October 2026

Implemented locally: 120-second default with admin configuration, elapsed-aware client/server deadline, muted round save switch, text-only Ask and mobile history below the visible header. Added privacy-safe stage timing and removed six duplicate publication reads within the same validated transaction; distinct pipeline safeguards remain intact. Read-only production evidence shows a 55-second narration failure with 1.2 seconds CPU, while one bounded retrieval probe took 0.69 seconds; full provider timing remains unmeasured. 636 unit/DOM tests, TypeScript and disposable database controls passed; lint has two existing generated warnings. Browser component fixtures checked. No paid calls, production mutation, merge or deployment; ingestion remains paused and public chat off. See [review](reviews/BRAIN_CHAT_LATENCY.md) for limitations and owner-review evidence.


### Active header navigation — 24 October 2026

Local header now uses a filled current-page tab in both themes, equal-width mobile navigation and responsive tablet/phone rows. Active-page semantics and keyboard focus retained; trailing slash normalized. Actual navigation component previews checked in four languages at mobile/tablet/desktop widths; TypeScript and focused lint pass. No AI pipeline change, merge or deployment. See the header follow-up in reviews/BRAIN_CHAT_LATENCY.md.
## Critical answer diagnostics follow-up — 6 November 2026

Owner-approved PR140/141 are merged and deployed at main36d855/version15113. The fresh private V7 current-chat test completed in56.771 seconds with three Kela citations; all four required facts appeared in quotations, but the independent blinded judge marked the excerpt-only answer PARTIAL_FAIL. Delivery/accounting/source/access checks passed. The Agent arm was never admitted: its final fresh receipt arrived9.742 seconds after the original prior's100-second operational headroom cutoff. The session is stopped, its hold and all older records remain preserved, and private starts/public chat are off; admin chat remains enabled and Migri remains paused. This is not a completed A/B comparison or Agent promotion.

The one bounded post-stop diagnostic read confirmed accepted card-ID and public-care passage identities, then global logging exhaustion before writer/verifier records. Their absence does not identify the actual fallback cause. A focused follow-up reserves critical outcomes inside the unchanged32KiB/64-event limits and records closed failure phases without private prose or changing answer behavior. Focused checks pass; full native and Linux preview checks and new owner review are separate pending gates. See [scope, safeguards and validation](reviews/BRAIN_ANSWER_CRITICAL_DIAGNOSTICS_20261106.md).

Release follow-up: owner-approved PR142/143 merged and deployed on 6 November at 13:13 UTC, main3e7a2a23/version1aac4ad2. The exact release passed 966 tests, full Linux lint/typecheck and Worker build. Independent 13:16 verification confirmed public chat and saved live mode off, admin chat on. The separate request-packing candidate below remains pending review and release; this diagnostic deployment is not a new live answer-quality result.

## Evidence request packing — 6 November 2026

Implemented for review on a separate clean branch: the writer/verifier now preflight the actual serialized model request and can share byte-identical evidence text without merging packet IDs, source provenance or need ownership. An offline released-versus-candidate witness reproduces a fitting writer followed by an oversized verifier and confirms the candidate returns the checked fake answer within unchanged request/call limits. Irreducible oversized input still returns an honest bounded fallback. Nine focused regressions and 21 related existing checks pass; full typed lint/typecheck, full suite and Linux packaging remain separate gates. The stopped V7 failure's cause and live model quality remain unproved. No provider, ledger, production or public-enable action occurred. See [request-packing evidence and limitations](reviews/BRAIN_EVIDENCE_REQUEST_PACKING_20261106.md).
