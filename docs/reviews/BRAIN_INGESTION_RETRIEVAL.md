# Multilingual retrieval and complete long-page extraction — local review

19 October 2026. Local branch `codex/brain-foundation`; no merge, production import or paid language-model calls.

## What changed

Saved-source retrieval searches the original, resolved English and Finnish query variants (deduplicated). Document-level reciprocal-rank fusion avoids long pages monopolising the candidate pool. A bounded local-model selection step checks subject, audience, geography and direction, returning only validated candidate IDs. Source rights, freshness, embedding-space identity and final answer evidence checks still apply. Translated page titles are no longer rejected by an English-only keyword filter after semantic retrieval.

The long-page extractor keeps complete sections, short conditions, lists, accordion headings and simple table captions/column labels. Vector chunks repeat their heading and split by UTF-8 byte size without truncating the underlying section. Limits remain explicit: 2 MB HTML, 128 KB extracted text, 96 chunks and 256 sections. Unsupported complex tables, incomplete pages and challenge pages fail visibly. They do not replace a last-good copy. All 13 earlier length/chunk failures passed extraction-only checks; these pages were subsequently indexed.

Extraction version `strict-sections-v4` is part of the content fingerprint. Older copies are fetched without conditional headers, so a 304 cannot leave the old extraction indefinitely. Existing ingestion-queue copies were marked due for refresh. Public-only exports now use bounded, checksummed gzip parts and a final manifest, allowing the growing corpus to be transferred later without exporting accounts, chat histories or credentials.

## Measured checkpoint before resumed ingestion

- 391 saved pages, 3,159 vector chunks, 16.66 MiB source/vector tables including indexes; whole local database about 2.59 GiB.
- 24/24 retrieval cases returned the expected page or a manually checked equivalent passage; 20/24 matched the original exact URL. Six topics in English, Finnish, Swedish and Russian. Equivalent move-notification pages are accepted only when the retrieved passage contains the notification instruction, not merely a related title.
- Retrieval p95 5.572 seconds using the local 9B model. This includes retrieval/ranking, not complete answer generation. Cold starts can take longer.
- Four unsupported-geography probes returned no sources in all four languages.
- 12/12 actual local-model follow-up retrieval turns passed on the expanded corpus (three turns in each language, including a topic change and an indirect decision reference). The harness includes previous user turns, not generated assistant answers, and does not score narrated replies. Evidence: `artifacts/ingestion-followup-review.json`.
- 377 offline unit tests passed, including long-page preservation across all four scripts, source-ID validation and unchanged spending controls. TypeScript and scoped lint passed after correcting the runner lint finding. Disposable database integration and the four-language admin browser review passed in this work session.
- No duplicate content fingerprints or saved source without chunks at the checkpoint.
- The shared browser ledger accounts for 1,212.698 seconds (20.21 minutes, 0.337 hours), including the conservative prior-usage baseline, against the unchanged eight-hour cycle limit. This is accounted/reserved usage, not an invoice. Other account consumers still require reconciliation.

## Resumed ingestion and remaining limits

The local bounded pass starts with quality checks and repeats them after every batch of at most 250 queue attempts. It stops on a failed quality check, spending denial, repeated content failure for that source, the storage checkpoint or a bounded run duration. No recurring schedule or production job was enabled. After the repeated 391-page storage/retrieval checkpoint passed, the local cap was raised to 1,000 for the next bounded pass. It also stops below 5 GiB free disk space. This is a staged expansion, not unrestricted full-site crawling. Full-site ingestion is not complete; queued and rejected pages remain visible in the admin screen.

The next bounded pass runs as hidden local process 38476 (process identity is time-specific), with its own wall-time/step limits; no recurring schedule is enabled. It rechecks 24 retrieval cases, four negative probes and 12 follow-up turns. Known incomplete/unsupported pages defer for 24 hours to avoid repeated hourly browser spending. Repeated content/HTTP failures pause that source for the pass while independent sources can continue; budget or quality failures halt the whole pass.

Progress is recorded in `artifacts/ingestion-full-expanded.log`, `ingestion-full-events.jsonl` and `ingestion-full-latest.json`. A failure stops further expansion; it must not be hidden by weakening the fixture. Source discovery does not imply complete website or language coverage. Russian questions currently retrieve across other source languages.

These checks assess retrieval and extraction, not a production-quality score for generated advice. The local model can still choose a weak secondary source, and Finnish query translation is not uniformly fluent. The resolved English variant helps retrieval but is not proof of faithful translation. Earlier answer/narration failures remain separate release gates. The larger model is not a guarantee of correct answers.

## Local runtime and portability

The app now explicitly uses the installed `qwen3.5:9b-q4_K_M` for local chat/ranking. GPU flash attention is disabled and the prompt batch is bounded to 128 after a local GPU allocation failure. EmbeddingGemma remains on CPU; no new hosted model spending is enabled. Windows paging increased during testing, so monitor free disk/RAM during larger runs.

The 391-page snapshot was round-trip verified at `artifacts/ingestion-export-2026-10-19T20-17-58-395Z/manifest.json`: 3,159 chunks, 34,541,516 raw bytes, 13,305,007 compressed bytes across five parts. Preserve its manifest, original source dates and exact embedding revision. A later production importer must recheck policy/freshness and atomically upsert without mixing embedding spaces. This export is not permission to publish.

Review locally: http://127.0.0.1:18790/en/admin/brain/ingestion (also `/fi`, `/sv`, `/ru`; admin sign-in required).

## Post-refresh snapshot

The first resumed batch attempted 173 InfoFinland items: 167 refreshed successfully, one retained its old copy after `SOURCE_UNTRUSTED_TEXT`, and five remained `SOURCE_INCOMPLETE`. The post-refresh checks again passed 24/24 retrieval cases (20 exact-target matches), p95 5.691 seconds, and four negative probes. The corpus contains 391 pages / 3,160 chunks. Table storage including indexes is now 21.07 MiB (including space from replacement writes). The conservative shared browser ledger is 1,512.698 seconds / 25.21 minutes / 0.420 hours out of eight.

Latest paused-corpus export: `artifacts/ingestion-export-2026-10-19T20-31-53-988Z/manifest.json`, 391 pages / 3,160 chunks, 34,608,671 raw bytes and 13,308,080 compressed bytes, five verified parts. It supersedes the earlier snapshot for this local checkpoint; subsequent ingestion progress is recorded separately.
