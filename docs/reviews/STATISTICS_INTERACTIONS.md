# Statistics interactions and shareable filters

Implemented locally for owner review. Not deployed.

## Changes
- Memoize searchable option lists and avoid equivalent popup-position updates. Scroll the options container rather than calling scrollIntoView on the document.
- Reuse population indexes, year lists, series and Intl number formatters instead of reconstructing them on each selection.
- Keep the selected boundary overlay and add a small locator ring for tiny municipalities such as the default Helsinki. Data fill colours remain unchanged.
- Preserve municipality, year and measure in query parameters using native replaceState. This does not trigger a server navigation or reset scroll; reload restores validated choices. Invalid/unavailable values fall back to Helsinki, growth and the latest published year. Replacing history deliberately avoids a browser-history entry for every chart adjustment.

## Cache decision
Statistics filters operate on a snapshot already loaded into the browser. They do not need separate API requests or edge cache entries. Services already use validated URL filters for bounded server reads. No Cloudflare cache policy changes are included.

A future shared public-data cache should key by published dataset version and normalized query, use bounded expiration, invalidate on successful publication, and exclude identity/session/admin responses. Avoid a blanket cache-everything rule or treating arbitrary query strings as a cache strategy. Locale-specific HTML and RSC responses require their own framework-compatible cache handling.

## Validation
- 53 unit tests passed, including valid/default/invalid URL-filter cases.
- Lint and TypeScript checked.
- 10 focused desktop/mobile browser checks passed: searchable selectors, keyboard selection, existing directory/origin controls and graph selection, initial map selection, shareable filters, reload restoration, and no document/RSC request during municipality/year/measure changes.
- Local visual review of Helsinki in light/dark themes.
- Test environment: local Next development server with deterministic fixtures at port 18790. These checks are not a production performance benchmark or a guarantee for all devices/live dataset sizes.
- An initial browser invocation unintentionally included the full desktop dependency suite; it was stopped after unrelated admin-job and named-language failures. Full-suite success is not claimed. Focused tests were then rerun with --no-deps.

Review locally: http://127.0.0.1:18790/en/statistics

## Section loading follow-up
Adapted Barakah Stories' Suspense/skeleton pattern. Statistics renders its introduction before the data boundary; public service and origin navigation have keyed loading boundaries. Theme-aware placeholders use a gentle opacity animation, a translated status in all four languages, and reduced-motion opt-out. No artificial delays or progress percentages. In-browser statistics filter changes retain their charts and do not show fake loading.

Streaming requires JavaScript to reveal the completed boundary. A noscript link preserves query filters and requests plain=1, which awaits the data before rendering without a loading boundary. The existing no-JavaScript statistics table check passed through this fallback. A temporary local-only preview was used to inspect the design and removed before commit. Initial checks found and fixed the no-JavaScript streaming regression; source data and database read contracts are unchanged.
