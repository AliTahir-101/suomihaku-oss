# Municipality overview review

Status: implemented locally on codex/municipality-overviews; not merged or deployed.

## Scope

Comparison pages have an On this page navigation row for people/languages, employment, housing and services. Municipality names link to individual overviews. The Explore Finland menu includes a searchable overview entry. Overview pages group population, age and registered mother tongues, then reuse the existing employment trends and housing charts. Services link to the existing municipality-filtered directory rather than inventing local service counts.

English, Finnish, Swedish and Russian interface text is included. The searchable GET form also works with JavaScript disabled. Invalid municipality codes return 404. Each overview has its own canonical and language alternatives. Only the overview index is added to the sitemap for now; individual pages remain reachable from comparison links and the picker. No bulk crawl expansion is part of this change.

## Data and cost

No migrations, imports, additional schedules, polling, paid services or new external API calls. Published-version caches and existing readers are reused. Readers now accept one to four municipalities, while the comparison form still requires two to four. SQL projection and LIMIT remain enforced; the economy budget scales with selected municipality count. Browser props contain selected-area data, not the national corpus.

Population, age and language groups use their latest shared year on the 2026 classification. Employment retains its own 2025 classification and latest published year. Housing retains its own quarter, size and coverage; Espoo-Kauniainen combined data is not attributed to Espoo. Missing or withheld values are never replaced with zero. Broad language groups are explicitly labelled, with a link to the complete statistics page. Source details remain expandable.

## Local review

- http://127.0.0.1:18790/en/statistics/compare?areas=KU091,KU837&year=2025
- http://127.0.0.1:18790/en/municipalities/KU091
- http://127.0.0.1:18790/en/municipalities/KU049 (housing not published individually)

Try section links, searchable municipality selection, theme and language changes, housing controls and service links. Long-page section links jump immediately instead of competing with smooth-scroll animation during rendering.

## Verification

93 unit tests, lint, TypeScript and documentation checks passed. Disposable local PostgreSQL integration passed, including projected and SQL-bounded single-municipality population/economy reads. Targeted desktop/mobile Playwright checks cover section navigation, scope, missing housing, both themes, accessibility, invalid codes, translated metadata and the no-JavaScript picker. Linux/OpenNext Worker build passed (existing framework warnings remain). Full unrelated browser suites are not claimed. Production and its schedules were not changed.
