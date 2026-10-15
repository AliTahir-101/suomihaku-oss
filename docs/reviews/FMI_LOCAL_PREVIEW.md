# FMI weather and national history: local review

15 October 2026. Branch codex/fmi-weather-preview. Not merged, deployed or imported to production.

Review URL: http://127.0.0.1:18790/en/weather-preview

## Delivered

- Existing three-place forecast/regional-warning pilot plus opt-in coordinate forecast. Browser location permission only on click, local route only, no profile/localStorage coordinates, POST body rather than query string. FMI receives coordinates to return a forecast. Existing same-origin policy and bounded body/response readers are reused.
- Searchable national station history, 2025 and 2026 to October 14; 270 stations and 164,398 station-day tuples. Daily mean/min/max temperature, rainfall and snow retained; summaries show per-field valid days/calendar days. No current-day complete totals, invented missing values or future seasonal projections.
- 57,753,600 bytes for local weather tables/indexes; 1,423,179 bytes compressed captures. Approximate storage-only equivalent $0.020/month at researched Neon rate; not a total production-cost quote.
- Future [AI data catalogue](../WEATHER_AI_CATALOGUE.md), source provenance, station metadata periods, source raw sentinel meanings and parameterized bounded aggregate example. Historical facts are separate from transient forecasts.
- Fixed searchable-select closing when long search text horizontally scrolls the input. Real page scrolling still closes the floating picker.

## Evidence

- 106 unit tests passed, including localization completeness and weather parsing/cache/location guards.
- Three Python historical-parser tests passed: captured data/missing fields, partial/out-of-range rejection and hostile XML rejection.
- Ten weather desktop/mobile browser checks passed: permission allowed/denied, no coordinate URL/browser storage, station/year changes, actual missing coverage, freshness expiration without polling, failed refresh, both themes and scoped accessibility.
- Eight existing selector checks passed across desktop/mobile (six initially; the remaining two passed after changing their interaction to scroll and click before typing, matching actual user behavior).
- Disposable local integration suite passed with the new migration, alongside existing publication/read-budget/queue/cache checks. No production database was used.
- Independent Python recomputation matched the PostgreSQL monthly API for 66 station-months across three contrasting stations: temperatures, rainfall lower bounds, trace counts and field completeness.
- Identical capture import rerun made no writes. Capture/import are explicit local commands; no scheduler enabled.
- Live coordinate adapter passed Helsinki and Rovaniemi points with 17 forecast timestamps each. Returned coordinates matched to five decimal places; no street-level meteorological accuracy claim.
- Lint, typecheck, documentation validation and production dependency audit passed (zero reported vulnerabilities). Final isolated Linux/OpenNext build passed. Existing Next middleware/Edge-runtime warnings remain; no production compatibility claim beyond the build.
- All four preview entrypoints (page, pilot API, history API and coordinate POST) returned 404 in an isolated non-local build. Temporary guard container stopped. Local review app remains running.

## Before any production release

Implement and rehearse shared refresh/storage coordination and global budgets; current forecast cache is bounded process-local memory. Historical rehearsal uses full immutable builds and cached source chunks; production needs bounded retained versions and incremental/correction handling, not an unbounded daily duplicate archive. Review station-to-municipality mapping/relocations and exact forecast interpolation/resolution claims. Current nearby-station lookup reports distance and coverage, never a municipality average. Coordinate-based warnings are not inferred: use the official FMI warning map. Published snapshot and tests do not certify nationwide parameter completeness.

Owner review is required before merge or production import. No paid resources or subscriptions were added.

## ECharts local review (15 October 2026)

Monthly history now has a lazy-loaded, theme-aware SVG chart with temperature/rainfall/snow controls. It reuses the existing at-most-12 monthly rows; no chart request, polling or database changes. Nulls remain gaps; incomplete coverage is marked by an asterisk and lighter marks; trace-rain totals remain lower bounds. Exact values and available-day counts remain in the table. Reduced motion is respected; chart, resize and theme observers are disposed on unmount.

Validation: typecheck/lint passed; 12 weather desktop/mobile tests passed including scoped accessibility, both themes, missing and incomplete fixtures, no extra API requests, and responsive width. Automated local measure interactions were 53–84 ms (not a production/slow-device performance guarantee). An initial run unintentionally included unrelated desktop dependency tests: auth and directory-language tests failed against this live local setup; that run was stopped and the scoped weather suite passed with project dependencies disabled. No claim of a full browser-suite pass.

Final isolated Linux/OpenNext compatibility build passed with the new dependency. Existing Next middleware/Edge warnings remain. Real local chart screenshot inspected at artifacts/weather-charts-review.png (ignored review artifact). No deployment or merge.

## Shared chart rollout — local only

