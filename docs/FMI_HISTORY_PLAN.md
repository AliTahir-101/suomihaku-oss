# Daily weather history: feasibility and owner review

Research date: 15 October 2026 (Europe/Helsinki). Planning only. No production database access, import, migration, schedule, or paid resource created. Public read-only FMI probes were bounded and sequential. The separate local forecast/warnings prototype is not a historical importer.

## Recommendation

Start with 2025 daily observations for three pilot areas, selecting stations separately for temperature, precipitation and snow. Validate an isolated local import before any production approval. Then expand to 2016–2025 where station continuity and field completeness support it. Keep daily observations permanently rather than deleting them after a rolling year; this remains a small dataset. Do not present ten years as an official climate normal or one year as typical weather. Older history is feasible but requires a station inventory and continuity review before claiming coverage.

## Verified source contract

FMI WFS 2.0 stored query `fmi::observations::weather::daily::multipointcoverage` supports station identifiers (`fmisid`), explicit start/end times and parameter selection. The five-field pilot is `tday,tmin,tmax,rrday,snow`: daily mean/minimum/maximum temperature (degrees Celsius), precipitation (mm), snow depth (cm). DescribeStoredQueries for the daily simple format confirms the default five measures and location selection. Place lookup searches nearby stations; it is discovery, not a durable municipality-to-station mapping.

Read-only annual probes used place Helsinki/Jyväskylä/Rovaniemi, maxlocations=1, 2025-01-01T00:00:00Z through 2025-12-31T23:59:59Z and the above parameter order:

| Returned station | FMISID | Daily tuples | Non-NaN values per field, in parameter order | XML bytes |
|---|---|---:|---|---:|
| Helsinki Kaisaniemi | 100971 | 365 | 365 / 365 / 365 / 365 / 365 | 38,058 |
| Jyväskylä lentoasema AWOS | 137208 | 365 | 365 / 365 / 365 / 365 / 365 | 38,154 |
| Rovaniemi rautatieasema | 101928 | 365 | 365 / 365 / 365 / 0 / 0 | 37,770 |

These counts establish returned non-missing values, not independent meteorological quality certification. Seven-day January probes using those exact IDs found all five fields at Kaisaniemi in 1961 and 2016. Jyväskylä returned no rows in the 1961 sample and all five fields in 2016. Rovaniemi returned no rows in the 1961 sample and only temperatures in 2016. This does NOT establish first/last operating dates or uninterrupted coverage between sampled years. No nationwide station census was performed. Full daily continuity, duplicate dates, response completeness, field metadata and quality availability remain importer acceptance checks.

## Trust rules

- Preserve raw source values alongside normalized numeric values/status. FMI daily precipitation -1 means no rain; 0 means less than 0.1 mm. Snow -1 means no snow; 0 means no snow at the station but snow nearby. NaN means missing. Never sum sentinel -1 values or silently equate trace precipitation to a measured zero.
- Preserve source reporting periods: daily rainfall and temperature extremes do not share a generic local-midnight day. Keep source timestamps/date attribution and field-specific day definitions; do not shift dates using browser time zones.
- Retain station coordinates, elevation if supplied, identity, operating-period metadata and changes. Never splice stations into a seamless trend without disclosing the change.
- Municipality mapping is versioned and metric-specific, with station name, distance and rationale. A station observation is not an area-wide municipality average. Missing snow at a temperature station does not mean no snow in that municipality.
- Start with temperature trends, measured rainfall and snow-depth timelines. Derived frost/hot/snow-day counts require explicit thresholds and valid-day denominators. Do not extrapolate missing periods or claim seasonal onset from a single snowy day.
- No invented quality flags: if the selected response lacks them, record quality as not supplied. Confirm richer source quality metadata before claiming quality-controlled coverage.

## Proposed storage and AI catalogue

