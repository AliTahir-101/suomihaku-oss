# Municipality comparison — owner review

13 October 2026. Implemented and tested locally; not merged or deployed.

## Scope and trust

- Compare two to four municipalities, using one common reference year and the reviewed `alue_23_20260101` classification. Mismatched boundaries or units fail closed. Earlier years use the 2026 classification; they are not a reconstruction of historical boundaries.
- Population, annual population growth, three published age shares and four broad registered-mother-tongue groups. Missing/withheld values remain absent, and growth requires the previous year in the same snapshot. This first comparison does not rank individual languages.
- Age percentages are not multiplied into invented person counts. Language shares use their own snapshot's denominator. People remain whole numbers. Tiny nonzero percentages display `<0.1%` (or `>-0.1%` for a negative change), rather than zero.
- Source update and import dates are separate and visible in expandable details. Fixture mode is labelled demo data. Preliminary status propagation is supported by the comparison contract, but the current adapters still reject unreviewed source flags; this is not a claim that preliminary data has been imported.
- PTV links open services for each municipality. No service-count quality score, safety ranking or causal inference is introduced.
- Searchable choices, explicit Apply, shareable query parameters, scroll-preserving navigation, four interface languages and responsive horizontal table scrolling. A missing/incompatible snapshot produces an unavailable state, never fabricated fallback figures.

## Database and query contract

`20261013090000_statistic_precision` widens observation values from DECIMAL(21,1) to DECIMAL(38,12). Existing whole-person and range constraints remain. Storage precision does not permit arbitrary new metrics: new adapters must explicitly validate source units, decimals, bounds and statuses and extend database constraints when necessary. Values beyond the supported scale must be rejected by their adapter, not silently rounded.

Only the selected municipalities and required measures are queried. Three observation queries project five fields, include SQL LIMIT with an overflow sentinel and cap history at a 20-year budget. The national map geometry and full language cube are not sent to this page. Stored versions remain immutable; comparison uses each current published snapshot and displays their distinct source dates.

## Local verification

- 66 unit tests passed; lint and TypeScript passed.
- Full disposable-database integration suite passed, including classification mismatch, selected-area isolation, SQL read limits, 12-decimal round trip/rollback and database rejection of fractional population counts.
- Linux OpenNext/Cloudflare application build passed in an isolated container with no environment files or production access. Existing upstream middleware deprecation and Next edge-runtime process.cwd warnings remain; no runtime deployment is claimed.
- Local real-data migration passed: 2,494,506 observations before and after, aggregate value sum exactly 1,832,158,625.2 before and after (only the displayed decimal scale changed).
- Browser: searched/selected Helsinki, Tampere, Espoo and Turku; applied 2025 and 2020; verified missing 2019 base means unavailable 2020 growth. English, Finnish, Swedish and Russian headings and localized numbers checked, plus light/dark and 390px mobile viewport. No page-wide horizontal overflow on mobile.

## Rollout and rollback

Owner review is required before merging. Production is unchanged. The numeric ALTER can rewrite/lock this large table: rehearse on an isolated Neon branch, measure duration and schedule the production migration explicitly before rollout. A read during the local migration timed out and showed the unavailable state; reloading after completion recovers. Do not promise zero downtime or run this schema change during a live refresh.

Rollback the UI by reverting the application change while retaining the widened column (old code can read it). Do not narrow the column once higher-precision values exist: that would round data. No destructive down migration is provided. No external datasets were imported by this change.

## Review locally

Use http://localhost:18789/en/statistics/compare . Port 18789 is the current Next development preview; the older Worker preview on 18788 does not include these changes. Try 2–4 places, change the year, inspect source details and open the municipality service links.

## Factual comparison refinements — 13 October

Replaced the emotional heading with “How do municipalities compare?” and a factual introduction in all four languages. Annual growth and exact annual net population change now have directional SVG arrows, signed values and accessible increase/decrease labels. Green/red indicate direction only; demographic composition is not colour-rated as good/bad.

Current PTV directory counts appear separately with their snapshot date and an explicit statement that the selected statistics year does not apply. Counts reuse the service directory's coverage filter, include regional/national coverage, count each service once and do not represent municipal provision, physical facilities or quality. Only a published build is eligible. At most four SQL count aggregates are requested, with no entity payload retrieval; statistics and directory reads run concurrently.

Additional candidate measures: municipal inward/outward migration, births and deaths would explain population change, but the current arrivals import is national/regional and cannot honestly provide municipal arrival rates. These require a reviewed municipality-level source before implementation. Housing costs and employment can follow their own source/unit/boundary checks. This release adds no guessed arrivals, estimated age counts or safety rankings.

Follow-up verification: 67 unit tests, lint/TypeScript and full integration tests; added positive/negative/zero-base net-change cases and PTV local/national/unrelated coverage plus unpublished-build rejection. Existing production remains unchanged.

## Selectable measures and language trends — local review

The Population measure now combines the total, annual percentage change and exact net change in one row. Old shared URLs containing growth/net-change are normalized to Population. Age measures remain independently selectable.

The default named languages are Finnish, Swedish, English, Russian and Ukrainian. Users may search the published catalogue and choose up to five languages; selections are saved in the URL. The broad language-share rows are no longer selected by default. Each named language displays whole people, share and the change from the previous year's share in percentage points. Green/red indicates increase/decrease only, with directional arrows and signed numbers; zero is neutral. Tiny changes do not round to a false zero. Missing/suppressed denominators or prior-year values produce unavailable changes.

The dedicated reader checks the 11rm table, sex-total and municipality classification contract, and queries only 2–4 selected municipalities, up to five languages plus the same-source total, and current/previous years: at most 48 observations plus one overflow sentinel. No historical language cube is sent to the browser. Snapshot year availability is not fabricated when a language year is absent.

Verification: unit tests cover defaults, empty/invalid/over-limit selections and percentage-point calculations with changing denominators. Integration checks validate catalogue membership, current/prior-year row counts, missing years and SQL filtering/limits. Browser verified five defaults, replacing Ukrainian with Urdu, shareable URL/reload persistence, compact population and positive/negative language indicators. Lint/TypeScript passed; the isolated Cloudflare build passed for the language-reader change before the final compact-population presentation adjustment, which was typechecked and browser-tested. No merge or deployment.

## Approved release validation — 13 October 2026

Owner approved release through dev to main with GitHub Actions temporarily disabled because of the exhausted allowance. README documents the replacement local checks and exact re-enable steps; Cloudflare retains its main-only build with lint, types and unit tests before deployment.

Release validation: lint, typecheck, 69 unit tests, full disposable-database integration/read-budget suite, documentation check and isolated Linux OpenNext Worker build passed. npm audit found zero vulnerabilities. The isolated Neon production-copy rehearsal preserved 1,403,916 observation rows and the exact sum 1,016,636,391.1 after widening numeric precision; migration completed in about 13 seconds. Production deployment and post-deploy checks are recorded separately after completion.
