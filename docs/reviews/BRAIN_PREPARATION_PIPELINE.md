# Resumable Brain preparation — local review

Implemented 23 October 2026 on `codex/brain-foundation`. This is a separate, explicitly invoked preparation job, not a build hook, crawler, production importer or chat activation switch. Ingestion and evaluation automations remain paused. Existing local chat settings and the criteria prototype flag are unchanged.

## What it prepares

`npm run brain:prepare` accepts a verified portable v3 **full** corpus profile and a unique run name. It creates a new isolated local PostgreSQL database, applies the repository's Prisma migrations, and checks the exact public corpus schema contract before importing data. No production URL or existing application database can be selected as the destination.

The job then:

1. Imports the public corpus, published PTV entities, original descriptions/chunks, source-selection decisions and crawl provenance. It excludes accounts, chats, credentials, browser spending ledgers and enabled crawler state through the existing export allowlist.
2. Checks exact input dataset counts and ordered content digests, complete text/chunk integrity and current reviewed source-use policy. The PTV publication pointer remains hidden while the candidate is incomplete.
3. Publishes the reviewed schema catalogue and semantic definitions into the candidate. The schema inventory is derived from the generated Prisma client; descriptions, units, approved measures and reader bindings still come from reviewed code. This does not automatically authorize new database fields or invent new capabilities.
4. Materializes missing PTV descriptions from the **saved** published public entity payloads. Existing descriptions keep their identity, including when re-embedding. Extraction failures remain held with their reason; held records are not made searchable. No PTV API or website fetch occurs.
5. Reuses compatible ready vectors, or re-embeds candidate web/PTV text with local Ollama. Missing vectors for newly materialized descriptions are embedded in bounded batches. Model revision, vector dimensions and input bounds are checked; source text, publication dates, fetch dates and fingerprints are preserved.
6. Builds the existing reviewed method-card RAG index inside the run directory. This is separate from the database's PTV/web indexes. The current app's live index file is not replaced.
7. Verifies original content invariants, generated text indexes, vector/index integrity, held coverage and absence of users, spending rows and enabled crawlers. Only then is the isolated PTV candidate pointer published and `prepared-for-local-review` recorded. This status is not answer-quality certification or production approval.

Preparation is model-assisted only for embeddings. It contains no factual answer templates, persona matching, generated SQL, model-generated metadata or loosened source checks.

## Resume and failure behavior

Use the same run name and archive to resume. Each archive part and its checkpoint commit in the **same database transaction**. A failure before commit leaves neither; a failure after commit leaves both, so the next invocation skips the completed part. Document embeddings and their completion checkpoints likewise commit together. Verification, PTV materialization cursors and individual method-card vectors are checkpointed.

The run is bound to the archive manifest hash, code/schema digest, embedding space, mode and randomly allocated destination. Any change requires a new run; it cannot silently mix snapshots or model revisions. The archive's parts are checked again on resume. A prepared method-card artifact has its own checksum and cannot be silently replaced.

A session advisory lock prevents simultaneous preparation runners against the same local source. The shared persona-review lock also prevents starting alongside the evaluator. Process death releases the database lock; a leftover file lock must be inspected against actual processes before removal. Do not start another evaluator/indexer or use local chat for model work during preparation. The job does not change the owner's chat settings to enforce this.

Database ownership is recorded using a preparation-specific database comment and a bound metadata record. Interrupted Prisma application can be retried only for that owned candidate. A rare crash between database creation and ownership marking leaves an unmarked database; the job fails closed and retains it for manual inspection. It never adopts arbitrary existing databases or deletes failed candidates.

Default work is bounded to 250 units per invocation (an archive part, verification stage, service, document or card); `--max-units` accepts 1–250. A pass has a 30-minute work deadline, bounded provider calls and a five-GiB free-space reserve plus batch headroom. Large verification transactions restart that verification stage after interruption. Expensive work belongs in a separate resumable job, never every app build or user request.

## Commands

Run from the Brain review worktree with the existing local database and pinned Ollama embedding configuration:

```powershell
npm run brain:prepare -- --run=local-release-candidate --archive="<verified-export-root>/full" --mode=reuse --max-units=250
```

Repeat the same command while the report says `paused-at-batch-boundary`. `--mode=reembed` regenerates embeddings from saved text in a new candidate without scraping. A changed mode needs a new run name. `reuse` rejects an incompatible stored embedding space instead of pretending it can reuse it.

Run artifacts are under `artifacts/brain-preparation/<run>/`: immutable `binding.json`, migration diagnostics, progress/final `report.json`, `brain-rag-index.json` and any failure diagnostics. Authoritative transactional checkpoints and imported crawl provenance live in that candidate's `AppMetadata`, not the application database. No connection string is written to the descriptor/report. Failed runs and input archives are retained.

Reproduce the bounded saved-data rehearsal:

```powershell
npm run brain:prepare:review
npm run brain:prepare:review -- --reuse
```

