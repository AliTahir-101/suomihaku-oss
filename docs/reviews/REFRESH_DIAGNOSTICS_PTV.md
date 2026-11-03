# Refresh diagnostics, PTV v12 and nightly weather review - 3 November 2026

Status: implemented locally, awaiting owner review. **Database integration and Linux/OpenNext checks are blocked by the environment. No production verification or release approval is claimed.** AI Hub task/thread 319; files left for watcher commit/push. No git command, PR, deployment, real database access, migration/grant change, dependency change or environment-file edit was performed. No secrets were copied or logged.

## Changes

- `src/lib/refresh-diagnostics.ts`: shared lossy sanitizer. Only known error names, structured Prisma/SQLSTATE codes and schema identifiers from generated model metadata are emitted. Arbitrary messages, SQL, stacks, tokens, connection strings, URLs, email addresses, UUID values, IPs, quoted values and key/value dumps never enter diagnostics. Optional detail is a fixed SQLSTATE description under 200 characters. Nested Prisma pg-adapter causes are traversed with a fixed bound.
- `src/lib/jobs.ts`: logs failed jobs and actual lease-expiry updates, preserves current error codes, and atomically merges safe `failure` diagnostics into result JSON without replacing resumable progress. Claim fencing is retained.
- `src/lib/refresh-health.ts`: selects needed fields and the failure subobject; the existing English operator email includes code, safe database detail and explicit Helsinki failure time. Latest-run health behavior and daily delivery gating remain unchanged. The existing admin result viewer supports the richer JSON.
- `src/lib/privacy-retention.ts`: identifies claim/cleanup/record failure stages and cleanup target; reports the original cleanup failure before attempting its outcome write. The rolling 24-hour gate is unchanged.
- `src/lib/ptv/national-contract.ts`, `national-reconcile.ts`: decode archived connection pairs and apply exact removals, retaining republished pairs. Reject malformed/ambiguous legacy connection identities before removal. No database columns renamed.
- `src/lib/ptv/national-import.ts`, `src/lib/ptv/import.ts`, `src/lib/statistics/import.ts`: retain original exceptions as causes when wrapping existing application codes so database diagnostics reach the runner.
- Tests: `tests/unit/refresh-diagnostics.test.ts`, `refresh-health.test.ts`, `privacy-retention.test.ts`, `ptv-national.test.ts`, `weather-nightly-fixture.test.ts`; `tests/fixtures/weather-history-nightly.ts`; `tests/integration/refresh-diagnostics.ts`, `weather-nightly.ts`, `national-ptv.ts`; runner registration in `scripts/integration.ts`.
- Runbooks: `docs/PRODUCTION_REFRESH.md`, `docs/PTV_NATIONAL.md`, this report and `docs/STATUS.md`.

## PTV findings

