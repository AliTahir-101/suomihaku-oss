# Large-data read safeguards

## Invariant
A small displayed result is not proof of a small database read. Prisma multi-parent nested relation `take` emitted SQL without LIMIT during the national-scale admin check. All statistics page readers now use root observation reads with explicit SQL limits and selected fields. Fixed parent keys/version IDs isolate published snapshots; source mode is never mixed. Request timeouts remain three seconds per database query; they were not increased to mask this issue.

| Read | Bound / overflow policy |
| --- | --- |
| Admin statistics | Ten fixed mode/scope keys; at most 24 observations per version, 240 total; selected fields only |
| Population map | 6,180 observations plus sentinel; overflow fails visibly |
| Age/language maps | 309 areas × 20 years × approved indicators, plus sentinel |
| Named mother tongues | 105,060 observations plus sentinel; compact cells preserve missing/suppressed status |
| Origins | 220 countries and 20 age cells plus sentinels; selected-area/year/version predicates; fixed annual trend queries |
| PTV directory | 20 services per page; one indexed LATERAL query reads at most six connections per service, returns five and discloses more; at most 100 channels / 20 publishers |

The PTV expansion uses parameterized SQL and the existing build/entity/serviceId index. A high-degree service cannot fill the entire page's channel budget and starve the other cards. Counts and coverage retain their original meaning. More contacts remain available via official service links.

## Automated acceptance
`npm run test:integration` creates a disposable local database and applies all migrations. Its read-budget regression exercises multiple published parent versions and the full named-language fixture, inspects the SQL actually executed, requires a LIMIT on every observation SELECT, bounds query count and output rows, and verifies overflow and selected-area isolation. A deliberately skewed PTV relationship set checks per-service expansion and truncation. These checks run in CI, alongside browser/admin flows.

`npx tsx scripts/verify-national-ptv.ts --live` reads only the published local national snapshot. It checks resource totals, missing relationships, geographical queries, at most five channels per service, a 5 MiB directory-result review budget, a 256 KiB admin-preview budget, timings and storage. These are measured review budgets, not promises of arbitrary input sizes or peak capacity. A failure blocks release; do not simply raise limits to make it pass.

## Review and launch requirements
Before adding a collection read, state its maximum parents, rows, bytes, relationship fan-out and query count. Inspect generated SQL and the indexed query plan. Test representative large/skewed data, not just one record. Keep provider ingestion out of page requests and preserve last-good atomic publications. Separate background worker resource budgets from request budgets.

The current map deliberately sends a bounded, compact historical cube for immediate chart interactions. Before public scale, add shared caching keyed by publication/version and source mode, validate cache invalidation, measure compressed response and browser memory budgets, and test concurrent reads alongside ingestion on the target Cloudflare/Neon configuration. Auth/admin responses must never enter public caches. Retention, backup/restore and query-latency/error alerts remain launch gates. Autoscaling alone does not make a database read inexpensive. This increment is locally reviewed; it does not establish production capacity or guarantee zero future outages.


## Background import regression
The national PTV catch-up also uses a durable database inbox, bounded provider pages and checkpointed keyset application batches. Integration checks exceed the former 800-change limit, move totals, overlap pages, interrupt a later page, and prove the published pointer is unchanged until successful verification. Safeguards reduce known failure modes; production concurrency, memory, monitoring and recovery drills are still required before launch.
