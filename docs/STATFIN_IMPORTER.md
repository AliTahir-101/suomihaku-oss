# Live population importer and admin operations
Implemented M2b on 10 October 2026. This increment imports one approved population series and exposes exact stored values in the authenticated admin inspector. Public charts/read API and a hosted scheduler are later work.

## What runs
The catalogue permits only StatFin 11ra, whole-country population on 31 December, area code alue_23_20260101=SSS, measure contentscode=vaerak-vaesto. GET metadata discovers contiguous years from 2020, at least the six reviewed years and at most 20 completed years. POST requests the entire selected series in JSON-stat2. This catches revisions to older years as well as new approved periods. Unknown dimension codes, units, statuses or removed periods fail closed. A future classification change needs a reviewed definition update.

Implementation: src/lib/statistics/catalogue.ts, jsonstat.ts, transport.ts and import.ts. The dimension schema blueprint is represented here by immutable JSON dimension/member definitions on each version, plus normalized observations; it does not require separate dimension tables for six values.

## Storage and publication
- StatisticDataset: separate keys population-fi (live) and population-fi-fixture (testing), currentVersionId and lastCheckedAt.
- StatisticVersion: canonical content hash, mode, sourceUpdatedAt, retrievedAt, publishedAt and immutable source metadata, including source notes and the English-request/Finnish-extension discrepancy.
- StatisticObservation: version and full coordinate, period, exact NUMERIC(20,0) count or null, observed/missing status. Values originate as validated non-negative safe integers. Decimal indicators are not supported.
- StatisticSync: running, dry-run, published, unchanged or failed, safe error code and version reference.
- ProviderLease: database-coordinated owner token, expiration and next allowed source call.
- Existing JobSchedule/JobRun: selected source mode is saved into each queued run and is not changed by later schedule edits.

Validation completes before a short transaction locks and verifies provider ownership, verifies any job claim, writes a complete version and switches the pointer. Identical content records a successful check without new observations. Failures retain the current pointer. Old workers cannot publish after losing their lease. A subsequent owner marks abandoned running syncs failed.

All versions are currently retained. Automatic historical cleanup was deliberately omitted after approval review rejected irreversible deletion; implement a separately reviewed retention policy before larger datasets. Existing audit/sync history is also retained. This differs from the earlier proposed current-plus-previous retention design.

The provider lease lasts 150 seconds; the importer has a 120-second publication deadline and the job claim lasts three minutes. This bounded single-slice implementation does not need a heartbeat. Longer/multi-slice work must add one or use an appropriate durable execution mechanism before expansion.

## Source limits
Fixed HTTPS endpoint, redirects rejected, one source call at a time, shared reservations at least three seconds apart, at most 12 attempts/run, three attempts/request, 15-second attempt timeout and 2 MiB streamed-body limit. Retry only network failures, 429 and server errors; honor Retry-After within the run deadline. Schema errors are not retried. No scraping, LLM, or source API credential is involved.

Fixture imports use the same decoder and publication path but make no source calls. Fixture data cannot replace the live dataset.

## Local operation
Start Docker Postgres and apply committed migrations with npm run db:migrate:local.

Commands:
- npm run stats:import -- --dry-run: validate fixture.
- npm run stats:import: publish fixture into its separate dataset.
- npm run stats:import -- --live --dry-run: fetch/validate the live series.
- npm run stats:import -- --live: publish live data into LOCAL Postgres.
- npm run jobs:tick: process one queued job.
- npm run jobs:work: run the local polling worker until stopped.

Dry-run does not change datasets, versions or observations. It DOES write operational lease/throttle/sync records, because live dry-runs must share source limits. This clarifies the earlier plan's broader no-writes wording.

CLI commands reject non-local database targets. No migration or import command in this increment writes to Neon or production.

## Admin workflow
Sign in with a verified allowlisted email, open /en/admin, and find Population importer. Choose Captured fixture or Live Statistics Finland. Queue import now records a request; the separate runner executes it. If another mode is active, finish that run first instead of silently accepting a different mode. Reload to inspect the outcome, timestamps, content hash and exact population counts.

Save schedule stores daily, weekly or every-30-days frequency, mode and enabled state with optimistic revision checks and an audit event. Weekly is the starting default, disabled. The runner enqueues due schedules. Enabling a schedule does not deploy infrastructure. Keep the local polling runner stopped during browser concurrency tests.

No visitor request triggers source fetching. Admin can choose approved jobs and modes, not arbitrary URLs, SQL or code. A hosted scheduled Worker remains a separate deployment/review gate; the laptop is still required for the local runner.

## Verified live evidence
On 10 October 2026, a live dry-run returned six cells. A live import into local Postgres published version 427bc142-afc3-48d2-a7d2-315a2a0fa6f9; a repeated live import reused that version with published=false. Content hash:
4b5f60bd808b18037c2e5c6cc69878de167757610cfa9236ff9bff7fcd60c8f1

Counts for 2020-2025: 5533793, 5548241, 5563970, 5603851, 5635971, 5652881. Source updated 2026-05-29T05:00:00Z. These agree with the saved publisher CSV evidence. This proves this small slice, not every Statistics Finland table.

Tests cover dimension order, exact counts, missing versus zero, malformed values/units/statuses, oversized transport, permanent errors and retries, repeated imports, historical corrections, atomic pointer preservation, expired provider/job claims, concurrent import exclusion, dry-run, mode isolation and queued execution. See the PR for final CI status.

Sources: [PxWeb API](https://statfin.stat.fi/api1.html), [JSON-stat specification](https://json-stat.org/format/), [source contract](integrations/STATFIN_POPULATION.md), [longer-term plan](STATISTICS_PLAN.md).

## Next review gates
Public cached read contract, accessible chart/table, hosted Hyperdrive/Worker execution, restore tooling, retention/alerting and broader datasets are not completed by this PR.
