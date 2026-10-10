# Named mother tongues and interactive charts
10 October 2026. Implemented for review; no production deployment.

StatFin table 11rm supplies registered mother tongue, sex, municipality and year. We select total sex, all 308 municipalities plus Finland, 2020–2025, Finnish, Swedish, Sami, Russian, Estonian, Ukrainian, Arabic, English, Somali, Persian/Farsi, Chinese, Albanian, Kurdish, Urdu and Hindi. Total population and foreign-language total are also imported. This is a curated selection, not all 169 source categories.
17 language coordinates × 309 areas × 6 years = 31,518 observations. Query each year separately (5,253 cells), validate metadata before and after, require consistent source revision across slices. Exact integer tokens and status are preserved. The live import matches the fixture semantic hash d8e7bfa40ada35f6c9fab50e45c8f1f8509ae0292caeaebe0a45eeda990640ff.
Source capture: 10 October 2026; publisher revision: 1 April 2026; licence CC BY 4.0. Fixtures are raw selected JSON-stat2 responses, not synthetic estimates. Endpoint: https://pxdata.stat.fi/PxWeb/api/v1/en/StatFin/vaerak/11rm.px
The 2026 regional classification applies to the time series, matching the bundled map. Do not silently migrate boundaries.

Counts below 10 are confidential in this table. Source status ... becomes suppressed/null; . becomes missing/null. UI says Withheld or Unavailable. Never derive withheld counts from residuals or substitute less-suppressed figures from table 11ra. Registered mother tongue is not nationality or language proficiency.
Language shares use the total from the same 11rm snapshot/year. Its revision can differ from the 11ra four-group overview, and the UI explains that distinction.
Additive migration 007 adds languageCode to the observation identity. Existing measures default to SSS. The disabled statfin-languages-import job supports the same protected controls, mode isolation, fencing and atomic publication as other StatFin jobs.

Run npm run stats:import -- --languages for fixtures; add --live for explicit official reads into the guarded local DB. Dry-run does not publish observations but records operational status.
The dashboard provides fifteen named map layers, count/share table and selectable history, plus clickable/keyboard-selectable donut charts for the existing broad age/language composition. Named languages overlap neither each other nor totals, but the selected list is incomplete, so it is not shown as an exhaustive pie.
Rendering uses native React/SVG and bundled boundaries: no paid chart library, hosted map tiles or per-view provider API calls.
Immediate map tooltips show municipality, measure, year and value. Escape dismisses; touch uses area selection; exact tables and dropdowns provide keyboard/non-hover alternatives. No new chart dependency.

## Further statistics worth exploring
Prioritized proposals, not new imports:
1. Table 11re: single-year ages and sex for age pyramids and reviewed five-year groups. Distinguish fixed/current geography from 11rf reference-year geography.
2. Housing costs: rent/price by period, dwelling type and available geographic detail; no invented values for absent municipalities.
3. Employment and main activity: actual employed/unemployed measures with their proper denominator; working-age population is not employment.
4. Household/family composition: support local context for families and older people living alone.
5. Education and income: preserve person/household, median/mean and nominal/real distinctions.
6. Births/deaths and domestic/international migration: explain population change without claiming causation from correlations.
7. Paavo postal areas: demographics, education, income, housing, workplaces and households. Edition-aware boundary joins and dataset-specific suppression are required.
8. Projections: clearly labelled scenarios with assumptions, not certain forecasts.

Choose one use case/table at a time and apply the integration playbook. Do not ingest the entire API catalog automatically.
