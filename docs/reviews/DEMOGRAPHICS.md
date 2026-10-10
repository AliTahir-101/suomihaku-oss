# Demographics review evidence

Prepared 10 October 2026 on codex/municipality-demographics, based on merged PR #5. Owner review pending.

## Scope

Municipal age bands and registered mother-tongue groups from reviewed table 11ra; additive measure-aware schema; separate fixture/live datasets; two admin jobs; seven map layers; bar/trend charts and accessible tables. No package changes, hosted migration, production deployment or external email.

## Source verification

Live imports into local Docker Postgres matched the captured fixtures:
- Age: 5,562 observations; content hash 659f4d18af24dfd81552b2975d3283d6d3668a0a354f4a53cc45847d9f8dd821.
- Language including denominator: 9,270 observations; content hash 0d57f9ba6bc55618e5a29edcba639ae67b0d6914e0d5f323b9428b133b16f6ed.
- Publisher updated 2026-05-29T05:00:00Z.
- National 2025 age shares: 14.3%, 61.9%, 23.8%.
- National other-mother-tongue count in 2024: 610,148.

Read [definitions, limits and runbook](../DEMOGRAPHICS.md).

## Checks recorded so far

- TypeScript and ESLint passed.
- 19 unit tests passed.
- Disposable local database: six migrations applied from empty; existing identity/import tests and new demographic persistence, revision, failure-preservation, source isolation and job-dispatch tests passed.
- Next.js desktop/mobile statistics tests passed after correcting two test-only issues: text encoding and an ambiguous Age trend selector matching Language trend.
- Full npm audit: zero vulnerabilities.
- Linux Cloudflare production build passed. All 26 desktop/mobile browser cases passed across the full run and one targeted rerun. The initial mobile admin case hit the synthetic admin@example.test hourly email quota (count 5); only its local capture-mode bucket was expired, then the check passed. No application rate-limit changes.
- Final GitHub CI is required on this PR; its check result records clean-database Next.js and Worker browser suites.
- Visual review caught and corrected a separator encoding issue. No replacement characters remain in application source.

Self-review covers authorization reuse, fixed source scope, SQL checks, source precision before storage, no denominator mixing, transaction fencing, source attribution, bounded serialization and accessible table alternatives. No independent reviewer was used.

## Limits

Live importer evidence is for Node against local Postgres, not a deployed Worker job or Neon production. Public dashboard Workers validation is separate. Hosted scheduling, edge caching, load/recovery verification and launch approval remain outstanding.
