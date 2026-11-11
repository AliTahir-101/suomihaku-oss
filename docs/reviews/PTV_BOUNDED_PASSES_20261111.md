# PTV refresh: bounded passes and resumable bursts — 11 November 2026

Status: implemented and independently reviewed offline; owner release approval pending in PR151 (dev) and PR152 (isolated main). Not deployed. Migri collection remains paused and public chat remains disabled.

## Confirmed failure

The current national PTV job `9740b444-640c-4c50-b5d2-88beb77ae6e5` failed on 10 November at 15:22 UTC with `PTV_RECONCILIATION_EXHAUSTED`. Its unpublished build `4941dc76-6222-4463-8ada-9a24578f2288` had finished the initial census and was reading service changes, published feed page 2, after three restarts. Existing diagnostics retained only `Error`, so the precise triggering branch (total change or overlapping content change) cannot be reconstructed from the rolled-back response.

The five base resource totals implied 2,833 pages. With one page per two-minute cron invocation, the initial collection alone takes about 94 hours before reconciliation. This broadens the opportunity for the upstream feed to change. The recorded failing invocation completed with 344 ms CPU and 16.151 seconds wall time; it was not a recorded Worker CPU termination.

The published catalogue `e2876a83-68c1-4f2c-bd9c-779123e331e1`, published 11 October, remained selected. A “never succeeded” alert refers to retained matching job history, not absence of published data. The other 14 enabled schedules had successful latest runs; weather's last five runs succeeded. Permissions were present. No obsolete-repository pipeline is involved in this PTV failure.

Read-only evidence is preserved outside the product tree under `cloudflare-chat-pilot/artifacts/refresh-alert-audit-20261111/diagnosis.json` and `cloudflare-read-only.json` in the owner workspace. No failed build was reset, deleted, requeued or published during diagnosis.

## Resulting behavior

Each census uses its first accepted total to fix a finite last page. A resumed older checkpoint uses its previously saved total. Later source growth cannot extend that pass; valid empty responses caused by shrinkage can still finish it. The existing exact-count early exit for a union repair is retained. Catch-up and final count checks continue to reconcile additions and removals.

Each archived/published change feed likewise pins its page ceiling. Total changes, cross-page conflicting duplicate identities and a final unique-count mismatch mark the resource pass unstable. That marker survives checkpoints and the archived-to-published transition. Both bounded feeds finish before a retry is consumed. An unstable inbox never reaches the removal or upsert stages. The existing three-restart allowance remains; four unsuccessful complete attempts still stop with the previous catalogue intact. Existing malformed-page and within-page contradictory-record rejections remain immediate.

An invocation may perform at most eight small operations instead of one. All its transports share a 24-attempt limit (including retries), a 12 MiB response budget and the existing 2 MiB single-response limit. PTV's three-second provider spacing remains. Requests require 50 seconds of remaining headroom after pacing for a 15-second fetch, a 30-second transaction and finalization. Publication retains 45 seconds for its existing 40-second transaction. Work yields normally at a committed checkpoint when safe headroom runs out. The 110-second invocation deadline, provider/job/runner leases and 30-second Worker CPU limit remain unchanged.

Closed, bounded failure metadata records resource, feed, page, attempt, reason and relevant counts. It does not retain provider bodies, record identities, URLs, credentials or arbitrary error text. Existing error-history retention is unchanged.

## Boundaries and remaining uncertainty

PTV v12 documents lower-bound `publishedAtOrAfter` and `archivedAtOrAfter` feeds. No verified snapshot token, stable cursor, ordering guarantee or upper-bound date filter is assumed. The original build-start-minus-two-hours change window remains; checkpoint watermarks do not skip unobserved changes. Finishing a pass does not establish an atomic upstream snapshot or guarantee convergence while the provider keeps changing.

Schema/extraction limits, lease fencing, unique identity checks, repair/verification limits, current-count checks and the publication removal guard remain. Failed and old published builds are preserved. Eight operations is a maximum, not a promise of eight pages or a measured eightfold production speedup. Live convergence, throughput and CPU headroom must be observed after an approved helper release. No budget increase, model change or paid AI evaluation is part of this fix.

## Validation and release

- Main: 1,016 server + 23 renderer tests pass, with no skips; typecheck, lint, Linux/OpenNext build and both production app/refresh Worker dry-runs pass.
- Dev: 1,056 server + 23 renderer tests pass, with no skips; typecheck, lint, Linux/OpenNext build and both production app/refresh Worker dry-runs pass. Existing generated-file lint warnings remain.
- Fresh disposable PostgreSQL migrations and focused regressions pass on both candidates: fixed feed/census bounds, durable instability, eight-page bursts, graceful yield, claim loss/resume, exact-count/last-good protection and diagnostic save/reload/admin projection.
- The full main integration suite also passes with local fixture auth/email defaults. Its ingestion tests now set their own test-only embedding revision after the local-database check; injected savers/fixed vectors make no model call. The new PTV cases run in the standard integration suite as well as the focused runner.
- The independent reviewer found no remaining runtime blocker and checked matching implementation/test content across the isolated main and dev candidates. This is offline approval, not evidence of live recovery.

Validation used fresh lockfile installs in separate task-owned Linux dependency volumes, Node 22.23.3, fixture providers and no production credentials. Build containers had no network. The database runners created and dropped only their own random local test databases. Logs, source inventories and results are preserved under owner-workspace `code-review/ptv-validation-20261111/` and `code-review/ptv-dev-validation-20261111/`.

Earlier failed attempts are preserved: a new fixture initially violated the one-staging-build constraint (fixed by retiring only its own previous fixture IDs); the first main run stopped at its disk-growth guard during a parallel dependency install; concurrent dev lint was killed with exit137 and passed on the sequential retry. Broader integration attempts first exposed missing fixture revision/auth defaults before the PTV tests. None was a successful run or a production failure; no runtime guard was relaxed to clear validation.

Evidence directories: main `integration-1794412937641` (focused DB), `full-1794413000639` (passing types/lint before guard stop), `finish-1794413272355` (unit/build/packages), `suite-1794413860020` (full integration with explicit fixture setup); dev `integration-1794413206703`, `full-1794413366285` (passing types before lint termination), `finish-1794413612822`. The final harness-only revision passed the full standard suite again without an external embedding revision in main `suite-1794414076697` at 16:22 UTC. It does not change the packaged application code.

The refresh Worker is deployed separately from the website. A successful website build alone does not release this fix. After owner approval, verify the exact `suomihaku-refresh` bundle/configuration, retain the existing production bindings and two-minute schedule, then observe a fresh scheduled candidate through its checkpoints. Do not resurrect the failed candidate or declare recovery from a single successful invocation. A new verified catalogue publication and subsequent successful refresh are the recovery evidence.

Official contract references: [PTV v12 integration documentation](https://kehittajille.suomi.fi/palvelut/palvelutietovaranto/ptv-tietojen-hyodyntaminen-ja-integraatiot/tekninen-dokumentaatio-integraation-toteuttajalle-versio-12), [Cloudflare Worker limits](https://developers.cloudflare.com/workers/platform/limits/).
