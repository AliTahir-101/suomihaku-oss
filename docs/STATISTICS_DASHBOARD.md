# Municipality explorer
Status: first population dashboard merged as PR #5 on 10 October 2026. The age/language extension is implemented separately for review; see [demographics](DEMOGRAPHICS.md). This is an incremental M2c delivery, not the complete demographics catalogue or a production launch.

## Useful questions
| Audience | Question | First view | What it cannot establish |
|---|---|---|---|
| Residents considering an area | How large is it, and how has it changed? | Municipality selection, annual population and trend | Housing availability, safety, services or quality of life |
| Local business owners | What is the population context for this location? | Population counts, growth map and comparisons | Customer demand, spending power, footfall or profit |
| Community organisations | Where are populations increasing or decreasing? | Annual change by municipality | The causes of migration or individual needs |
| Journalists and researchers | What figures underlie the map? | Exact tables, formula, edition and source dates | A forecast or causal analysis |

## Implemented source contract
Separate dataset keys population-municipalities-2026 and population-municipalities-2026-fixture preserve the meaning of the original national dataset. Table 11ra, measure vaerak-vaesto, 2020 through the latest permitted completed year (maximum 20). Exactly 308 reviewed municipality codes plus SSS national total: 1,854 cells for 2020-2025. Unknown classifications or missing reviewed coordinates fail closed. The checked-in boundary catalogue does not silently add or remove municipalities.

The job statfin-municipalities-import uses the same shared provider lease, pacing, bounded transport, validation and atomic publication as the national importer. Disabled by default; admin can choose fixture/live, queue a run or set its schedule. A separate local runner must be active. No hosted scheduler has been deployed.

Migration 202610100005_municipalities adds areaCode with SSS default for historical national observations, and replaces the per-year uniqueness index with version/area/year. Existing snapshots are preserved. The next migration, 202610100006_demographics, adds the explicit measure dimension and replaces uniqueness with version/area/measure/year; see the demographics contract.

## Official geography and licence
Sources:
- [StatFin API](https://statfin.stat.fi/api1.html)
- [Municipality boundaries](https://stat.fi/en/services/statistical-data-services/geographic-data/statistical-areas/municipality-based-statistical-units)
- [Geographic interface instructions](https://stat.fi/en/services/statistical-data-services/open-data-and-interfaces/interface-use-of-geographic-data)
- [Open data licence](https://stat.fi/en/services/statistical-data-services/open-data-and-interfaces)

Verified WFS layer tilastointialueet:kunta4500k_2026, not the mutable current-year alias. Fetch with service=WFS, version=2.0.0, request=GetFeature, typeNames=tilastointialueet:kunta4500k_2026, outputFormat=application/json, srsName=EPSG:3067, count=1000 at https://geo.stat.fi/geoserver/tilastointialueet/wfs. Response: 308 features, complete numberReturned/totalFeatures. Official website prose currently lists an older coverage range; the actual catalogue and feature edition were checked directly.

The preparation script validates codes and year, transforms the official projected coordinates uniformly to SVG, preserves polygon holes and records the original SHA-256. Output is about 108 KB uncompressed; no tile service, API key, third-party trackers or paid map dependency. Original capture SHA-256: 61bdf6646e1bc3a4f79d83441bf823f4ada7c8462537b0c94abfd6f8aebbc905. Maintain with node scripts/prepare-municipality-map.mjs <downloaded-official-capture.json>. Review edition changes before regenerating.

Both statistics and boundaries are CC BY 4.0, attributed in the UI. The statistics apply 1 January 2026 divisions to the entire time series, combine merged municipalities, and do not account for partial mergers in earlier years. This is not a historical-boundary animation.

## Presentation and correctness
- Select municipality, year and population count/growth. Map selection and native list update the same area profile.
- Fixed, labelled colour bands keep comparisons consistent across years. Counts are labelled as counts, never density; missing data has its own category.
- Growth is 100 * (current - previous) / previous. Missing inputs or zero denominators yield unavailable. First displayed year lacks an imported previous year and therefore has no annual growth.
- Stored counts remain exact integer strings; display arithmetic uses validated safe integers. Only presentation rates are rounded.
- Trend starts at zero; missing values break the line. Exact table accompanies every chart.
- All municipalities have a comparison table. SSS is never added to the municipality sum.
- Native selectors support keyboard/type-ahead navigation. Small map regions can be selected through the list. No colour-only value lookup.
- Tables and initial charts are server rendered. Removed the shared locale loading boundary because its streamed reveal required JavaScript; existing search processing feedback remains.
- First release uses small native SVG components rather than installing ECharts for a single line and bounded map. ECharts remains a candidate for richer multi-series demographic views after an actual bundle/runtime comparison. No chart-library dependency or LLM cost is introduced.

## Local verification
Run npm run db:generate, npm run db:migrate:local, then npm run stats:import -- --municipalities.
Explicit live import: npm run stats:import -- --municipalities --live.
Use --dry-run for validation without publication (operational sync/lease records still change).
Open /en/statistics. SOURCE_MODE chooses the published dataset; fixture mode is visibly labelled. Missing snapshot and database failure show distinct honest states.

Captured fixture and a separate live import both produced 1,854 cells with hash e4226fe2ed0a5f0034aa4ff6b617f44aa9c4d0dbdaff303e22c8616ea919f51d. Publisher updated 2026-05-29T05:00:00Z. Unit tests reconcile all municipality totals to national totals in every year and check Tampere/Turku samples. Integration covers migration, persisted municipality/year key, repeated no-op and queued municipality job, alongside existing failure/fencing tests.

## Next reviewed layers
| Priority | User question | Candidate | Required acceptance work |
|---|---|---|---|
| Implemented for review | What is the age profile? | 11ra under-15, 15-64, 65+ shares | Decimal units, lossless representation, rounding notes, share-total tolerance, missing values |
| Implemented for review | How diverse are local language needs? | 11ra foreign-language counts/share | Definition distinguishes language from citizenship/background; show aggregate context only |
| Later | What are housing costs? | Official housing price/rent tables | Municipality availability, dwelling type, period, index vs currency, suppressed samples |
| Later | What is the employment context? | Employment/economic activity tables | Working-age denominator, annual vs monthly definitions, comparability and provisional data |
| Later | What is the neighbourhood context? | Paavo postal-code statistics | Match boundary edition, suppression, disclosure controls, separate geography catalogue |
| Later | How do regions compare? | Official region classifications | Reviewed municipality-region correspondence; no overlapping-area sums |

Do not infer personal attributes, purchasing intent or a business opportunity score from a municipality's demographics. Suppressed values stay suppressed; do not reconstruct them from totals. No automatic ingestion of all discovered tables.

## Remaining launch gates
Hosted runner, shared read caching, load/concurrency verification, recovery rehearsal and isolated hosted end-to-end verification remain M2d work. Current server read is bounded and never calls StatFin, but reads Postgres per page request: do not advertise it as ready for millions of simultaneous visitors. Introduce a versioned public read endpoint with short pointer TTL and shared edge caching, then test hits, expiry, stale-version behaviour and outage handling before public launch. No production deployment, paid upgrade, or Neon migration was performed in this increment.
