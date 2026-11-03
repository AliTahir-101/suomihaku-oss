# Refresh guards round three - AI Hub 328 / PR #111

Implemented locally on the existing worktree, continuing tasks 319/322. Files are left for the watcher; no git command, commit, push, PR edit, merge, deployment, production/real database connection, environment edit or production configuration change was made. No grants were executed. Owner review and the missing database/Linux verification remain required.

## Changes and decisions

### Least-privilege retention

- Session and AuditEvent candidates project only id, order by cutoff/id, fetch a 101-row sentinel and delete at most 100 with a rechecked cutoff. No FOR UPDATE/SKIP LOCKED or cleanup-table UPDATE is used.
- VerificationToken and RateBucket use expiry-only DELETE/RETURNING 1/count, without referencing identifier/token/key. These two tables intentionally have no row-count cap: the 5-second statement timeout bounds each statement, within the existing 10-second cleanup transaction. Their pending flag is false only after successful completion; timeout rolls the whole transaction back.
- The 24-hour atomic AppMetadata claim is unchanged. Failure isolation and safe diagnostics remain.
- The permission check now requires Session SELECT(id,expires), VerificationToken/RateBucket SELECT(expires), their table DELETEs, existing AuditEvent SELECT/INSERT plus DELETE, and PtvBuild DELETE. No retention-table UPDATE is required.
- Code search across src/scripts found AuditEvent create calls (jobs, provider addresses, local admin ingestion) and retention deletion, with no refresh UPDATE. The replacement SQL contains exactly the six requested GRANT/REVOKE statements plus commented privilege/count verification, headed NOT APPLIED. Old table-wide retention SELECT/timestamp UPDATE SQL is explicitly superseded in the audit/runbook.
- Restricted-role integration fixture uses an explicitly guarded, random disposable database, NOLOGIN/NOSUPERUSER/NOBYPASSRLS/NOINHERIT role, only the specified cleanup privileges and schema USAGE, SET LOCAL ROLE, and transaction rollback of all test ACLs/fixtures. It asserts expiry cutoffs, fresh survival, 100-row caps/pending, and denials for sessionToken/token/identifier/key SELECT and Session/AuditEvent timestamp UPDATE. It was not executed here.

### Weather

- One bulk station read for both bounded chunks (at most 1,000 distinct IDs), then one INSERT SELECT jsonb_to_recordset ON CONFLICT UPDATE per chunk. An in-memory map carries period changes between chunks; new/moved stations append a period, unchanged positions extend the last period, name/region update, and the 100-period limit remains.
- Each omission DELETE parses its keys once into a MATERIALIZED CTE and compares station/day equality using NOT EXISTS, constrained by build and date range. This removes repeated JSON decoding and permits a hash anti-join; actual planner/performance verification remains outstanding.
- The transaction limit stays **60,000 ms**. FMI requests complete before opening the transaction. P2028, transaction-closed/time-out messages and PostgreSQL statement cancellation/timeout map to **WEATHER_TX_TIMEOUT**, preserving the original cause for the existing sanitizer. This code joins the bounded operational retry allowlist; schema/coverage/policy guards remain non-retryable.
- Added a 270-station x 35-day (9,450 rows) integration fixture with <=30 query-event round trips and <30 seconds acceptance thresholds, one station SELECT/two station writes, idempotence, only-in-range omissions, different-build/outside-range preservation, new/moved/renamed station periods and 100-period rollback. These are asserted thresholds, NOT measured results in this environment.

### PTV

- Persisted UUID-only archived/covered connection receipts and retained syncState.connectionArchives trigger a narrow, fenced recovery when connection processing/publication is reached. Only the connection inbox/checkpoint is invalidated; its scan epoch increments and the legacy marker is removed atomically, under the existing three-repair cap. Earlier unfinished resources retain their progress. Mixed new pairs are recaptured; unseen obsolete pairs are pruned only after the full fresh census. The current publication remains selected until ordinary convergence gates pass.
- Genuine malformed upstream archive input still fails the unchanged decoder with PTV_SCHEMA; no blanket schema retry was added. The 3 Nov archived-pair and 20 Oct payload handling remain intact.
- Per invocation: **one census page, at most 100 records, OR one reconciliation operation**. Reconciliation fetch/removal <=100 records; stored payload application <=10. The last census page returns pending before reconciliation. Initial catalogue/build selection, age/version rejection and creation now also run under provider/job fences. Every page commits its records and explicit epoch/entity/nextPage checkpoint together.
- Provider pacing (3 seconds), 2 MiB response cap, 110-second deadline, 150-second provider lease and 3-minute job claim remain. Payload diffing in JavaScript is limited to one bounded page/batch. Final whole-catalogue comparison remains PostgreSQL SQL with its existing 40-second transaction limit; full-scale latency is not verified.
- LEASE_EXPIRED revokes the dead claim and requeues a compatible national staging census **at most three times per JobRun**. Its durable recovery counter survives successful pending ticks. Further failures retain the existing bounded scheduled retry policy. A new claim resumes the last committed page; provider and job fences reject the old claimant.
- Normal protocol-3 capture age is now **14 days**, a hard ceiling covering two weekly intervals, the reported 29 Oct -> 5 Nov interruption and slower single-page ticks. Counts, replay from capture-start-minus-two-hours, three repairs, moving-tail limits, and removal/publication gates remain. The separate manual connection-repair command keeps its original 24-hour eligibility. More invocations cost additional fixed overhead; this ceiling does not promise a completed or fresh capture under an unknown hosted cadence.
- Added integration scenarios for service and connection page-1 commit -> abandoned claim -> sweep -> new claim at page 2 -> result identical to uninterrupted capture, with an eight-day-old staging build and stale-claim rejection. Legacy scenarios cover mixed UUID/pair receipts, covered receipts, retained-state-only recovery, continuation across invocations, unchanged publication, obsolete-pair pruning, cap and fence failure. Existing 1,100-record multi-invocation tests retain their data assertions with larger tick allowances for the reduced step size.

