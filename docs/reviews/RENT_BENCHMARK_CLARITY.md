# Rent benchmark clarity — local review, 16 October 2026

Owner requested official source verification, clearer fixed-area calculations, and an advertised-rent comparison. No merge or production deployment authorized for this increment.

## Source verification

An independent bounded GET for metadata and POST for nine cells from Statistics Finland table 15fa matched the locally displayed live database rates exactly for 2026Q2, non-subsidised dwellings, all tenancy agreements, room types 1/2/3+. Rates in EUR per square metre per month:

| Municipality | One room | Two rooms | Three rooms+ |
|---|---:|---:|---:|
| Helsinki | 26.71 | 20.37 | 18.33 |
| Tampere | 21.06 | 15.81 | 14.24 |
| Turku | 19.57 | 14.87 | 13.29 |

Tampere at 30 m² gives 631.80 or 474.30 EUR when changing one to two rooms. This reproduces the user's rounded 632/474 example; it is a category-rate change with constant entered area, not a source mapping error. Checked the displayed Q2 explicitly; live source metadata also lists Q3. No data import or schedule change in this increment.

Source: https://pxdata.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__asvu/15fa.px/
Method: https://stat.fi/en/documentation/documentation-of-statistics/asvu

The documentation defines the average as weighted total rents divided by weighted total floor areas. The number of rooms excludes kitchens. Rent includes water/heating and excludes electricity and usage charges such as sauna/laundry. The dataset does not support a property-specific valuation, exact-floor-area rent average or arbitrary neighbourhood/condition adjustments.

## Official calculator research

Kela's housing allowance calculator estimates support using housing costs, household circumstances, income/assets and statutory limits. It does not estimate market rent; we link to the official calculators rather than implement incomplete benefit rules: https://www.kela.fi/calculators and https://www.kela.fi/general-housing-allowance .

Asuntojen hintatiedot shows municipality/postcode and room-category rent benchmarks, monthly/per-m² units and observation counts for housing-allowance recipients, with a different population from our StatFin series. Do not mix them without a separate coverage review: https://asuntojen.hintatiedot.fi/haku/vuokratiedot .

## Local implementation

Room type is labelled explicitly. A visible note explains that changing it preserves entered area. The illustrative chart heading includes area and room type; native tooltip and collapsed exact-values table expose rate × area. Optional advertised-rent comparison uses the same entered area and selected municipalities:

- Your rate = advertised monthly rent / floor area.
- Percentage difference = ((your rate / published category rate) - 1) × 100.

No fair-price verdict or invented locality adjustments. Missing benchmarks stay unavailable. Zero/invalid denominators and rent values do not calculate. Near-zero numeric differences do not produce misleading 0% above/below labels. Formulas retain cents and explain display rounding. Water/heating basis is explicit; electricity remains excluded. No storage, polling, new API request, dependency, migration or paid service. Existing official-data CSV is unchanged; user-entered listing comparisons are not exported.

## Validation

Lint/typecheck and all 118 unit tests passed. Desktop Chromium, mobile Chromium and iPhone WebKit browser tests passed for presets/custom input, fixed area on room changes, advertised-rate formula, invalid inputs, missing Espoo benchmark and both-theme accessibility. Mobile visual inspection showed no document overflow. Initial browser test needed its selector updated for the new calculation column. Local server's malformed generated prerender manifest was preserved under ignored artifacts and rebuilt; live local source mode restored. No production cache or data touched.

Review: http://127.0.0.1:18790/en/statistics/compare?areas=KU091%2CKU837%2CKU049&year=2025&quarter=2026Q2&rooms=2#housing-heading