One compact WeatherDaily row per station/source-day with five typed values, per-field status/raw sentinel, retrieval/import reference and content hash. Primary key station + source day; add only demonstrated query indexes. Separate WeatherStation, metric definitions, versioned municipality mapping and import provenance. Keep schema descriptions, units, day definitions, permitted joins, missing-value behavior and tested parameterized query examples in a versioned catalogue. Do not embed every numerical row in a vector database. AI tools read bounded SQL aggregates and return coverage, station, period and source citations; no unrestricted model-generated SQL.

Do not duplicate full XML/source descriptions in every row. Keep bounded compressed source batches for audit/recovery only if justified. Current warnings/forecasts remain a separate shared snapshot layer; forecasts are not historical observations.

## Storage and cost estimate

Planning allowance: 200–500 bytes per station-day INCLUDING core table/index overhead, but excluding raw archives, restore history, backups, database baseline, temporary staging and bloat. This is an estimate, not a measured PostgreSQL footprint. Use 365 days/year for illustration; actual imports count leap days.

| Scenario | Rows | Estimated storage | Storage-only/month at $0.35/GB |
|---|---:|---:|---:|
| 3 stations, 1 year | 1,095 | 0.22–0.55 MB | less than $0.001 |
| 50 stations, 10 years | 182,500 | 36.5–91.3 MB | $0.013–$0.032 |
| 300 stations, 10 years | 1,095,000 | 219–547.5 MB | $0.077–$0.192 |

300 is a sizing scenario, not a verified count of suitable FMI stations. All prices USD, before tax; not a quote for the user's current plan. Neon public Launch rates checked today: $0.35/GB-month storage, $0.106/CU-hour compute. Restore history is additional ($0.20/GB-month of changes in the configured window). Account-specific terms and existing usage must be checked before production.

Compute may exceed storage: hypothetical 0.25 CU for 10 extra minutes/day costs about $0.13/month; 0.25 CU for 30 minutes/day about $0.40/month, at Launch rates and 30 days. These are illustrations, not measured job runtimes. Include wake/idle time, retries and backfill separately. Fetch/validate outside the database connection, then batch writes into the existing overnight window; avoid keeping Neon awake while waiting for FMI. Existing workload overlap may reduce incremental compute; no guaranteed zero-cost claim.

## Import/refresh design (not enabled)

Explicit opt-in pilot; pinned station IDs, parameter allowlist, bounded station/year chunks, byte/time/request limits, resumable checkpoints, retry backoff and a shared lease. Stage and validate before publication, retain last-good data, update only changed records. Daily history can run once overnight at a Helsinki-local time such as 03:30, integrated with the existing scheduler and DST-safe deduplication. An initial seven-day overlap and rotating older correction checks are proposals to tune against source correction behavior; do not assume records become immutable after seven days. Cap correction work and expose coverage/last success in admin. Reuse bounded job-history cleanup; retain daily weather facts separately from disposable job logs.

## Before production approval

1. Choose suitable precipitation/snow stations for Rovaniemi and verify station metadata, measurement units/quality and source limits.
2. Rehearse one full year in an isolated local database; reconcile date/field completeness, sentinel semantics, duplicate/revised records, idempotent rerun and interruption recovery.
3. Measure `pg_total_relation_size`, compressed source bytes, import wall time and bounded comparison-query latency. Recalculate costs from actual schema and plan; account for staging, restore history and retained archives.
4. Review three-area UI/AI-tool examples with missing-data cases. Show actual observation period, coverage and station attribution.
5. Obtain owner review before any production import, migration or schedule. No deployment is implied by this research.

## Primary sources

