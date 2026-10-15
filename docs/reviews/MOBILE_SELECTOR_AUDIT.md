# Mobile selector audit — 16 October 2026

The shared iPhone touch fix is already deployed through PRs #68/#69. This follow-up found no additional application defect.

## Coverage

| Page | Searchable selectors tested per browser |
| --- | ---: |
| Services (category, municipality, region, service language) | 4 |
| Population/languages (municipality, year, map, age trend, language trend/history) | 6 |
| Origins (view, area, year, age) | 4 |
| Comparison (four municipalities, year, employment measure, flat size, quarter) | 8 |
| Weather (municipality, station, year) | 3 |
| Local admin (14 job panels; no saves or job runs) | 27 |

All 25 public searchable controls and 27 available admin controls passed touch selection and stored-value checks in mobile WebKit and Chromium. Public controls also passed search/no-match/selection checks. Form submission verified Services and Origins URL filters, comparison municipality and language selections, and the native weather-hour value/output. The native hour picker uses the browser's select UI; its OS picker wheel was not manually exercised on a physical iPhone. Nearby-location touch behavior is separately covered by `selector-touch.spec.ts`.

Finnish, Swedish and Russian Services municipality searches passed in WebKit in addition to the English audit. This is localized smoke coverage, not every page/locale combination. Static pages have no dropdown controls; header language links and theme buttons are not dropdowns.

Tests used the populated local review app at port 18790. Admin authentication used verified local capture-mail mode: no real email, production admin access, schedule saves or job runs. Browser engines emulate mobile input; these results are not a physical iPhone 16 Pro certification.

## Repeatable public audit

Install the local test browsers with `npx playwright install chromium webkit`. Set `E2E_BASE_URL` to the populated local review app and `E2E_SELECTOR_AUDIT=1`, then run `npx playwright test selector-sitewide --project=iphone-webkit --project=mobile --no-deps`. The explicit opt-in avoids requiring full imported data in ordinary fixture-only test runs.

Early audit failures came from test setup: native weather options were included in global option counts, dependent filters were changed in sequence, hydration replaced nodes while the harness read parent elements, and local comparison submission exceeded the default five-second assertion. The final tests scope popup options, reset dependent selections, wait for populated controls, use stable accessible field names rather than generated IDs, and allow bounded submit completion. No application changes were made to mask those failures.

Validation: the initial corrected public audit passed all 50 control checks; local admin checks passed 54. The finalized repeatable suite passed all 12 tests (53.9 seconds), covering all public pages and form submissions. Lint and typecheck passed. No production deployment is needed for this test/documentation-only change.