### Documentation and production evidence

STATUS now keeps task 319 and round-two headings/bodies together and adds round three. REFRESH_JOB_AUDIT records only the supplied observations, explicitly attributed as **read-only production read by Grok Bot 3 Nov 2026 20:20 Helsinki**. Weather last success/failure and PTV publication/failure columns are filled; other job evidence remains unverified. The missing retention/PtvBuild grants are confirmed by that supplied evidence. Weather transaction expiry is strongly supported by timing and the omission plan; PTV CPU/memory termination remains an unmeasured hypothesis. Codex did not reproduce either incident against production.

## Validation

Native environment: Windows, Node **25.2.1**, existing dependencies/lockfile. This is not the declared Linux Node 22/OpenNext baseline.

| Check | Result |
| --- | --- |
| npm run typecheck (npm.cmd) | Pass, exit 0; schema catalogue verification, Next typegen and TypeScript |
| npm run lint (npm.cmd) | Pass, exit 0; 0 errors, 2 existing generated worker declaration warnings |
| npm test (npm.cmd) | Pass, exit 0: **693 server + 22 DOM/runtime = 715 tests**, 0 failed, 0 skipped |
| npm run build (npm.cmd) | Pass, exit 0 on the final post-review tree; native Next.js webpack production build. Existing middleware-to-proxy deprecation warning. |
| npm run test:integration (npm.cmd) | **Blocked before database creation/migrations/tests**: ECONNREFUSED 127.0.0.1:5433. **Zero integration suites executed**, not a pass. |
| Docker / Linux Node 22 / OpenNext | Docker CLI cannot read its user config or access docker_engine pipe. No Linux/Worker build or hosted verification performed. |

PowerShell's npm.ps1 wrapper was initially blocked by execution policy; npm.cmd ran the checks without changing policy. The first redirected build completed but PowerShell reported Prisma's harmless stderr notice as NativeCommandError; an explicit cmd/native-exit-code rerun passed. Logs are under ignored artifacts/refresh-round3-{typecheck,lint,unit,build}.log; the database refusal was returned directly by the tool.

The unexecuted database harness includes all existing suites, specifically refresh-guards, refresh-diagnostics, national-ptv (including ptv-round3), weather-nightly, and the new retention-role/weather-batch suites. No SQL/role behavior, measured weather throughput, or killed-worker database recovery is claimed as validated by unit-test counts.

## Files changed

- src/lib/privacy-retention.ts; src/lib/refresh-permissions.ts; scripts/sql/refresh-role-retention-grants.sql: cleanup SQL and minimal permission contract/proposal.
- src/lib/weather/history-refresh.ts; src/lib/refresh-retry.ts: bulk weather operations, timeout classification and bounded retry eligibility.
- src/lib/ptv/national-reconcile.ts; src/lib/ptv/national-import.ts; src/lib/jobs.ts: legacy recovery, step/age bounds, explicit checkpoints, fenced initialization and bounded expired-claim requeue.
- tests/unit/privacy-retention.test.ts; tests/unit/refresh-permissions.test.ts; tests/unit/weather-refresh.test.ts; tests/unit/ptv-national.test.ts; tests/unit/refresh-retry.test.ts: SQL/ACL, timeout, legacy compatibility and requeue cap regressions.
- tests/integration/retention-role.ts; tests/integration/weather-batch.ts; tests/integration/ptv-round3.ts; tests/integration/national-ptv.ts; scripts/integration.ts: real-DB regressions and harness registration.
- docs/STATUS.md; docs/REFRESH_JOB_AUDIT.md; docs/PTV_NATIONAL.md; docs/reviews/REFRESH_GUARDS_ROUND3.md: status, supplied evidence, superseded grants, operational bounds and this review.

## Owner-review gates and risks

1. Run the full unchanged-entry-point integration harness on disposable local Postgres/pgvector with role-creation authority. It creates only a random suomihaku_test_* database; the new test role/grants roll back. Do not point it at a real database. Review the exact query count/timing output and all recovery/ACL assertions.
2. Run declared Linux Node 22/OpenNext build and appropriate Worker rehearsal in an authorized environment. Native Windows compilation is not Worker CPU/memory or full-size publication verification.
3. Review 14-day age/replay behavior, increased tick overhead, three immediate recovery attempts per run and existing subsequent scheduled retry bounds. Measure hosted census progress and CPU/memory before inferring the original termination cause is resolved.
4. Review the replacement SQL manually. It has not been applied; retention and unchanged-PTV cleanup will continue to fail with the reported production ACL until the owner performs a separately reviewed change. Direct table DELETE remains broader than database-enforced retention-only deletion; no new SECURITY DEFINER function was requested here.
5. Obtain Ali's PR-specific review on #111 through dev after missing gates pass. No merge, grant execution, production configuration or deployment is authorized by this report.