- [FMI daily/monthly dataset](https://www.ilmatieteenlaitos.fi/avoin-data-saahavaintojen-vrk-ja-kk-arvot)
- [FMI WFS access and metadata operations](https://en.ilmatieteenlaitos.fi/open-data-manual-accessing-data)
- [FMI daily value and sentinel definitions](https://www.ilmatieteenlaitos.fi/neuvoja-havaintosuureisiin)
- [FMI observation download guidance and licence](https://www.ilmatieteenlaitos.fi/havaintojen-lataus-kysymyksia-ja-vastauksia)
- [Neon current public pricing](https://neon.com/pricing)

FMI data reuse requires attribution under CC BY 4.0. This plan does not add a paid service or depend on an AI API.


## Local implementation and national rehearsal — 15 October 2026

Owner expanded scope to 2025 plus completed 2026 days. Captured 22 monthly FMI multipoint batches for bbox 19,59,32,71; 164,398 station-day tuples across 270 distinct station IDs, 2025-01-01 through 2026-10-14. This is the FMI station network returned for that bounding box, not a claim that every municipality or every parameter has complete observations. Today is excluded from finished daily history.

2025: 93,272 tuples; nonmissing tday/tmin/tmax/rrday/snow = 71,495 / 71,457 / 71,457 / 65,099 / 62,074. 2026: 71,126 tuples; respective counts = 54,870 / 54,860 / 54,860 / 50,227 / 48,155. Missing fields remain null. The preview shows per-month valid-day counts rather than hiding these gaps.

Local Prisma migration and guarded import completed on 127.0.0.1/suomihaku_local only. Weather tables plus indexes measured 57,753,600 bytes (57.8 MB decimal); gzip capture batches 1,423,179 bytes. An identical rerun made no writes. At the researched $0.35/GB-month rate the measured database footprint alone would be about $0.020/month; this excludes compute, retained versions, restore history and archives. Production was not accessed.

Capture script: `python scripts/fmi-history-capture.py --live` (Python standard library, explicit opt-in). Import: `npx tsx scripts/fmi-history-local.ts` with the existing local environment; cloud hosts/database names are rejected. The capture resumes validated monthly files, writes a manifest only after all requested chunks succeed, and budgets requests/bytes/rows. The local import validates continuity, uses one transaction and publishes only after all rows/stations succeed. Current local builds retain prior snapshots; production incremental correction/retention and durable request coordination are NOT enabled by this prototype. The current tool is a bounded rehearsal, not an overnight production scheduler.

Local review: /en/weather-preview. Location forecasts use POST bodies, no coordinate URL parameters, and no profile/localStorage writes. Consent text explains transmission to FMI. Location cache is process-local, max 64 entries with a new-location budget; not a global production budget. Do not deploy it as shared production caching without the coordinated snapshot mechanism. Geolocation policy is enabled only on the local preview route. All preview API/page entrypoints reject non-local environments.

Coordinate verification: DescribeStoredQueries explicitly supports latlon in latitude,longitude order. A live request for 60.170123,24.941234 returned 60.17012,24.94123. The reader rejects a returned point more than 100 m from its requested point. This verifies coordinate routing, NOT meteorological accuracy or sensor presence. Public docs describe numerical forecast models; the exact interpolation algorithm/current resolution was not established by this response. No arbitrary cache-cell grouping was introduced. Precise coordinates are kept transiently in bounded memory, not database/browser storage. Upstream FMI receives them to answer the query. Coordinate warnings require a separate area-matching implementation: the preview links to the official map instead of assigning the pilot city's warnings to a detected location.

See [AI catalogue](WEATHER_AI_CATALOGUE.md) for units, sentinel meanings, joins, limitations and bounded aggregate SQL. National municipality representation, station relocation review and multi-year climate normals remain explicit future work, not fabricated coverage.

Live local coordinate POST checks passed for Helsinki (60.170123,24.941234 requested; 60.17012,24.94123 returned) and Rovaniemi (66.5039,25.7294 returned unchanged), with 17 forecast time points each. The route uses the existing loopback-aware same-origin guard and bounded request-body reader. Initial direct URL-origin comparison rejected legitimate local requests; that defect was fixed and the actual adapter retested.
