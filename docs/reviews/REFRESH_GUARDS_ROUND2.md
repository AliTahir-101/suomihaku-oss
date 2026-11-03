# Refresh guards round two — AI Hub 322

3 November 2026. Continues the existing task-319 branch without reverting prior
work. Implemented and self-reviewed locally; **database integration and Linux
OpenNext remain unverified**. No git commands, commits/pushes, PR, merge, real DB
access, grants, environment-file edits, services installed or deployment.

## Outcome and files

- [Full 18-job audit](../REFRESH_JOB_AUDIT.md): exact sources/defaults, access
  matrix, per-job risks, catch inventory, proposed unapproved grants, provenance
  and owner-only production last-success/failure columns.
- `src/lib/refresh-retry.ts`, `jobs.ts`: one durable retry record per job,
  1/4/8-hour operational backoff, three-retry cap, preserved regular anchor,
  run/revision/enabled/due fences, transactional failure+retry including lease
  expiry; expiry batch capped at 100. Manual/pre-rollout runs cannot claim retry
  ownership; schema/review/quarantine and initial/catch-up gates are retained.
- `src/lib/refresh-permissions.ts`, `src/workers/refresh.ts`: central hosted
  privilege map; once-per-Helsinki-day check; missing relations/columns reported;
  narrow retention column UPDATE checks; failures isolated from imports. Hosted
  Brain ingestion remains prohibited and is not used to justify production grants.
  Permission result writes retain the claim timestamp and are fenced against a
  newer day's claim, so completion across midnight cannot overwrite its result.
- `src/lib/refresh-health.ts`: enabled/current-mode last-success query with
  SQL-level per-parent limits, 2× cadence/48-hour weather staleness, Helsinki
  timestamp formatting, permission findings in the same durable daily alert.
  Worker attempts reporting even after a failed tick; failed health reads are
  visible if the alert claim remains accessible. No blind delivery retry.
- `src/lib/{job-history,refresh-wake}.ts`, `src/lib/{ptv,statistics}/{import,transport}.ts`,
  `src/lib/ptv/national-import.ts`, `src/lib/brain/ingestion/runner.ts`: sanitized
  reasons for previously swallowed maintenance/KV/network/outcome errors;
  originals logged before an outcome-write failure can replace them. No raw
  exception messages, URLs, bodies, SQL, keys or personal data added to output.
  The scheduled handler logs sanitized work errors before reporting and rejects
  with fixed error text only; disconnect errors receive the same treatment so
  platform exception logging cannot receive the original provider/adapter error.
- `scripts/refresh-contracts.ts`, `scripts/contracts-live.ts`, `package.json`:
  shared fixed source descriptors, normalized field diffs, optional public tiny
  probes with request/byte/time limits, key-dependent skips and CI refusal.
  No dependency or lockfile change. Live diagnostic was not invoked.
- `tests/fixtures/refresh-contracts/{ptv-v12.json,fields.json,robots.txt,sitemap.xml,README.md}`,
  `tests/fixtures/statfin/safety/{crime-metadata,road-metadata}.json`: sanitized
  synthetic PTV/robots/sitemap/safety-metadata examples plus pinned field sets.
  Existing captured StatFin/FMI fixtures reused unchanged; synthetic examples
  are labeled and not represented as new production captures.
- `tests/unit/refresh-{retry,permissions,contracts,health}.test.ts`: backoff cap,
  missed-slot anchor, human-review exclusions, configuration/manual/duplicate
  fences, missing-schema and failed checks, daily deduplication, stale/no-success
  and unreadable-health mail, real parsers and required-field changes.
- `tests/integration/refresh-guards.ts`, `scripts/integration.ts`: disposable
  SQL tests for privilege queries, durable queue retries, cap/anchor and staleness.
  Existing weather-nightly, refresh-diagnostics and national-ptv integration
  cases remain registered. No integration assertion executed in this environment.
- `scripts/sql/refresh-role-retention-grants.sql`: Ali's 19:23 Helsinki approval
  recorded exactly for four tables, including minimal locking-column UPDATE and
  verification queries. **Not applied**, not a migration.
