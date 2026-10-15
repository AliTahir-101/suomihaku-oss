# Employment and housing comparisons

Implemented for local owner review on 15 October 2026. Not merged or deployed. The comparison page presents employment trends, rents per square metre and monthly rent ranges separately, each with its own published dates. Population year selection does not relabel these independently released series.

## Source contracts

| Official Statistics Finland table | Imported slice | Coverage | Local cells |
| --- | --- | --- | --- |
| [115x](https://pxdata.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__tyokay/115x.px/) | Employment and unemployment rates, 2020–2024 | 308 municipalities, source 2025 boundaries | 3,080 |
| [15fa](https://pxdata.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__asvu/15fa.px/) | Non-subsidised flats, 1/2/3+ rooms, all and new-contract averages and counts, 2025Q1–2026Q2 | 26 individual municipalities | 1,872 |
| [15fc](https://pxdata.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__asvu/15fc.px/) | Non-subsidised flats, 1/2/3+ rooms, median, quartiles and counts, 2025Q1–2026Q2 | 14 individual municipalities | 1,008 |

Employment describes ages 18–64 at year end. Employment divides by residents; unemployment divides by the labour force. The chart changes are percentage points, not percentage growth or job-finding probabilities. Two older unemployment cells are missing; gaps remain gaps. Source 2025 geography is preserved separately from population's 2026 geography, including partial boundary changes even where municipality codes remain unchanged.

Rent table area 049 is Espoo–Kauniainen combined and is excluded from individual municipality comparisons. No regional fallback, invented estimate or zero replaces an uncovered area. There are 42 suppressed cells in the new-contract average/count slice. The primary visualization uses all-contract averages. New-contract values and sample counts are stored for later reviewed use, not displayed as separate charts yet. The range chart shows median and interquartile range, never minimum/maximum. The revised series begins in 2025 and must not be spliced with older methodology.

Official source metadata and small selected JSON-stat captures are retained as deterministic test fixtures under tests/fixtures/statfin/economy, captured 15 October 2026, attributed to Statistics Finland under CC BY 4.0. Fixture mode remains explicitly labelled demo. Live imports use the official HTTPS API and existing approved-address policy.

## Integrity and cost

The adapter pins source dimension identities, labels, units and geographic classification. New periods may extend a contiguous series; missing intermediate periods, changed classifications, unexpected units, malformed coordinates, invalid quartile order and out-of-range values fail before publication. Counts remain integers and decimal values retain source precision. Existing leases, provider pacing, revision hashing, no-op detection and atomic publication preserve the last good snapshot on failure.

The reader accepts 2–4 municipalities, limits observations in SQL, projects only display fields and caches by published version. Changing the employment measure or housing controls uses already loaded data without extra requests. No background polling, new provider subscription or production database change was introduced.

The three successful local live imports contain 5,960 cells. Measured observation row payload is 1,654,796 bytes (about 1.65 MB), excluding indexes, metadata, retained versions and database overhead. This is not an incremental Neon bill estimate; production runtime has not been measured. Low-frequency checks reuse the existing runner and free official APIs. Three schedules register disabled with a 720-hour interval; see the schedule register for overnight activation anchors.

## Review and release

Local review: http://127.0.0.1:18790/en/statistics/compare?areas=KU091%2CKU837%2CKU049%2CKU853&year=2025

The admin panel has an Auth.js sign-out button with pending state. It uses the framework's protected session termination, removes the session cookie and returns to the localized homepage. Captured local email was used for testing; no actual email was sent.

Validation: 93 unit tests, lint and typecheck passed. Full disposable local database integration passed publication, repeat no-op, failed-import preservation and bounded reads. Targeted desktop/mobile browser checks passed measure/room/quarter changes, truthful Espoo coverage, independent source periods, keyboard tooltip, both themes, accessibility and no horizontal overflow. Admin sign-out passed on desktop and mobile, including token-reuse prevention and protected-page access after logout. A broad fixture-oriented browser invocation was stopped after unrelated fixture assertions failed against live data; this is not claimed as a full browser-suite pass. Linux/OpenNext build status is recorded in STATUS.

Before production: owner review, deploy the Prisma migration, deploy both website and refresh Worker code, import the three approved live datasets, verify published versions and view coverage, then enable the reviewed overnight schedules. Do not enable jobs before their code and schema are deployed. Existing production data and schedules remain unchanged during this review.
