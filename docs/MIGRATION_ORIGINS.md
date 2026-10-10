# Migration origins and residents' countries of birth
Verified against the official PxWeb metadata on 10 October 2026. The owner selected both views. The initial source discovery below is preserved; implementation and verification status follows at the end.

## Two distinct questions
1. **Recent arrivals:** where people lived immediately before immigrating to Finland. This includes Finnish citizens returning from abroad. It is not nationality, ethnicity or the number of residence permits granted.
2. **Residents' countries of birth:** the country-of-birth distribution of people resident at year end. It includes people who arrived many years ago. Country of birth is not proof of nationality, identity or language.

Never infer either from mother tongue. Never join aggregate tables to invent country-by-age-by-municipality cells that the source does not publish.

## Verified tables and dimensions
- [11a9: immigration/emigration by departure or arrival country, age and region](https://pxdata.stat.fi/PxWeb/api/v1/en/StatFin/muutl/11a9.px): 1990–2025; 208 country/aggregate categories; 22 geographic categories including national, mainland, regions and Åland aggregates; sex; total plus eight age bands (0–14, 15–24, 25–34, 35–44, 45–54, 55–64, 65–74, 75+); immigration, emigration, net migration. Select immigration explicitly.
- [11rp: country of birth by age and sex, region](https://pxdata.stat.fi/PxWeb/api/v1/en/StatFin/vaerak/11rp.px): 1990–2025; 210 country/aggregate categories; 22 geographic categories; sex; total plus sixteen age bands (five-year bands through 70–74, then 75+); population 31 December.
- [11rq: country of birth by sex, municipality](https://pxdata.stat.fi/PxWeb/api/v1/en/StatFin/vaerak/11rq.px): 1990–2025; 309 areas (national and 308 municipalities), same 210 country/aggregate categories; sex; **no age dimension**.

All three currently use timeperiod_y, valtio_19_20190101, alue_23_20260101, sukupuoli_9_20180101 and contentscode. The first two also use ikaryhma_10_20180101. Metadata availability does not replace response/footnote validation.

## First useful dashboard
Separate tabs: Arrivals during the year / Residents at year end.
Default national view, latest complete year; allow region, year and available age bands. Show a horizontal top-ten chart with exact counts and a keyboard-accessible table. Selecting a country displays its 2020–2025 trend. Municipality view enables the resident-country table and explicitly disables age filtering.

For arrivals, rank actual departure countries, excluding continental totals and Unknown. For residents, offer all countries (including Finland) and foreign-born residents (exclude Finland); label the selection. Show Unknown separately. Keep aggregates out of rankings using reviewed country membership, not a regex or label capitalization guess. Preserve historical classifications rather than silently merging predecessor states.

Fix the top-ten cohort from the selected year when drawing multi-year comparisons; do not imply a changing yearly rank describes the same ten countries. Show Others only where an exact unsuppressed residual is valid. Missing/withheld values remain absent, never zero. Avoid percentage-change claims from a zero baseline or small suppressed cells.

## Implementation gates
Add typed country and age dimensions to observation uniqueness through an additive migration; current language-specific uniqueness cannot store these cubes correctly. Implement separate source adapters and disabled admin jobs, metadata and unit checks, bounded year slices, same-snapshot denominators, geographic versioning, provenance and revision handling. Capture source fixtures with hashes and attribution.
Validate national totals, at least three country/age cells and one regional slice against the official response. Test suppressed values, unknown categories, ranking ties, time-series cohort stability and geographic limitations. Then verify desktop/mobile, keyboard, screen-reader tables and free SVG charts on the Cloudflare runtime.

A first release can use national/regional age trends plus municipality resident origins. Municipality-level arrivals broken down simultaneously by departure country and age are not established by these three tables.

[Official migration methodology](https://stat.fi/en/documentation/documentation-of-statistics/muutl) explains concepts; retain source notes and statistical definitions in the UI.

## Implemented origin increment (10 October 2026)

`/[locale]/statistics/origins` now provides both views, top-ten country links, a fixed selected-country 2020–2025 trend, available regional age filters, and municipality birth-country comparisons without invented ages. Full exact country tables and per-year source dates remain available without JavaScript. Residents default to excluding Finland, with an explicit inclusion option. Unknown and suppressed values stay distinct. No percentages, synthetic Others or zero-baseline growth claims are displayed.

Typed countryCode/ageCode dimensions extend observation uniqueness through migrations 010 and 011; 011 adds the explicitly allowed immigration count measure. Previous migrations remain unchanged. Each year is a separately versioned, atomic dataset, with six annual slices per scope. Different years may have different source revisions; dates are displayed. The window is deliberately fixed to 2020–2025; a new year/classification requires review and fixtures.

Three disabled monthly admin jobs (`statfin-origins-arrivals`, `statfin-origins-birth-regions`, `statfin-origins-birth-municipalities`) process one year per tick and requeue until six years finish. Re-running a failed job starts the window again; unchanged years are no-ops. A standalone `npm run stats:origins` imports the captured window; add `--live` for official responses, or one scope to narrow it. Local database guards apply. No cloud scheduler is deployed.

All 18 annual slices have been imported through both fixture and live transports into isolated local source-mode keys: 1,042,380 observations per mode. Counts per year are 37,440 arrivals, 71,400 regional birth-country and 64,890 municipality birth-country cells. These include aggregates needed for reconciliation. The importer checks coordinate sets, reviewed categories, units, value/status validity, complete country sums, before/after metadata and existing publication fencing. Incomplete/suppressed groups are not claimed to reconcile.

The expanded statistics table plus indexes measured 846 MB after the fixture origin import (including earlier statistics), before adding the live copy. This is not a promise of fitting a free Neon tier. Local fixture/live duplication, repeated canonical coordinates and immutable history add storage. Measure hosted retention, compact archival and query plans before cloud scheduling. Public origin reads fetch only a selected area/age/year and selected-country trends; the admin preview is limited to total country/all-age cells.

See [origin review](reviews/ORIGINS.md) for test results and unresolved release gates.

## Statistical units and age
The arrival table counts **moves**, not distinct individuals; one person may appear more than once in a year. Age is age at the move. The resident tables count people at year end. The UI uses scope-specific table/chart units and preserves the distinction. See Statistics Finland's [migration quality report](https://stat.fi/en/documentation/documentation-of-statistics/muutl), sections SIMS 3.5 and 4 (checked 10 October 2026). Country of birth follows the registered historical source classification, not an inferred nationality or ethnicity.
