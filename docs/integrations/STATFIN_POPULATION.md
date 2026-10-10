# StatFin population: first integration specification
Status: source evidence captured; importer and database publication not implemented.
Owner/milestone: Suomihaku M2. Capture date: 10 October 2026.

Question: How has Finland's year-end population changed?
Endpoint: https://pxdata.stat.fi/PxWeb/api/v1/en/StatFin/vaerak/11ra.px
Publisher table: https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11ra.px/
Definition: Population at the end of the statistical reference period, whole country.
Selection: alue_23_20260101=SSS; contentscode=vaerak-vaesto; timeperiod_y=2020,2021,2022,2023,2024,2025.
Unit: provider "number", decimals 0; reviewed display label "people".
Source updated: 2026-05-29T05:00:00Z, as supplied; not the fetch date.
Regional classification: 1 January 2026 across the series. Municipal comparisons are excluded.
Licence: [Statistics Finland CC BY 4.0 terms](https://stat.fi/en/about-us/get-to-know-statistics-finland/legislation/terms-of-use).
Auth: none. No provider secret or production data.

## Evidence
[JSON-stat2 capture](../../tests/fixtures/statfin/population-2020-2025.json), [query](../../tests/fixtures/statfin/population-query.json), [metadata](../../tests/fixtures/statfin/metadata.json), [publisher CSV](../../tests/fixtures/statfin/population-publisher.csv) and [hash manifest](../../tests/fixtures/statfin/manifest.json).

The selected JSON values were manually compared to a separate CSV export from the same publisher endpoint:
| Year (31 December) | People |
|---|---:|
| 2020 | 5533793 |
| 2021 | 5548241 |
| 2022 | 5563970 |
| 2023 | 5603851 |
| 2024 | 5635971 |
| 2025 | 5652881 |

This checks decoding against another publisher representation; it is not an independent census audit. Database/API/chart comparison is still outstanding.
The metadata fixture is reserialized JSON; text files have canonical LF endings. The CSV preserves its UTF-8 BOM. Hashes identify the saved files, not a claim of byte-identical network transport.

## Contract
Canonical identity is the sorted combination of provider dimension codes and selected values, scoped to dataset definition/version. Store exact count strings and NUMERIC, with separate raw/status. "." is documented missing; unexpected status meanings block publication. This real slice contains observed values only; synthetic missing/revision/failure fixtures must be added in M2b.

Full selected-history refresh detects corrections. Hash normalized content/semantic metadata; identical import records a successful check without a new version. Stage every planned cell and atomically swap the published pointer; failure leaves prior snapshot unchanged. Keep current+previous version. No pagination needed for these six cells.

HTTP/run limits, lease/fencing, scheduling, caching, inspectability and test gates are specified in [the statistics plan](../STATISTICS_PLAN.md). Current API config was directly checked: 40 calls/60 seconds, 120000 cells. Our proposed cap is one request per 3 seconds and 10000 cells/request. No automated refresh is active.

Open issues before publication: the response's extension language is fi despite English labels; metadata uses a dated geography dimension. Pin the approved definition and verify semantic consistency rather than silently remapping. A future extra year may be accepted only under the reviewed bounded period policy.

Acceptance sample positions include 2020, 2023 and 2025. Add tests for all values, permuted dimensions, historical correction, a repeated no-op, missing values, rejected schema/unit change, partial failure, stale leases and rollback. No importer tests are claimed by this specification.