Shared lazy ECharts runtime now serves weather and population/language charts. Population totals, age/language share trends, optional multi-group trends, composition rings and named-language history use SVG. The map, Cytoscape network, origins and economy charts are unchanged. Composition retains denominator remainder rather than rescaling a top-ten list to 100%; missing compositions are unavailable; trend nulls remain gaps. Population axes use integer ticks. Exact-value tables and keyboard selection buttons remain available.

Desktop/mobile local smoke checks passed for light/dark themes, keyboard selection, stable scrolling, accessible composition controls, no overflow and no new API requests from selection. Selection checks took 57–95 ms on this machine, not a low-end device guarantee. Weather chart regressions also passed. Legacy SVG-specific selectors in browser tests were updated to the accessible controls/table contract; the entire fixture suite has not been claimed as passed against the live local database.
Shared-chart final checks: typecheck, lint, documentation check and isolated Linux/OpenNext build passed. Six scoped desktop/mobile cases passed (shared statistics smoke, weather regression, keyboard/exact-value access). Network graph source unchanged. No merge or deployment.

## Hourly forecast and conditions follow-up

Reported 21:42 missing-evening issue reproduced in code: the initial query used 180-minute samples and filtered timestamps before the current minute. Both place/coordinate readers now request a bounded 26-timestamp hourly window (78 parameter records), retaining the current-hour estimate and at most 25 displayed hours. Explicit Europe/Helsinki h23 formatting includes DST. This is a forecast at its timestamp, not an instantaneous observation; live station observations are not implemented.

Condition visuals use FMI SmartSymbol from the same request, with official day/night mapping and unknown fallback. Small local SVG/CSS animations stop after a few seconds and respect reduced motion. No image service, subscription, coordinate persistence or extra symbol request. Source mapping: https://github.com/fmidev/opendata-resources/blob/master/symbols/SmartSymbol/README.md . Live local Jyväskylä request passed with 26 hourly points, 18:00Z current-hour forecast, temperature 9.1 C and code 107 at the check. Coordinates and times retain source provenance.

107 unit tests passed after fixing an existing new chart-label translation omission. Fourteen weather/shared-chart desktop/mobile checks passed; two additional fixed-clock 21:42 tests verify current hour, following day, night symbols and reduced motion. Initial clock-test failure identified English 12-hour display; explicit 24-hour formatting now passes. Lint/typecheck/docs passed. Earlier database/import integrity checks still apply; these changes introduce no database reads or schema modifications beyond the already-reviewed local weather prototype.

Release split: shared statistics charts can be reviewed independently; weather remains local-only. Before public weather enablement, implement durable shared forecast/warning caching with bounded coordinated fetches, correction-aware incremental history and retention, staging rehearsal and production data-only migration/import approval, plus coordinate privacy/rate-limit review. Keep warnings conservative and don't claim municipality observation coverage. Exact live station observations would be a separate feature with station/time/distance shown. Owner approval remains required before any merge.
Final hourly build (including explicit h23 time and keyboard scroll region) passed Linux/OpenNext. Production dependency audit: zero vulnerabilities. Final 25-card desktop/mobile width and 21:42 checks passed; no network graph changes, merge or deployment.

## Stacked forecast chart review

Replaced hourly cards with three vertically aligned ECharts panels for temperature (C), FMI one-hour precipitation (mm/h) and wind (m/s), with a shared category timeline in Helsinki time, linked axis pointers and a combined tooltip. A keyboard time slider, selected-hour condition icon and collapsible exact hourly table support touch and non-pointer users. No invented fog amounts or snowfall depth. Missing metric values and missing hourly timestamps stay null; zero precipitation stays zero. Weather warnings remain separate.

Provider verification: https://opendata.fmi.fi/meta?observableProperty=forecast&param=temperature,windspeedms,precipitation1h . Metadata reports temperature degC, wind m/s with PT1H average, precipitation1h mm/h with PT1H sum. UI preserves mm/h and avoids claiming an unverified interval-start/end convention or splitting total precipitation into rain/snow amounts. Captured three-hour fixture under tests/fixtures/fmi/forecast-precipitation.xml. Live local Jyväskylä adapter returned 26 timestamps including precipitation 0.0. Max response records increased from 100 to exactly 104 for 26 hours times four parameters; byte/time/cache ceilings unchanged. No new request per panel, persistence, polling or paid dependency.

108 unit tests passed; 14 desktop/mobile weather cases passed, including both themes/accessibility, no overflow, retained stale state, permission handling and missing history. Additional shared-tooltip/slider checks passed; local selection checks 60–72 ms. Initial browser fixtures used arbitrary minute timestamps unlike the verified whole-hour provider contract; fixtures now use whole hours. Exact-data tests were scoped to the selected-hour panel to avoid duplicate text matches with the newly retained table. Typecheck/lint and isolated Linux/OpenNext build passed before final legend styling; final lint/typecheck follow. No merge or production enablement.