These commands intentionally exercise failures before/after commit, a duplicate runner, changed resume options, a corrupted generated index, held descriptions, fresh local embeddings/reuse, and four-language hybrid service/contact follow-ups. They create new small candidate databases and retain evidence. They do not execute the full production-scale import.

## Limits before a production release

- Only the local adapter is enabled. Remote targets, production activation, hosted model spending and automatic schedules remain unavailable. A production destination/least-privilege-role adapter, activation/rollback procedure and separately approved credentials still need a reviewed implementation.
- This version consumes full profiles (including preserved source vectors). It can re-embed their saved text locally. It deliberately rejects text-only profiles; a text-only staging path and provider-specific vector schema changes are still needed for a different-dimensional production model such as a future Gemini integration. Re-scraping is not required for that work.
- Statistics are already in the destination production database in the proposed release design. This public corpus archive does not contain statistics, accounts or the whole application database. The isolated sample therefore does not certify production statistical coverage or numerical answers.
- Source refresh remains a separate operation. A new source snapshot uses a new candidate/run; unchanged vectors may be reused. No ingestion or production refresh schedule was enabled by this change.
- Exact schema matching remains enforced. An older archive made before an index/schema migration may require a fresh consistent export or an explicitly reviewed migration path; do not edit its manifest or relax the check to force a restore.
- The saved web/PTV corpus currently has no Russian-labelled source documents. Russian queries can retrieve other languages with source language preserved. Four query languages are not proof of four source languages or native fluency.
- The existing Brain source-role, follow-up and narration defects remain those documented in `BRAIN_SOURCE_FOLLOWUP_REVIEW.md`. Preparing data does not fix those defects or make the chat release-ready.

## Verification evidence

See the retained `artifacts/brain-preparation-review-latest.json` and each run's `review.json`. The fixture is selected from the real saved corpus using read-only snapshot queries; it includes useful Espoo pages and PTV services/contacts, not newly fetched material. It intentionally omits one service's existing descriptions from the input sample to prove they can be rebuilt from the saved PTV payloads. It also retains a real held description.

Four-language checks exercise the existing hybrid service reader, exact source identity and deterministic contact follow-up resolution using local query embeddings. Saved-title vector checks are index continuity smoke tests, not a broad relevance benchmark. There is no new LLM narration or medical/legal accuracy claim. The source database counts remain 19,604 web pages and 40,702 PTV descriptions before and after rehearsal.

Owner review is required before merging or implementing/activating a production adapter. No production connection, merge or deployment occurred.

### Final measured results

- Fourteen focused preparation/archive tests pass; full TypeScript check and scoped lint pass.
- Final reuse run: `review-4398be40`, 23 October 17:05 UTC. Seven existing documents reused vectors; five missing descriptions were derived from saved entities and embedded locally.
- Final re-embedding run: `review-90c4a1f7`, 23 October 17:07 UTC. Twelve searchable web/PTV documents were embedded locally. Both runs used the same candidate code digest `0f3212d2a80d7652bdc4e2f27331aa2a0dc907fb8e56ab5531b1298fd61f64e6`.
- Each input sample contained 82 public PTV entity records, three Espoo web pages/six chunks, five PTV descriptions/eight original chunks, and three source decisions/provenance records. Five additional descriptions were derived from the saved PTV records. Final PTV coverage: EN three ready, FI four ready, SV two ready plus one held. Forty-five reviewed method-card chunks were indexed.
- Each final run passed all six lifecycle checks in its report: before-commit rollback, after-commit resume, duplicate-run rejection, idempotent completed rerun, held-description preservation and corrupt-index rejection. Changed mode was also rejected before resuming.
- Each final run passed four multilingual service queries and four resolved contact follow-ups, with exact public service identity/citation retained. The selected library's original evidence is Finnish for all four queries; fallback is recorded rather than relabelled. This is one translated service scenario, not eight independent semantic questions.
- Original source counts before/after both runs: 19,604 web pages and 40,702 PTV descriptions. All writes went to fresh isolated candidate databases/artifacts. No accounts, browser budget entries or enabled crawlers exist in the candidates.
- Approximately 10.8 GiB remained free after rehearsals, above the five-GiB reserve. The full 5.3-GB local application database was not duplicated. No assertion of full-scale throughput or full production corpus migration is made.
- An initial sample-selection failure assumed Russian-labelled saved pages existed. It failed before candidate preparation. Inspection showed none; the fixture and coverage report were corrected without changing extraction/retrieval checks. Early rehearsal artifacts remain retained. `last-error.json` in final runs contains intentional fault-injection failures; `report.json` and `review.json` record their subsequent successful completion.

The automatic pipeline stops at data preparation for local review. Runtime publication to the existing app, production destination/role provisioning, Gemini integration, production re-embedding and release-level answer evaluation remain separate reviewed steps. Existing answer-quality failures have not been resolved or waived by these storage/index tests.
