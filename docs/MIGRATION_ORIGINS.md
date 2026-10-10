# Migration origins and residents' countries of birth
Verified against the official PxWeb metadata on 10 October 2026. The owner selected both views. This is source discovery and a proposed dashboard contract, not an implemented importer or published chart.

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