## Combined forecast chart review

Temperature and dashed wind now share the upper panel with distinct left/right units; hourly precipitation remains below. Linked tooltips, 6/12/24-hour windows and keyboard hour selection reuse the loaded data. Zoom never captures page scrolling. Finland-local-time wording and expandable forecast notes clarify location versus timezone. Missing values remain gaps.

Validation: 14 scoped desktop/mobile weather checks passed, including both themes, range controls, accessibility and missing data. Hour selection measured 62–73 ms in this run. Typecheck, lint and documentation checks passed. An initial browser command included unrelated project dependencies and was stopped after an unrelated authentication fixture failure; scoped weather tests were rerun with dependencies disabled. No merge, production changes or additional data requests.

Native ECharts legends now toggle series using the default ECharts palette. Visibility is preserved through redraws; regression checks cover toggle, range update and re-enable.

The forecast is now full width and selected by default, with keyboard-accessible regional-warning tabs above. Fresh warning counts remain visible on the tab; stale/unavailable states show an explicit status rather than a misleading zero. Tab changes reuse loaded data.


## Unified location controls

One location selector now includes opt-in Weather near me; the duplicate location button/forecast section is removed. Both city forecast coordinates and device coordinates choose the nearest imported history station. History defaults to the latest captured year; manual station/year changes survive same-location refresh. Device coordinates remain in memory and POST bodies, never browser storage or query URLs. Coordinate forecasts do not claim a warning region. Controls align to the same bottom edge on desktop and wrap on mobile. No new endpoints, imports or production changes.


## Final local validation, 15 October 2026

- 108 unit tests passed after replacing the literal distance suffix with locale-aware unit formatting.
- 22 focused desktop/mobile weather and shared statistics chart tests passed. The final tabs-inside-card adjustment passed four focused theme/keyboard/layout checks; its width assertion now compares content widths rather than the padded card outer edge.
- Three Python parser tests, production dependency audit (zero vulnerabilities), lint, typecheck and documentation checks passed.
- Disposable localhost integration checks passed, including all 19 migrations, publication integrity, read budgets, caching and rollback. The first invocation correctly refused to run without a local database URL; rerun loaded the existing local environment without copying credentials.
- No production resources, data imports, paid subscriptions or merges changed. Shared charts can be reviewed for a separate release while weather entrypoints remain local-only. Public weather still requires coordinated shared caching/budgets, incremental correction-aware history maintenance with bounded retention, staging rehearsal and an approved production migration/import.


## Shared charts release and weather follow-up, 15 October 2026

Shared charts released independently through PR #62 (dev) and #63 (main, 9040723b69f7afb29879e65a129f51a975ac5139). The isolated Linux/OpenNext build passed. Cloudflare build 57c4f3f4-699e-4e04-933b-2f0a5a2110b8 succeeded; deployment b9739bcf-91e6-4c18-b407-eead34a9e110 serves version cc194543-a885-49a4-a48a-9dffdd33e682 at 100%. Two live desktop/mobile chart tests passed for both themes, exact values and local selections (75–97 ms). Statistics and XML sitemap returned 200; weather preview and API returned 404 as intended.

Local weather follow-up: provider attempts for existing coordinate-cache keys now consume the same local request budget as first fetches. Budget exhaustion retains last-good data with a failed/stale state. This is explicitly a process-local preview safeguard, not a global production budget. History policy plans the next 04:00 Europe/Helsinki run across DST, excludes the current UTC day, and revisits 35 days in two bounded requests for late corrections. The planner does not enable a timer or schedule and does not import data. Unit suite: 110 passed, including budget exhaustion/recovery and both DST boundaries.

Remaining before weather release: durable shared cache and global reservation, wire incremental correction-aware import/publication and bounded retention into the scheduler, rehearse in isolation, then owner review and separately approved production enablement. No new paid services, weather production data or scheduled jobs were created.


## Initial forecast recovery (15 October 2026)

The page already requests weather on mount. A missing/failed first response previously required manual refresh. It now retries once after 65 seconds (past the shared provider failure cooldown), cancels on selection change/unmount, and does not poll continuously. Failed refreshes retain prior data with a translated saved-result notice and successful-check timestamp. The live local Helsinki endpoint returned 26 forecast points during verification.

Validation: 6 desktop + 6 mobile weather checks passed, including automatic recovery, no ongoing polling, retained forecast, warning expiry, keyboard tabs and themes. Targeted ESLint and full typecheck passed. Durable-cache rehearsal passed restart reuse, single-flight, fallback/backoff, shared budget and coordinate-privacy checks. An accidentally expanded dependency test run was stopped and replaced with the scoped mobile run.

No production change. Municipality snapshots are durable; exact-coordinate snapshots remain transient pending the reviewed shared forecast-location key implementation. Do not claim persistent near-me fallback across Worker restarts yet.

