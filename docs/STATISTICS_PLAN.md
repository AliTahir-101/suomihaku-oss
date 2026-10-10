# Statistics Finland integration plan
Status: researched design and source evidence captured on 10 October 2026. Adapter, schema, scheduler and charts are NOT implemented yet. Read with [data model](DATA_MODEL.md), [API playbook](API_INTEGRATION.md) and [review gates](TESTING_AND_REVIEW.md).

## Product decision
Build a selected statistical catalogue, not a mirror of all StatFin. Each approved indicator answers a user question, has a reviewed definition and fits a bounded import. The job iterates every ENABLED catalogue entry due for refresh, and every planned slice within that entry. Discovery can suggest new datasets; it never automatically publishes them.

Visitors read our published database snapshots/cache. They do not call StatFin or trigger refreshes. Charts and deterministic analysis require no LLM. Adding one dataset should normally mean a catalogue entry, fixtures, acceptance examples and review, not a separate ingestion system.

```mermaid
flowchart LR
  A[Reviewed dataset catalogue] --> B[Scheduled or manual job]
  B --> C[Metadata and bounded slices]
  C --> D[Validate complete snapshot]
  D --> E[Atomic publish in Postgres]
  E --> F[Versioned read API and cache]
  F --> G[Interactive chart and accessible table]
  D --> H[Failure: retain last good version]
```

