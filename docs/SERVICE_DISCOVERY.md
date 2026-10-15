# Service discovery — local review

Implemented on `codex/service-discovery`; not merged or deployed.

## Scope and interpretation

The existing services page now combines nine help categories, the existing municipality/region coverage filters, and searchable service-language selection. Work, education, families, housing, business, health, social services, youth and migration are entry points into provider-declared PTV service classifications. This is not an eligibility recommendation.

`src/lib/ptv/service-classes.json` records the official v12 service-class metadata retrieved on 2026-10-15: all three pages, 229 unique entries, source and CC0 provenance. Descendants follow parent URIs, never a code-prefix guess (P1 must not match P11). Official API reference: https://docs.palvelutietovaranto.suomi.fi/api-documentation/v12/.

`discovery-languages.json` contains the 75 distinct declared service-language codes found in the current published local national snapshot during this review. It is a reviewed selection catalogue, not a claim that these are all languages PTV could ever support. When updating it, inspect distinct `serviceLanguages` only in the published live build, review new codes and localized labels, and commit the catalogue with provenance. Do not derive service languages from description translations. Taxonomy updates likewise require complete pagination, unique-code validation and ancestry regression tests.

Missing classifications or language declarations remain visible in unfiltered results but cannot satisfy a corresponding filter. Empty results do not establish that help is unavailable. Service-level language declarations do not guarantee the language of every linked contact channel; the page asks users to confirm with the provider. Existing municipality, regional and nationwide coverage semantics are retained.

## Cost and correctness

Filtering and counts run in SQL, with 20 services per page and existing bounded connection readers. Filters survive pagination, connection links and publisher expansion. Publication-version cache keys include both filter dimensions; a new published build cannot reuse prior-build results. No live provider calls, facet scans, AI requests or new subscriptions are added to page requests.

Apply migrations `202610150002_service_discovery` and `202610150003_discovery_statistics` before an approved release. They add partial GIN indexes over the two small JSON arrays and collect planner statistics. Both were applied only to local Docker Postgres. Index storage measured 540,672 bytes combined. A representative live-build P10.1 + English ordered 20-row SQL query measured 155 ms then 106 ms locally after analysis; this is not a production latency guarantee or an end-to-end benchmark.

## Validation

- Lint, TypeScript and 95 unit tests passed.
- Full local disposable-database integration suite passed, including category descendants, exact language matching, coverage intersections, cache separation/reuse, publication changes and bounded readers.
- Desktop and mobile browser flows passed: category + municipality + language, next page, service connections, empty results and invalid selection rejection. Both themes passed filter accessibility and horizontal-overflow checks.
- Next.js streaming can return HTTP 200 before a not-found boundary resolves; browser tests verify the rendered not-found state and absence of unfiltered cards rather than assuming a late HTTP 404.
- Linux OpenNext Cloudflare Worker build passed. Existing vendor Edge-runtime and middleware-deprecation warnings remain.

Review: http://127.0.0.1:18790/en/services?category=work&municipality=091&serviceLanguage=en

Production data, refresh schedules and deployment are unchanged. Owner review is required before merge.
