# Public directory cache: initial production measurement

Measured 14 October 2026, shortly after release. This is an early baseline, not a causal experiment or billing forecast. No load test, production database query, configuration change or new service was needed. Read-only Cloudflare analytics supplied the evidence.

## Release and windows

Caching first deployed at 14:38:18 UTC (17:38 Helsinki). Connection-link correction deployed at 14:45:49 UTC (17:45 Helsinki), main commit 8b70d50912f489c8ba434bd4ab395923b7b3b95f.

Compared half-open ten-minute windows on 14 October:

- Before: 14:20–14:30 UTC / 17:20–17:30 Helsinki.
- After: 14:40–14:50 UTC / 17:40–17:50 Helsinki.

The after window includes a second deployment and our release checks. Recent analytics can arrive late and adaptive datasets may be sampled. Counts are the values returned at measurement time, not final billing totals. Do not extrapolate these ten minutes into monthly savings.

## Observed results

| Metric | Before | After |
| --- | ---: | ---: |
| Website Worker requests | 2,529 | 3,428 |
| Worker execution errors | 0 | 0 |
| Production Hyperdrive queries | 22,156 | 28,596 |
| Hyperdrive result bytes | 642,694,875 | 854,687,602 |
| Average Hyperdrive query latency, reported ms | 8 | 8 |
| Derived queries per Worker request | 8.76 | 8.34 |
| Derived result bytes per Worker request | 254,130 | 249,325 |

Requests rose about 35.5%; raw query volume rose about 29.1%. The ratio of queries to Worker requests fell about 4.8%; result bytes per request fell about 1.9%. These are whole-application ratios, not request-level joined service measurements. Traffic mix, sampling, warm-up and release tests confound attribution. Zero execution errors does not prove that every page had data: the app can render a graceful fallback with HTTP 200.

The internal cache-key path reported 5 hit, 3 miss, 2 stale and 3 none events with requestSource=edgeWorkerCacheAPI. This is evidence that the deployed Cache API is being used and has returned hits. It is NOT a website-wide hit ratio: the categories can include different cache operations, and this is a tiny sample. Normal HTML remains private/no-store because it contains fresh CSP nonces.

External request user-agent totals in the after window included 2,238 claiming ClaudeBot and 975 claiming GPTBot. User-agent strings do not establish verified identity. New robots directives are voluntary and may not yet have been re-fetched. No country or firewall block was applied.

## Main gap to investigate next

Sampled Worker telemetry estimated 2,950 service-page invocations, of which 2,550 carried a nonempty related field (about 86%). A separately queried deep-page group estimated 380 requests; groups can overlap and must not be summed. Requests with related-service lookup currently bypass the public JSON cache. This makes organisation navigation a strong candidate for the next optimization.

However, the related values are REDACTED in telemetry. A distinct-value result of 1 describes the redaction placeholder, NOT one organisation/service. We cannot infer repeat frequency or UUID validity from these values. The GraphQL clientRequestQuery field is also unavailable under the current zone entitlement. Do not upgrade the plan or log raw queries to overcome this limitation.

## Next steps, in order

1. Preserve this baseline; repeat on completed, comparable windows after the release settles (prefer a full 24-hour window, excluding deployment periods). Use per-request ratios and route mix, not only total database queries.
2. Add a small structured public-directory outcome event if more attribution is needed: hit/miss/expired/cache-error, bypass reason (search/related/deep/runtime), bounded response-size bucket and reader duration. Use existing sampled logging; never emit query text, service IDs, cookies, emails, tokens or connection strings. Do not increase sampling automatically. Test each outcome and review before deployment.
3. Measure repeated organisation requests before extending caching. If justified, cache bounded public organisation results by published build and validated coverage/page, while retaining the selected service identity outside shared results. Do not remove row limits, cache arbitrary search strings or reuse data across builds. The correctness of excluding the selected service must be regression-tested.
4. Recheck crawler traffic after directives have had time to propagate. Prefer verified crawler controls if traffic continues to drive costs; preserve search discovery and user-requested retrieval. No broad US block.
5. Only then claim an improvement, using comparable periods and provider billing/compute evidence. Current metrics do not establish Neon CU-hours or euro savings. Keep PR33 refresh verification separate.

## Repeatable data sources

Cloudflare GraphQL POST /graphql, existing connector; no extra service:

- Account workersInvocationsAdaptive: filter scriptName=suomihaku-app and datetime_geq/datetime_lt; sum requests/errors. Do not mix other Workers into the denominator.
- Account hyperdriveQueriesAdaptiveGroups: filter configId=YOUR_HYPERDRIVE_ID and the exact same time window; count, avg queryLatency, sum resultBytes, group eventStatus. This reads provider metrics, not Neon itself.
- Zone httpRequestsAdaptiveGroups: filter zoneTag=YOUR_CLOUDFLARE_ZONE_ID; external traffic must use requestSource=eyeball. Cache operations must separately use the internal /__public-directory-cache/ prefix and requestSource=edgeWorkerCacheAPI. Never combine internal operations with visits.
- Worker observability telemetry query: dry=true; service=suomihaku-app, event.path ends_with /services, cpuTimeMs exists; aggregate only. Existing head sampling is 0.1; report sampled/estimated counts accordingly.

References: [Hyperdrive metrics](https://developers.cloudflare.com/hyperdrive/observability/metrics/) and [Workers metrics](https://developers.cloudflare.com/analytics/graphql-api/tutorials/querying-workers-metrics/).

## Privacy-safe outcome measurements — implemented for review

The next patch emits one `public_directory_cache` event after each cache pipeline call in production. Fields are schema=1, outcome (hit/miss/expired/invalid/read_error/bypass), write (not_attempted/stored/oversized/error), bypass (none/search/related/deep_page/runtime_unavailable), readerFailed and durationMs. The emitter explicitly projects these fields. No query text, identifiers, cache keys, URLs, payloads or exception messages are emitted.

Duration covers the cache pipeline, including a reader on misses and cache writes; it excludes the preceding publication-pointer lookup and cache-open operation. Missing-publication and pointer-query failures occur before this event and are not measured by it. read_error includes malformed JSON/oversized cached responses. runtime_unavailable combines a missing runtime cache with cache-open failure. If multiple bypass conditions apply, precedence is search, related, deep page. A successful expiry fallback is not a failed request.

Existing Worker head_sampling_rate=0.1 is unchanged. Logs are sampled observations, not exact request totals or a spending cap. This adds a small log event to sampled production invocations under existing observability usage; it does not add a subscription, guarantee zero incremental usage, or promise euro savings. No request payload logging is added. Logger failures are swallowed without changing a successful response or masking the original reader exception.

After approval/deployment, filter existing Worker logs by event=public_directory_cache and schema=1. Compare outcome, write and bypass counts within identical completed windows. Compute hit share among eligible attempts separately from bypass share among all measured calls. Compare duration distributions by outcome, and readerFailed separately. Do not use these events to infer repeat identity: identifiers are deliberately absent. Existing aggregate Cache API metrics can establish cache reuse without retaining user searches.

Validation: 81 unit tests and full disposable local database integration passed; local workerd reported miss/hit/miss for repeated/new-publication keys. Tests verify fixed event fields, absence of sensitive test values, observer failure isolation, reader failures, write failures, oversized responses and bypass precedence. Static checks passed before the final documentation update. Linux build evidence is recorded in the review PR. No production deployment or change to caching policy is included.
