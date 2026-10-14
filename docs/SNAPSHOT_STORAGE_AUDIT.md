# Snapshot storage audit

Run `npm run data:audit` from a configured local checkout. The command accepts no arguments, requires APP_ENV=local and the existing local database allowlist, and never connects to production. For a saved report use `npx tsx scripts/snapshot-audit.ts > artifacts/snapshot-storage-audit.json` (create the ignored artifacts directory first). No secrets, accounts, sessions or record payloads are included.

The reader uses a repeatable-read, read-only PostgreSQL transaction with a 15-second statement timeout and one-second lock timeout. It reads only snapshot metadata (maximum 5,000; overflow fails rather than returning partial advice) and PostgreSQL storage catalogues. It does not scan millions of observations to count or size individual snapshots. Table byte values are decimal strings to preserve precision; estimated_rows is a planner estimate and -1 means unknown. Total relation size includes indexes and auxiliary storage. Database size is physical local size, not a Neon billed-storage or cost estimate.

## Conservative review policy

- Protect every current publication.
- Protect incomplete statistics captures and all unpublished/failed national PTV builds, including old recoverable captures.
- Per family/catalogue/source mode, protect the two most recent completed noncurrent snapshots at or before the current publication date.
- Protect all recent snapshots (30 days), snapshots newer than the current pointer, and histories without a valid current publication.
- Label remaining completed older history for review only. There is no deletion command or automatic retention schedule.

Thirty days and two rollback snapshots are proposed conservative review defaults, not a legal retention policy or permission to delete. No row counts or savings per snapshot are fabricated. Before any future deletion: verify restore from backup, investigate references and leases, recheck publication pointers under a database fence, preserve required rollback/provenance, and obtain owner approval. A report becomes stale when new imports publish. Current protections do not prove failed captures can safely be discarded.

## Evidence — 14 October 2026

73 unit tests, the complete disposable PostgreSQL integration suite, lint and typecheck passed. New checks cover current/rollback protection, source-mode separation, incomplete/failed captures, date guards, deterministic ordering and real schema/storage queries. Initial integration attempts failed because the new checkout lacked the test-only AUTH_SECRET; the configured run passed. Initial static checks found unawaited test registrations and missing generated Worker types; both were corrected before passing. No hosted or browser test is claimed for this local operations-only command.

Read-only run against the real local database: 2,561,636,019 bytes (2.56 GB decimal), including StatisticObservation 1,636,319,232 bytes and PtvEntity 912,375,808 bytes. 55 snapshots: 50 current, one rollback and four incomplete/recoverable; zero older-history review candidates. This does not describe production or imply the entire database can be reduced to those two tables. No data was deleted, imported or transferred.

This is an independent follow-up to refresh readiness; PR33 remains separately blocked on hosted cron verification. Next steps are a restore-backed retention design and measured public-data caching/crawl efficiency. No paid service is required by this audit.

