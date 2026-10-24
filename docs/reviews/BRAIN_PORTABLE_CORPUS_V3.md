# Portable public corpus v3 — local review

Status: full/text snapshots verified; complete local restore and four-language retrieval/contact-follow-up checks passed. No production transfer is authorized by this report.

## Scope

The archive contains saved BrainWebSource/BrainWebChunk records, the current published national PTV catalogue and build identity, its public PtvEntity service/provider/channel/relationship records, BrainPtvDocument/BrainPtvChunk text and vector state, selection decisions and saved-page provenance. PTV descriptions alone are insufficient for structured contacts: the public directory records are included so those joins can work after restoration. Accounts, chats, credentials, browser spending ledgers, active crawler flags/leases and transient PTV change-feed state are excluded. This is a public corpus export, not a backup of the whole application or statistics database.

Original URLs, text/sections, source languages, publisher IDs, publication values, snapshot dates, fetched/checked dates, HTTP validators, sitemap hints, fingerprints, held/pending states and exact embedding-space revisions are preserved. Unknown dates or permissions remain unknown. Web reuse policy at export is captured and rechecked by the verifier; neither the archive nor its timestamp grants permission or refreshes source content. Production still requires current source-use/freshness review.

## Consistency, bounds and safety

scripts/brain-corpus-export.ts takes one REPEATABLE READ, READ ONLY snapshot. Ingestion may continue; an atomic PTV document/vector update is either fully in that snapshot or absent from it. Progress after snapshotAt is deliberately not included. Refresh this export after ingestion ends before transferring the final corpus.

Each profile is split into gzip JSONL parts of at most 8 MiB raw, with at most 2 MiB per record. Parts are assigned to volumes capped at 1 GiB raw, at most 16 volumes per profile. This replaces the previous monolithic whole-corpus 1-GiB design without removing bounded parts, gzip expansion checks, time limits or the 5-GiB free-space reserve. Export and restore each have a 30-minute work bound. Database reads use a cursor fetching ten rows at a time, from explicit table/column projections. Request-facing database timeouts are unchanged.

Both compressed and uncompressed SHA-256 hashes, row counts and ordered dataset digests are checked. Original complete text is checked against chunk text; missing chunks, vectors, language mismatches and held-document chunks fail. The full and text-only profiles come from the same snapshot. No completed root READY.json is written until both profiles verify. Partial directories without that marker must not be described as completed exports. The original v2 exporter and its safety bound remain unchanged.

## Local restore

scripts/brain-corpus-restore-local.ts accepts a verified full-profile directory, generates a new suomihaku_test_<random> database on the same validated LOCAL host, and applies Prisma migrations. It cannot accept an arbitrary target database, overwrite the running database or connect to production. The exact physical corpus schema contract (types, generated expressions, constraints, indexes, service views and vector extension version) must match. Migration-history fingerprints are also retained and differences reported. Inserts are restricted to the fixed public table/column list; generated full-text fields rebuild from original text. Catalogue publication waits until exact dataset hashes and integrity checks pass in the isolated database. Saved-page crawl provenance is retained in a separate corpus_restore.provenance audit table; no crawler is enabled.

The successful restored database is kept for local review. Failed rehearsals remain isolated and are reported, never silently promoted. The verified archive is portable data; production restore tooling and approval remain separate. No production import is performed by these scripts.

The text profile intentionally omits vectors, retains every original text record and its old space metadata, and is rejected by the full restore command. A future embedding model can consume these texts without scraping. Re-embedding must create a separate model-specific index, validate dimensions/revision/quality, and only then activate it. The text profile is not falsely labelled a ready vector database.

## Commands

Run from the review repository with existing local configuration and chat disabled:

    node --conditions=react-server --import tsx scripts/brain-corpus-export.ts
    node --conditions=react-server --import tsx scripts/brain-corpus-restore-local.ts <export-root>/full
    node --conditions=react-server --import tsx scripts/brain-corpus-restore-review.ts

Reports: artifacts/corpus-export-latest.json, corpus-restore-latest.json and corpus-restore-retrieval.json. The last command verifies hybrid retrieval, exact cited service identity and resolved contact follow-ups in Finnish, Swedish, English and Russian against the restored database using local embeddings. It is not a final narration or production readiness certification.

## Initial validation

Nine focused archive tests pass, including exact schema-contract mismatch rejection: four-language text round trip, text-only vector exclusion, explicit public projections, canonical hashing, malformed vectors, unexpected columns, unapproved sources, checksum corruption, path traversal, duplicate/unknown datasets and compressed expansion bounds. TypeScript and scoped lint pass after test-only annotations were corrected. Actual corpus and restore results are recorded below.
## Schema-history diagnosis