Hour slider: added five visible Helsinki-time/date stops across 24 hours, clickable stops and a selected-date/time readout above the slider. Hourly keyboard increments remain available. All 14 desktop/mobile weather checks, targeted lint and typecheck passed. Local only; no extra data requests.


## Durable nearby fallback and final local checks — 15 October 2026

Supersedes the earlier transient-nearby limitation. Nearby forecasts use an explicitly disclosed 0.02-degree shared point (maximum rounding offset about 1.3 km in Finland), not an FMI grid identifier or a promise of address-level meteorological accuracy. Raw device coordinates remain transient; persisted keys and payloads use the shared point only. No user identity is attached. The provider point-distance guard checks this requested shared point. Regional warning matching still uses the transient device location and its reported accuracy.

Cache: forecast reuse 30 minutes, warning reuse 5 minutes, failure backoff 60 seconds, durable pre-request budgets (forecast 1,000/day and 20/minute; warnings 300/day and 2/minute), single-flight, at most 64 pending keys and 128 durable nearby areas. On writes, remove areas untouched for two hours and evict the oldest at capacity. Idle records may remain until another area write, but reads never present forecasts older than two hours as usable. No Neon request for forecasts/warnings; daily historical observations remain separate.

The old emulator persistence option was silently ignored: previous restart evidence was insufficient. Fixed using the installed Miniflare resourcePersistencePath and isolatedResourcePersistencePath options. Stronger test now proves a saved nearby forecast survives disposal/recreation followed by provider failure, with the persistent request counter preserved. Nearby point reuse, burst caps, 128-entry eviction and expired-area cleanup passed. Synthetic tests make no FMI requests.

Validation: 113 unit tests, 24 desktop/mobile weather checks, full lint and typecheck passed. Browser interactions measured 61–104 ms for tested history chart switches. One bounded live local Jyväskylä request returned 26 forecast points at shared 62.24,25.74 and Keski-Suomi warning region. Worker dry-run bundle passed. Weather history integration passed corrections, repeat no-op, interruption preservation, coverage and lease gates; wider integration completion recorded separately. No production mutation or paid service added.

Launch gates still open: owner local review; Linux/OpenNext release build and isolated hosted service-binding/cache rehearsal; replace local-only forecast adapter with private production binding; production history migration/import permissions and verified initial publication; enable reviewed 04:00 Europe/Helsinki history schedule and verify its first run. All existing local-only guards stay in place. Region feed matching remains conservative; custom/local/marine warning areas are referred to FMI, never represented as an all-clear.


## Approved release verification, 15–16 October 2026

Owner authorized dev/main release, initial history import and overnight refresh. Latest main was merged without reverting shared charts. Final Linux/OpenNext build, 113 unit tests, disposable database integration (20 migrations), lint/typecheck and 24 scoped weather browser tests passed. Native chart interactions measured 67–98 ms. An initial browser command inadvertently included fixture-dependent desktop prerequisites against the live-data preview; those unrelated failures were not treated as passing evidence. The correctly scoped weather suite passed in both themes and viewport sizes.

Actual hosted rehearsal proved single-flight, nearby-point reuse, saved fallback after Worker redeployment/provider outage, private service RPC and a real 26-point FMI forecast. Isolated Neon import verified 164,398 daily rows, 270 stations and 57,753,600 bytes for 2025-01-01 through 2026-10-14. Actual hosted restricted-role history refresh passed: two FMI requests, five corrected rows. No production success is inferred from this rehearsal.

Production preparation: additive Prisma migrations and restricted table grants applied; insert-only history batches are staging, not yet published. Private weather Worker fa1a139e-fac8-4198-9746-7623f8cf1270 has no public URL or cron. Website release, completed import verification, schedule enablement and first production job verification remain pending.

Costs: no additional subscription. Forecasts/warnings use a bounded shared Durable Object, no Neon reads, no polling alarms. History uses about 58 MB in rehearsal and two sequential FMI requests per overnight correction window. Existing refresh idle hints and bounded job retention remain. Usage-based charges still depend on traffic; no fixed total-cost promise.


Production history publication verified: 164,398 rows / 270 stations, no orphan station links, matching per-year counts, null coverage and temperature/precipitation sums. The existing production scheduler executed job 90d69f5c-671d-4553-aaf7-0fd17e31d903 successfully on 15 October 21:08 UTC: two requests, five corrected rows, end 2026-10-14. Overnight schedule still awaits website release.

The first PR preview failed after a successful Cloudflare build because Wrangler required a previews block. Added explicit isolated bindings (existing rehearsal Neon and private rehearsal weather service), preview environment, fixture mode and disabled AI; no production database or email credentials are bound. Production config remains separate. Hosted test endpoint disabled after completion.