- `docs/PRODUCTION_REFRESH.md`, `docs/SCHEDULE_REGISTRY.md`, `docs/STATUS.md`,
  `README.md`: honest scope/approval/status links; earlier evidence preserved.

## Validation

Windows Node 25.2.1, not the declared Linux Node 22 baseline. `npm.cmd` avoids
PowerShell's npm.ps1 policy. Build/integration use explicit public localhost-only
database URLs, APP_ENV=local, SOURCE_MODE=fixture, AI_MODE=fake; build also uses
captured email. No environment file was copied or modified.

| Check | Result |
| --- | --- |
| `npm.cmd run typecheck` | Pass, exit 0, including final rerun. |
| `npm.cmd run lint` | Pass, zero errors; two existing unused-disable warnings in brain-fetch-env.d.ts. |
| `npm.cmd test` | Pass, exit 0: **688 server + 22 DOM/runtime tests**, zero failures. Initial full pass was 685 + 22 before the final three regressions. |
| `npm.cmd run build` | Pass, native Next.js production build. No Linux/Worker-runtime claim. |
| `npm.cmd run test:integration` | Exit 1: ECONNREFUSED 127.0.0.1:5433 before database creation or migrations. |
| Local PostgreSQL discovery | Both 127.0.0.1:5432 and :5433 refuse connections; no postgres process/service, PATH postgres/pg_ctl/initdb, standard Program Files PostgreSQL install or workspace portable executable found. No service installed/started. |
| `docker compose --profile worker run --no-deps worker npm run build:worker` | Exit 1: Docker config and engine pipe access denied. No container/build started. |
| `npm.cmd run check:docs` | Exit 1 on only the five existing archive-link failures listed below; no new missing links. |
| `npm run contracts:live` | Not run. Optional external-source probe, excluded from CI and normal tests. |

An initial integration invocation was rejected by the existing local-URL guard
because the supplied public test URL had a query option; the corrected approved
local database name/URL then reached the actual connection-refused failure above.
An initial email fixture used a shell-mangled separator; it was replaced with
plain punctuation and passed. The added synthetic safety metadata initially
omitted crime categories selected by safetyPlan; the fixture was corrected to
include the reviewed selections, without changing the parser or source checks.
No failure was suppressed to obtain a green result.

Logs: ignored `artifacts/refresh-round2/{typecheck,lint,unit,build,integration,worker-build,docs}.log`.
Final reruns are `typecheck-final.log`, `lint-final.log`, `unit-final.log`,
`build-final.log`; the final permission fence also passed its focused suite.
Existing docs failures: `eval-archive/h16-live/REVIEW.md` →
`BRAIN_LOCAL_QWEN_TASK_H16.md`; `eval-archive/h25l/h25k-fix-attempt-draft.md` →
`../BRAIN_LOCAL_QWEN_TASK_H25K.md`; `eval-archive/websearch-w1/HANDOFF_261.md`,
`HANDOFF_299.md`, `HANDOFF_305.md` → their respective
`BRAIN_FIRECRAWL_W1_*_EVIDENCE.json` files. These archives were preserved.
Database integration remains **unverified**, specifically weather-nightly,
refresh-diagnostics, national-ptv and refresh-guards. Stub tests do not prove SQL
permissions or production runtime behavior.

## Remaining review decisions

1. Owner reads production health/ACLs and fills the inventory; no current
   production job is certified healthy by this work.
2. Run disposable PostgreSQL/pgvector integration and Linux Node 22/OpenNext
   build in an authorized environment; self-review and owner review precede
   release. No services/admin workaround was installed here.
3. Owner reviews the explicit daytime weather-retry policy and the proposed
   extra grants. Only the four retention tables have the recorded new approval;
   owner applies that SQL separately if/when intended.
4. Optional live contracts can identify field drift, but tiny samples, optional
   fields, source semantics and parser fallback values need operator review.
   The audit records the existing crime/road redirect-registry omission and
   15-record address-read limit; no automatic endpoint migration was attempted.
5. Existing deployed weather failure remains unproven; keep the 95% overlap
   guard, gather actual safe error code/SQLSTATE, then choose a reviewed repair.