The first attempted restore used a database-name prefix outside the existing local allowlist and was rejected before creating any database. The rehearsal now uses the already-supported random suomihaku_test_<32 hex> pattern; the local target guard is unchanged.

The next fresh migrated database exposed historical migration checksum differences in the development source (34 migrations on both sides, 11 checksum differences, several explained by CRLF/LF). No migration history was edited or marked resolved. A separate read-only schema comparison proved exact equality for the public corpus: 83 columns including types/defaults/generated expressions, 22 constraints, 29 indexes, five service/search views and the vector extension version. Evidence: artifacts/corpus-schema-diagnostic.json and corpus-contract-diagnostic.json.

The portable contract now records and strictly checks that actual schema, while retaining the old migration-history fingerprint and reporting its difference. Any changed constraint, index, vector dimension, generated expression or service view rejects restore. The archive's data parts were unchanged; the contract was attached only after confirming unchanged source migration history and equality between the current source and fresh target schema. Future exports capture the contract inside their read-only snapshot. Historical development migration drift remains documented for production review; it is not silently repaired by data transfer.

## Verified archive snapshot

Snapshot: 2026-10-21T03:14:05.315Z. Root: artifacts/corpus-v3-2026-10-21T03-14-05-288Z-68f11c8d. Both profiles verified, with root READY.json.

- 14,960 saved web sources and 114,480 original web chunks.
- 40,702 PTV description records and 94,934 original description chunks, including retained held/pending states.
- 281,665 public PTV directory records plus catalogue/build identity, so provider/channel/contact joins can be restored.
- 115,520 source-selection decisions and 14,958 saved-page provenance records. Two saved web sources have no matching crawler node; provenance is not fabricated.
- Full profile: 320 parts, 2,639,913,777 raw bytes, 888,972,309 compressed bytes, spread over bounded volumes.
- Text profile: 115 parts, 927,543,893 raw bytes, 193,765,066 compressed bytes; vectors omitted and re-embedding required before vector activation.

This is a verified point-in-time export while ingestion continues, not the final completed ingestion corpus. The completed rehearsal results follow below.

## Completed local restore rehearsal

Restored successfully into the separate local database suomihaku_test_f79f35bad0064f5b98c1e9a022e4cfa7. All nine datasets (677,221 exported rows) matched their exact ordered content digests after restoration, with original text/chunk integrity checks passing again. Generated full-text columns rebuilt without missing values, vector nearest-neighbour smoke test returned distance zero, and the restored database contains zero accounts, browser budget rows or enabled crawlers. The corpus schema contract matches exactly; historical migration checksum differences remain explicitly reported. No source database or migration history was overwritten.

Actual restored-snapshot checks passed for Finnish, Swedish, English and Russian questions, plus each language's resolved contact follow-up: correct municipal library service ID, canonical public source URL, original source language and structured contacts. These four scenarios establish restored retrieval/contact continuity, not exhaustive service accuracy or final AI narration. See artifacts/corpus-restore-retrieval.json.

Evidence: full/restore-report.json inside the archive; artifacts/corpus-restore-latest.json; corpus-restore-retrieval.json; corpus-unit-final.log (9/9); corpus-types-final.log and corpus-lint-final.log (both clean). The public schema is created through all 34 Prisma migrations in a fresh local database. The failed empty schema-history rehearsal database is retained separately for diagnosis; it was never connected to the app.

Both archive profiles are available for review now. Original source text is sufficient for future re-embedding without another scrape; full vectors can only be reused with their exact model/revision/space. This snapshot contains 28,000 ready PTV descriptions, 12,689 pending and 13 held at snapshot time. These states were preserved in the restored copy even though the live local indexer continued advancing.

At the final 03:39Z check, the original PTV pass remained active with one child and no new errors: 140 complete batches plus the initial pilot mean 35,500 completed descriptions; 5,189 pending and 13 held at that whole-batch boundary. Actual chat API still returned 404. Shared browser usage remained 12,164,740 / 28,800,000 ms (about 3h23m of eight hours); export, restore and retrieval checks used no browser calls or hosted models. Free disk exceeded 23 GiB; the 5-GiB reserve remains enforced. Suomi.fi should resume under its reviewed queue/collection safeguards after the current PTV pass finishes.

Before production: owner review, source-use/freshness review, destination schema/embedding compatibility and a new final snapshot after the remaining ingestion are required. This rehearsal does not certify production readiness or completion of held/deferred source work. No merge, production import or deployment occurred.