## Verified provider facts
Use public PxWeb v1: GET metadata, POST explicit selections with json-stat2. Current endpoint structure and configuration are documented in [Statistics Finland API instructions](https://statfin.stat.fi/api1.html). Some older examples on that same page use obsolete codes or limits; inspect actual responses.

A direct GET to https://pxdata.stat.fi/PxWeb/api/v1/fi/?config returned maxValues=120000, maxCells=120000, maxCalls=40, timeWindow=60 on the review date. Treat these as ceilings observed today, not a service guarantee. Recheck before enabling the deployed job.

The first approved candidate is 11ra, whole-country population on 31 December, 2020–2025. Its current dimension codes are alue_23_20260101, contentscode and timeperiod_y. The response declares a 1 January 2026 regional division applied across the series. Do not derive codes from translated display names.

Use the publisher's [CC BY 4.0 terms](https://stat.fi/en/about-us/get-to-know-statistics-finland/legislation/terms-of-use): attribute Statistics Finland, dataset, reference period, retrieval date and link; identify our filtering/calculations. Preserve source notes. Never render source-provided HTML directly.

## Catalogue contract
One version-controlled definition per selected slice family:

| Field | Purpose |
|---|---|
| key, adapterVersion, definitionVersion | Stable internal identity; reviewed changes |
| provider, database, subject, table | Allowlisted exact provider endpoint |
| enabled, languages | Opt-in refresh and reviewed labels |
| dimensionBindings | Provider code to period/geography/measure role |
| selections, periodPolicy | Explicit areas/measures, fixed start and permitted new years |
| expectedUnit, decimals, statuses | Validation, never guess from values |
| classificationVersion, comparabilityNotes | Geographic/definition changes |
| maxCells, maxBytes, maxRequests, deadline | Hard run ceilings |
| refreshPolicy, reconciliationInterval | When to check and reread history |
| licence, attribution, sourceUrl | Provenance and reuse policy |
| independentlyVerifiedSamples | Acceptance evidence |

First release uses one entry, one area and one measure. After review, enable a rolling end year discovered from metadata with a fixed start year and maximum 20 periods. An unfamiliar dimension/measure/area or unit needs review. New periods within that approved policy can be added automatically. Expansion to cities, employment, prices or housing requires a separate definition and source review.

## Adapter and job boundaries
Planned TypeScript modules:
- src/lib/statistics/catalogue.ts: typed approved definitions; no arbitrary user URLs.
- src/lib/statistics/providers/statfin.ts: inspectMetadata, planSlices, fetchSlice.
- src/lib/statistics/jsonstat.ts: pure decode/normalize/validate functions.
- src/lib/statistics/import.ts: orchestration, leases, staging and publication.
- src/lib/statistics/read.ts: bounded getStatistic contract and deterministic metrics.
- scripts/statistics.ts: local CLI calling the same domain services.
- workers/statistics-import/: small scheduled Worker entry, separate from the Next request path.
- src/components/statistics/: client chart island and server-rendered table.

Separate HTTP transport from parsing and persistence so fixtures exercise the same import path. No Python service, OpenSearch, vector store, browser scraper or new always-on VPS is needed for this integration.

Planned commands: stats:inspect, stats:import --dataset=population-fi --mode=fixture --dry-run, explicit --mode=live --dry-run, then explicit live publish to a named dev target. These are designs, not runnable commands today. Default remains fixture and local database; production needs its own protected release configuration and credentials.

## Refresh algorithm
1. Acquire a database-backed provider lease with expiry, heartbeat and fencing token. One active importer across CLI and scheduled processes; do not hold a database transaction during HTTP.
2. Create a sync run. Load enabled/due catalogue entries, enforce total run budget, then fetch metadata for each.
3. Validate required codes, units and planned cardinality. Compute a canonical metadata signature including classification and meaning, separately from volatile retrieval times.
4. Compare provider update hints and our last successful checks. They help scheduling but are not row-level change feeds. For the small M2 slice, refetch the entire selected history each due run to catch corrections.
5. Plan disjoint slices only if needed, usually by period and area. PxWeb cubes are partitioned by selections, not assumed to expose cursor pagination. Record the complete expected coordinate set before fetching.
6. Fetch, decode and validate every slice. Detect repeated, missing and unexpected coordinates. If metadata/revision changes during a multi-slice run, discard staging and retry later; never mix editions.
7. Hash canonical coordinates, raw/numeric values, statuses, units and semantic metadata. Exclude fetch times. Same content is a no-op publication; record a successful check without duplicating observations.
8. In a short transaction, verify fencing token and expected previous version, write the validated version/observations, and move currentVersionId. A lease-lost or stale run cannot publish.
9. Commit successful check/run status, refresh version-pointer cache and emit safe metrics. Cache-refresh failure queues a retry; database publication stays valid. TTL bounds the time readers may see the previous version.
10. Release the lease. On failure preserve currentVersionId and lastSuccessfulPublishAt; record lastAttemptAt and a sanitized error independently. A newly added table cannot make an existing table disappear.

For larger later datasets: refresh recent periods at each due check, plus a scheduled complete reconciliation of the APPROVED historical window. Change notifications and an unchanged timestamp alone cannot guarantee old corrections are absent. An unexpected deletion or schema change is quarantined until reviewed.

## Transport and spending limits (our initial design)
One provider request in flight; reserve the next permitted call in shared Postgres state before dispatch, at least 3 seconds apart. Include retries and metadata calls. All importer entry points share the lease and throttle. An operator running an unrelated external client is outside that coordination.

Start with <=10,000 cells/request, <=2 MiB decoded response, <=12 requests including retries per run, <=120 seconds total and <=15 seconds per HTTP attempt. Enforce streaming byte limits, not only Content-Length. Maximum two retries on network/429/5xx, jittered backoff; honor Retry-After by deferring if it exceeds the remaining run deadline. Do not retry schema errors or other permanent 4xx.

HTTPS and fixed pxdata.stat.fi paths only, redirects rejected, no credentials needed for this public table. No source text can change the plan. Cache no error response as a good dataset.

Initial deployed schedule: check the small annual series weekly, with an optional check after its expected release. Document the next due date and manual re-run. Enable only after manual live dev import, recovery tests and isolated hosted runtime verification. No schedule has been created. As the catalogue grows, due times and per-run budgets spread work; introduce a durable queue only if measured runs no longer fit.

## Database design and meaning
Implement the existing blueprint through Prisma migrations; never alter production from local startup.

| Entity | Minimum responsibilities |
|---|---|
| Source | Publisher, authority, host, licence and policy check |
| Dataset | Catalogue key/definition version, selection, refresh policy, current version pointer |
| DatasetVersion | Content hash, source revision/update, retrieval time, validated publication status |
| Dimension / Member | Exact provider codes and labels, role, order, classification version |
| Observation | Version, canonical coordinate, exact decimal string/NUMERIC, raw value, status, unit and reference period |
| SyncRun | Attempts, counts, planned/completed slices, safe failure, successful check/publish timestamps |
| ProviderLease | Expiry, fencing token, next allowed call and owner |

Use UUIDs, UTC timestamptz, foreign keys and unique(dataset, contentHash)/unique(version, coordinate). Bind dimension definitions to the version (or store an immutable definition snapshot) so a changed label cannot rewrite historical meaning. Index actual indicator/geography/period reads. Current+previous published versions are enough initially; rejected payload retention is bounded. Never delete a referenced snapshot.

Decode JSON-stat using id, size and category.index, including object or array index representations. Resolve flattened positions by documented dimension order, then create keys from sorted provider-code pairs. Validate product(size), exact cardinality, index continuity and finite values; sparse data must explicitly account for missing cells. Do not infer missing=zero. Map only documented status symbols; preserve unknowns and reject publication until mapped. This first table documents "." as missing, but that does not establish a universal suppressed-value convention.

For the population measure, numbers must be non-negative safe integers with unit "number", zero decimals. Store count as an exact decimal, expose its string form, and display as people based on the reviewed measure definition. Future decimal measures require a lossless numeric decoding strategy before acceptance; do not convert already-rounded JS numbers back to strings and call that exact.

Separate:
- referencePeriod: year of the observation / 31 December;
- sourceUpdatedAt: publisher-supplied revision timestamp;
- retrievedAt: when we fetched it;
- lastSuccessfulCheckAt: when validation last succeeded;
- publishedAt: when our current snapshot changed.

The first JSON response's English labels coexist with extension.px.language="fi". Preserve this discrepancy in provenance; do not silently use that extension to label the UI Finnish. Verify requested/observed labels and keep locale fallback explicit.

## Read contract and analysis
getStatistic accepts only catalogue indicator, approved geography and bounded periods. It returns dataset/version ID, definition, unit, classification, reference periods, exact value strings or null+status, source links and timestamps. Invalid filters return a clear 400; unavailable data returns an honest empty/unavailable state. No public import route or unbounded SQL endpoint.

A single response reads the pointer and observations from one consistent version. Cache by catalogue definition + version + locale + filters. Public responses contain no importer credentials, internal raw error or private data. First release can use a short pointer TTL (five minutes) and long-lived immutable version results. Measure database wakeups before introducing additional infrastructure.

Deterministic analysis:
- absolute change = current - previous for comparable observed periods;
- percent change = 100 * (current - previous) / previous, unavailable for zero/missing denominators;
- shares require an explicitly compatible numerator/denominator;
- do not average percentages or sum overlapping areas;
- identify seasonal adjustment, preliminary status, inflation basis and boundary changes where relevant;
- round only presentation, expose formula and inputs with version IDs.

First chart: population trend and exact table. Any change summary is calculated from those same observations. No forecasts, causal claims, eligibility advice or generated commentary in M2.

## Interactive chart choice
Recommend **Apache ECharts**, adopted through a narrow internal React component after a small runtime/bundle test. This is a fit decision, not a claim that one library is universally best.

| Option | Fit for Suomihaku | Decision |
|---|---|---|
| Apache ECharts | Rich dashboard interactions; modular imports; SVG or Canvas; ARIA descriptions and patterns | Preferred for the planned dashboard |
| Recharts | React-oriented; documented accessibility layer with keyboard navigation | Strong fallback if ECharts integration or bundle cost is unacceptable |
| Chart.js | Canvas charts; accessibility requires explicit fallback content | Viable, but less aligned with our initial small SVG view |

References: [ECharts modular imports](https://echarts.apache.org/handbook/en/basics/import/), [renderers](https://echarts.apache.org/handbook/en/best-practices/canvas-vs-svg/), [ARIA and decals](https://echarts.apache.org/handbook/en/best-practices/aria/), [Recharts accessibility](https://github.com/recharts/recharts/wiki/Recharts-and-accessibility), [Chart.js accessibility](https://www.chartjs.org/docs/latest/general/accessibility.html).

Implementation constraints:
- Import only line/bar, grid, tooltip, legend, ARIA and SVG renderer needed by M2. Lazy-load on Statistics only; never add chart code to Search.
- A small direct wrapper avoids a second React-wrapper dependency. Instantiate in a client effect, clean up ResizeObserver/events and dispose on unmount; test Strict Mode remounts.
- Server-render title, source, summary and an accessible table. The chart progressively enhances it. Chart failure or JavaScript disabled leaves useful data.
- Use native labelled filters and a table/CSV alternative for every mouse-only interaction. ARIA descriptions alone are not complete keyboard accessibility.
- Dark/light colors use our design tokens; honor reduced motion; use patterns/labels as well as color. Preserve filters when the appearance changes.
- No HTML tooltip rendering of provider text, remote scripts, embedded third-party analytics or arbitrary formatter code.
- Initial chart cap: 200 points, five series; limit/aggregate with a reviewed rule before rendering. No misleading point dropping.
- Record compressed incremental JS size, browser memory and interaction measurements on desktop/mobile. Investigate >150 KiB additional compressed JS; decide with measured evidence rather than a marketing bundle number.
- Pin an exact reviewed ECharts version only when installing; run npm audit and the Linux OpenNext/Worker/browser checks. No new chart package is installed by this planning PR.

## Local testing and operator experience
One developer inspector (local only initially) must show catalogue definition, planned query, source/normalized/stored/rendered sample, snapshot hash, slice counts, revision and last failure. Remote environments return 404 until operator authentication exists. Production gets structured logs/alerts first, not a public admin shortcut.

Fixtures are the default. Keep a tiny real capture with query, licence, capture time, hash and independently read expected values, plus clearly synthetic malformed/revision fixtures. Live import is explicit; dry-run may fetch but writes no rows or publication pointer. Never reset the local database as an import step.

Acceptance tests:
1. Known 2020, 2023 and 2025 values match publisher CSV, stored values, API and chart table.
2. Dimension permutation and label changes preserve coordinates; unknown units/codes stop publication.
3. Zero, missing, suppressed and unknown statuses remain distinct; decimals stay exact where supported.
4. Repeat identical import no-ops; corrected past year creates a new complete version.
5. Slice failure, timeout, oversized stream, 429 and exhausted budget preserve last good snapshot.
6. Two processes, stale/expired lease and crash after staging cannot publish mixed/older data.
7. Failure during publication rolls back; cache refresh failure recovers within documented TTL.
8. Desktop/mobile keyboard, light/dark, reduced motion, empty/error/no-JS, CSV and source-link behavior.
9. Rebuild and run on local Cloudflare; then isolated hosted preview using only dev data/resources.
10. Operator demonstrates restore to previous snapshot and re-run without duplicate data.

## Reviewable delivery order
- M2a: this plan, six-cell evidence and catalogue contract. Owner reviews meaning and scope.
- M2b: pure adapter, fixtures, schema and transactional importer; tests prove correctness locally.
- M2c: bounded read contract, inspector, ECharts spike, trend/table and deterministic change summary.
- M2d: manual live dev import, isolated hosted verification and recovery rehearsal; then deploy the reviewed scheduled runner.
Each PR gets self-validation, evidence and owner approval before merge. The existing post-M1 hosted foundation gate remains required before broad feature expansion. M3 search remains separate.

## Cost and operational limits
One shared refresh serves all visitors; six values take negligible storage, but database compute/wakeups, Worker requests and logs still count. Public StatFin data does not mean unlimited upstream traffic. Track source calls/bytes, import duration, no-op ratio, snapshot size, read-cache hit rate, DB connections, last success and pending schema reviews.

Avoid an always-on job server. Use local Node/Docker for development and one scheduled Cloudflare Worker for deployment, subject to its measured execution limits and then-current plan. No paid resource is provisioned here. The overall EUR 50 monthly MVP ceiling includes the rest of the product; this design cannot promise a fixed bill under unbounded traffic. Set platform spending alerts and per-run caps, and check current hosting/Neon pricing when provisioning. No LLM cost is needed for these statistics features.

First source contract: [StatFin population specification and captured evidence](integrations/STATFIN_POPULATION.md).

## Implemented M2b increment
The approved population importer and admin controls are now implemented; see [actual behavior and deviations](STATFIN_IMPORTER.md). This supersedes planned-only statements for that slice. Public charts/read API and hosted scheduling remain pending.
