# Public directory caching and crawler policy

14 October 2026 — implemented for owner review; not deployed.

## Behavior

The national directory reads its current published build from Postgres on every request. Public directory JSON may then be reused from the Cloudflare Workers Cache API for five minutes. Keys include source mode, build ID, page and all directory filters. A new publication immediately has a different key. Locale is intentionally absent: the shared payload contains the publisher's translations; each request renders its own interface language.

Only unsearched directory pages 1–50 are eligible. Free-text searches and related-service requests bypass storage. SQL row/relationship limits and overflow disclosure remain unchanged. Entries over 1 MiB are neither accepted nor stored; expired, malformed and failed cache responses fall back to the normal reader. Missing publications and database errors are not cached. The cache is opened only in production Workers; local Node and integration tests retain normal database behavior.

No rendered HTML, security nonces, cookies, sessions, authentication or admin data enter this cache. This is a named Worker cache, not a new public endpoint or subscription. It is local to each Cloudflare data center and may evict entries. The fresh publication-pointer query still uses the database; this does not promise that Neon will sleep, eliminate cold reads, prevent all concurrent duplicate reads, or impose a spending cap.

Pagination links omit empty filters and the redundant page=1 parameter. Existing incoming links continue to work. This applies to the national directory; the legacy pilot fallback is unchanged.

Production robots.txt disallows GPTBot and ClaudeBot (training crawlers). General search crawling remains allowed, subject to existing private-route exclusions. OAI-SearchBot, Claude-SearchBot and user-requested retrieval agents are not blocked by these additions. Non-production remains disallowed. Robots directives are voluntary: user-agent strings are not proof of identity, and this is not a firewall, country block or authentication control.

## Validation

- Unit regressions cover cache hits, build/filter/mode separation, expiry, future/malformed/oversized responses, unavailable cache, database failure, oversized output, URL encoding and crawler groups.
- Full isolated local database suite passed, including national PTV publication/recovery and database-enforced read budgets.
- Local Wrangler/workerd test passed using synthetic public JSON: two reads for three requests, with the repeated request served from cache and a changed publication forcing a read.
- All 78 unit tests, lint, typecheck and documentation checks passed. Linux Next/OpenNext build passed; npm reported zero dependency vulnerabilities. Existing Next middleware deprecation/Edge Runtime warnings remain.
- No production data or hosted cache was touched. Hosted traffic/cost improvement has not yet been measured. GitHub Actions remains billing-disabled.

Repeat the runtime test with `npx wrangler dev --local --config tests/workers/public-directory-cache.json --ip 127.0.0.1 --port 18917`, request `http://127.0.0.1:18917/`, require HTTP 200 and `passed: true`, then stop the process. It has no database binding or remote resources. Do not deploy this test worker.

After an approved release, compare service-route database load, response times, error rates and crawler traffic over comparable windows. Roll back the code if errors increase. No new paid service or plan is required.

## References

- [Cloudflare Workers Cache API](https://developers.cloudflare.com/workers/runtime-apis/cache/)
- [OpenAI crawler identities](https://developers.openai.com/api/docs/bots)
- [Anthropic crawler controls](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler)


## Version-aware related and statistics caching — local review, 14 October 2026

This follow-up supersedes the original five-minute/unrelated-only policy above. It is not merged or deployed yet.

- PTV directory and related-service JSON use a 24-hour maximum retention. A fresh catalogue pointer is read on every request. Keys include mode, immutable build, all filters, page and the excluded service ID. UUIDs are normalized. Unknown/out-of-coverage services throw and are not stored. Searches and pages after 50 bypass caching. Organisation-wide sharing is intentionally avoided because exclusion changes counts and page boundaries.
- Population, demographic and language observation reads use a separate statistics cache keyed by dataset, immutable version, row budget, area and language filters. Comparison components cache each dataset independently; named-language comparisons include their version, municipalities, year and language selection. Decimal values are serialized as exact strings, never floating point. Null and status are preserved. Publication dates and lastCheckedAt come from fresh metadata, not cached rows.
- The common bounded JSON implementation retains a 1 MiB ceiling and failure fallback. Large payloads may bypass storage; they are never truncated to fit. SQL read limits remain intact. No private/admin/auth/HTML data is stored. Existing sampled PTV metrics add only kind=directory/related, with no identifiers; statistics does not emit directory metrics.
- Language APIs and their browser fetches use no-store. This prevents an unversioned browser/proxy response from hiding a newly published snapshot. The server-side versioned cache still avoids observation reads. Map memory holds at most six layers until reload; there is no continuous polling or promise that an already-open view updates itself.

### Why no scheduler purge?

Importers stage and validate data, then publish by changing the dataset pointer. Readers first resolve that pointer and use its ID in the cache key. A successful changed publication naturally selects new entries; an unchanged refresh reuses the same entries; a failed/staged import leaves last-good entries usable. Each comparison reader resolves its own dependencies and retains classification/common-year checks. An in-flight request can finish with the version it resolved; independent sources are not a globally atomic release.

Old cache objects are unreachable from requests using the new pointer and expire/evict naturally. A rollback to an unchanged retained snapshot can reuse its entries. Published snapshot content must be immutable: corrections require a new version, never an in-place edit. Code changes to the cached payload or query meaning require a namespace/key revision; this release bumps PTV to v2 and starts statistics-v1. For emergency removal, unpublish or publish a corrected snapshot; do not assume a local cache.delete call purges every Cloudflare location. Hyperdrive publication-pointer reads must retain query caching disabled.

24 hours is a maximum, not guaranteed residence or zero-cost service. Workers cache is per data center, may evict earlier and does not coalesce concurrent misses. The pointer/metadata still queries Postgres. No paid product, migration, production data modification or scheduler enablement is part of this work.

The update notice observes published version IDs returned by existing user-driven language requests only. It makes no requests of its own: no polling, focus checks, timers, SSE or separate version endpoint. An idle page cannot discover a publication until an existing request observes it. Unchanged versions and unrelated datasets do not trigger a notice. Refresh is explicit and preserves URL filters. This does not claim every dataset is monitored continuously.

Local validation: 82 unit tests, full isolated database integration suite, lint, typecheck and documentation checks passed. Desktop and mobile browser tests verify unchanged/new-version behavior, absence of a separate version request and filter preservation. The local Workers runtime verifies miss/hit/new-publication behavior for PTV and statistics; warm reads avoid observation/entity queries while retaining fresh publication metadata. Exact decimal values, suppression, pagination/exclusion, row budgets and independent dependency invalidation are covered. Final isolated Linux Next/OpenNext build passed with zero reported dependency vulnerabilities; existing middleware deprecation and framework Edge Runtime warnings remain. No production changes or extra services. Actual production savings remain unmeasured.
