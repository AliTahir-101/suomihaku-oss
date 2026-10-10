# Municipal age and language demographics

Implemented on 10 October 2026 as the next M2c increment. See [population/geography contract](STATISTICS_DASHBOARD.md) and [importer operations](STATFIN_IMPORTER.md). Owner review is required before merge; this is not a hosted production release.

## User questions and limits

Residents can compare age profiles and changes when exploring an area. Community organisations can examine aggregate mother-tongue composition when planning communication. Businesses can use these as context for their own research, not as inferred demand, purchasing power or individual targeting. The three age bands do not measure employment status. Registered mother tongue does not measure language proficiency, all spoken languages, nationality or ethnicity.

Source: [Statistics Finland table 11ra](https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11ra.px/), [population structure documentation](https://stat.fi/en/documentation/documentation-of-statistics/vaerak). Annual resident population at 31 December, not all temporary visitors. CC BY 4.0. The 1 January 2026 area classification applies to the entire history; use the same fixed 308 municipality boundaries plus the separate SSS national total. Never sum SSS with municipalities.

## Approved source contract

Only the fixed HTTPS endpoint https://pxdata.stat.fi/PxWeb/api/v1/en/StatFin/vaerak/11ra.px is queried. Dimensions are alue_23_20260101, contentscode, timeperiod_y. Explicit item queries cover 2020 through the latest contiguous completed year; the existing maximum of 20 years requires review before extension. Unknown units, missing coordinates or changed classification fail closed.

| Dataset / job | Measures | Source unit | 2020-2025 observations |
|---|---|---|---|
| age-municipalities-2026 / statfin-age-import | vaesto_alle15_p, vaesto_15_64_p, vaesto_yli64_p | per cent, one decimal | 5,562 |
| language-municipalities-2026 / statfin-language-import | vaerak-vaesto, vaesto_kieli_fi, vaesto_kieli_sv, vaesto_kieli_se, vaesto_kieli_ulk | number, zero decimals | 9,270 |

Fixture dataset keys have the -fixture suffix. Each job publishes its own immutable version and source/check timestamps. Language denominators are fetched in the same request and version as language counts; they never come from a separately refreshed population dataset. No API request occurs during a public dashboard visit.

Age groups: under 15, ages 15-64, ages 65+. These are published rounded shares, not raw age counts. Never derive age counts from rounded percentages. Validate 0-100 and exactly the permitted precision. Complete groups may sum to 99.9%, 100.0% or 100.1%; other totals are rejected.

Language categories: Finnish, Swedish, Sami, and other mother tongues (languages other than Finnish, Swedish and Sami). Validate nonnegative safe integer counts. Complete groups must sum exactly to the same-snapshot population denominator. Missing categories remain missing; do not infer residual counts from the total. Display shares as 100 * count / total, rounded to two decimals. Missing or zero denominator yields Unavailable.

## Exact representation and database

The transport uses the standard JSON.parse reviver source context to preserve numeric observation lexemes before binary floating-point conversion. Metadata retains ordinary numeric types. Unsupported runtimes fail closed with EXACT_JSON_UNSUPPORTED. The pinned Node 22.23.3 importer runtime is tested. The hosted importer runtime remains a future gate; do not assume a successful dashboard Worker build proves Worker ingestion execution.

Captured demographic fixtures preserve observation tokens as strings; metadata is unchanged. The fixture manifest records original public-response hashes and normalization. Decoder rejects excess decimal precision rather than silently rounding it. Age rows normalize to one decimal; integer rows stay exact integer strings.

Migration 202610100006_demographics adds measureCode with the old population measure as default, widens the numeric column to Decimal(21,1), and changes the unique key to version/area/measure/period. This retains the previous 20 integer digits and all old snapshots. SQL checks allow only approved measures, bounded age percentages and integral counts. Existing null/status checks remain. The decoder is the precision gate before PostgreSQL storage.

Publication shares the provider lease across all four import scopes, protects against expired job claims, compares source-content hashes, and changes the current-version pointer only inside a transaction. A repeated snapshot is a no-op; a correction produces a new immutable version; a failure retains the old pointer. Coordinate comparison now uses a set instead of repeated scans.

## Bounded cost and scheduling

This reviewed slice raises the maximum decoded cells from the earlier planning budget of 10,000 to **30,900** (309 areas * 20 years * 5 language measures). Actual current language requests have 9,270 cells. This is an explicit scope-specific allowance, not unlimited ingestion. The 2 MiB response limit, 120-second run deadline, 150-second shared lease, 3-second request pacing, retry limits and fixed endpoint remain unchanged. A normal job performs one metadata GET and one data POST.

Both new jobs are seeded disabled. Verified admins can select fixture/live, queue a manual run, set daily/weekly/30-day frequency, enable/disable schedules and inspect run results and published samples with measure/unit labels. Admin identity and CSRF/origin protections are unchanged. The separate local runner must be active:
`npm run jobs:work`

Prefer weekly checks for annual statistics, or a manual run after an announced release. No hosted scheduler is deployed in this increment. No new dependencies, paid services, LLM calls or email sends are introduced.

## Dashboard

Seven new share layers use fixed labelled thresholds across years. Existing population count and growth layers remain. Selecting a municipality or reference year updates age/language bar profiles and exact tables; separate native selectors choose each trend. Trends start at zero and break across missing observations. A missing demographic year never silently substitutes another year.

The full municipality comparison table includes the selected demographic measure. Native selectors and tables provide keyboard and non-colour alternatives to the SVG map. Initial profiles and tables are server rendered and remain readable without JavaScript. Fixture labels and individual version/update dates explain data freshness. Compact year-aligned arrays reduce client serialization; provider metadata and database credentials remain server-side.

## Local use and acceptance

After local setup and starting Docker Postgres:
```text
npm run db:generate
npm run db:migrate:local
npm run stats:import -- --municipalities
npm run stats:import -- --age
npm run stats:import -- --language
npm run dev
```

Visit /en/statistics and /en/admin after signing in as a configured admin. Explicit live checks use `--age --live` or `--language --live`. Add `--dry-run` to validate without publishing (lease/sync audit records still change). Local scripts reject remote database targets. SOURCE_MODE controls which independently stored datasets the public page reads.

Tests cover exact source samples, precision/units, bounded rounding, missing values, language reconciliation, same-snapshot denominator rules, persisted measure keys, no-op/revision/failure handling, fixture/live isolation and both queued jobs. Browser tests cover selectors, profiles, trends, comparison tables, admin schedule/manual controls, mobile/desktop, light/dark accessibility and no-JavaScript tables. CI seeds all three municipal datasets and runs the browser suite on both Next.js and local Linux Cloudflare Workers.

## Release and remaining work

Apply the additive migration and publish the selected source-mode datasets before exposing the new layers. A missing demographic snapshot leaves its card unavailable and its map options disabled. Release rollback must retain data and use a compatible application version; never delete snapshot history as cleanup.

Shared edge caching, hosted execution/ingestion, cloud end-to-end tests, load tests, operational alerts and restore rehearsals remain launch gates. The public page still reads bounded snapshots from Postgres per request; this is not a claim of million-user readiness. Housing, employment, postal-code views, finer age bands and individual-language breakdowns require separate source contracts and review.