Confirmed the pair change against the [official changelog](https://kehittajille.suomi.fi/palvelut/palvelutietovaranto/rajapinta-ja-arkkitehtuuriuudistus/asiakastestiympariston-v12-rajapinnan-muutosloki). A nonempty new-format connection archive would fail the old UUID-only decoder. This is a concrete compatibility defect; the 3 November change alone cannot explain alerts beginning around 22 October.

Searched the whole PTV implementation for old connection API names. Normalization already uses `serviceChannelContentId`; recovery sends `serviceContentIds`. Remaining `channelId` uses are local database/normalization fields. Priority arrays and nullable ordering are preserved; address rendering tolerates the extra municipality field.

`nationalContent` and `nationalPageHash` ignore only top-level migration time. A real field addition changes content once, then settles on stable replay. Reconciliation compares stored payloads before setting its changed flag. No clear infinite-loop bug was found; retry limits are unchanged. The new integration case changes fields during catch-up and replays them with continually changing `migratedAt`; it is written and typechecked but cannot be declared passing until PostgreSQL is available.

## Weather verdict: no proven production root cause

Reviewed `history-refresh.ts`, `history-policy.ts`, `history-parse.ts`, the initial-import script, Prisma models and both 15 October migrations. The supplied live FMI evidence is teammate-reported; no new FMI request or production database read was made. No speculative weather production change was made.

Ranked hypotheses:

1. **`WEATHER_COVERAGE_REGRESSION`**, if recently stored overlap rows exceed returned overlap by more than 5%. At equal daily coverage, 242/270 is 89.6%, which fails. However, 270 is the all-history station count, not necessarily the recent daily count. Retired stations outside the 35-day window do not affect this guard. Pure fixture calculations verify both cases; database reproduction is blocked. Do not lower the threshold based on total station counts alone.
2. **Database permission/adapter/write failure** specific to the deployed refresh role or environment. A successful manual run does not establish the permissions/environment of later scheduled runs. No production code/SQLSTATE was available. Logs and persisted diagnostics will distinguish `42501`, Prisma raw-query/transaction errors and other structured causes. Retention's suspected permission failure is not evidence of a weather-table grant failure.
3. **FMI/Workers runtime or lease timing at the scheduled hour**. Today's successful teammate fetches do not establish availability/latency on prior nights. Capture allows two sequential 45-second fetches followed by a 60-second transaction, under a three-minute job lease. A timeout or delay can still fail before two minutes. Existing `FMI_*`, parser and `WEATHER_LEASE` codes will now appear in alerts.

Lower-support alternatives examined:

- Initial station history contains one period per captured chunk, at most 36 by importer validation. Refresh extends the last period for unchanged coordinates instead of appending daily. A 100-period limit is not explained by ordinary nightly refresh; repeated location changes would be required.
- `AppMetadata.updatedAt` is `TIMESTAMPTZ(3)`; comparisons use milliseconds from Prisma Dates. The runner heartbeat updates a different key. No obvious precision/timezone or unrelated-job pointer mutation defect was found.
- Day INSERT order matches migration column order (`buildId`, `stationId`, `day`, five measurements); `day` is TEXT in SQL and Prisma. Measurements are nullable, station/build foreign keys are absent, and the conflict key matches the primary key. No schema mismatch or necessary INSERT rewrite was found.
- UTC-yesterday planning is independent of Helsinki DST. Existing DST unit cases pass. NaN temperatures become null, but rows still satisfy end-day presence and count toward overlap. Initial end `2026-10-14` is inside the supplied 3 November correction window; continued failures eventually require catch-up once it falls outside that window.
- Checked-in production configuration enables `WEATHER_HISTORY_ENABLED`; the deployed environment was not inspected.

The new database fixture mirrors the initial importer: contiguous 31-day capture batches from 2025-01-01 through 2026-10-14, 270 historical stations, imported per-chunk periods, the same raw row/period writes and an SQL NOW() publication timestamp. It runs at 02:00 UTC on 17 and 18 October with valid job leases, first 242 then 241 returned stations and null latest-day temperatures/snow -1. It checks publication, idempotence, unchanged period count and row omissions. A separate 270-recent-station variant expects repeat coverage failures and preserved data/pointer. **These database assertions have not executed locally.**

## Validation

Native environment: Node 25.2.1 on Windows, not the declared Node 22 Linux/Workers baseline. Commands use `npm.cmd` because PowerShell blocks npm.ps1. Integration/build use explicit public localhost-only database URLs, fixture/fake provider defaults and captured email. No environment file was edited.

| Check | Result |
| --- | --- |
| `npm.cmd run typecheck` | Pass. |
| `npm.cmd run lint` | Pass, zero errors; two existing unused-disable warnings in `src/workers/brain-fetch-env.d.ts`. |
| `npm.cmd test` | Pass: 672 server + 22 DOM/Next runtime tests, zero failures. |
| `npm.cmd run test:integration` | Blocked/fails before database creation: `ECONNREFUSED 127.0.0.1:5433`. No migrations or integration assertions executed. |
| `npm.cmd run build` | Native Next.js build passes; Linux/Workers validation is separate. |
| `docker compose --profile worker run --no-deps worker npm run build:worker` | Blocked: Docker config/engine access denied. |
| `npm.cmd run check:docs` | Fails on five existing archive links listed below. |

Initial focused tests exposed that runtime Prisma DMMF omits `uniqueIndexes`; optional handling was added and suites pass. Typecheck caught duplicate `migratedAt` spread order and typed environment-variable deletion in tests; both were corrected. Failed checks were not treated as passes.

Existing broken links: `eval-archive/h16-live/REVIEW.md` to `BRAIN_LOCAL_QWEN_TASK_H16.md`; `eval-archive/h25l/h25k-fix-attempt-draft.md` to `../BRAIN_LOCAL_QWEN_TASK_H25K.md`; `eval-archive/websearch-w1/HANDOFF_261.md`, `HANDOFF_299.md`, `HANDOFF_305.md` to their respective `BRAIN_FIRECRAWL_W1_*_EVIDENCE.json` files.

Local logs are in ignored `artifacts/refresh-diagnostics/`. Live keyed PTV calls, real database roles, real email delivery, production execution and deployment were not tested. Unit counts do not establish production readiness.

## Owner handoff

Before merge, run the full disposable PostgreSQL integration suite and Linux Node 22/OpenNext build in an authorized environment, then review this change. Retention privileges remain an owner decision; no grants were added anywhere. After a separately authorized refresh Worker deployment, inspect the next failure's application code and safe diagnostics before choosing weather-data repair. This task does not authorize deployment or production reads/writes.
