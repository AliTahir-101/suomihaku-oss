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

