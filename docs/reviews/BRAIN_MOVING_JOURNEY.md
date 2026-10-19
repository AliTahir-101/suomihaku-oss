# Moving-to-Finland journey — local owner review

Implemented 17 October 2026; not merged or deployed. Local admin preview only.

## Behaviour

A small reviewed checklist runs before model routing. It offers Nordic (Sweden, Norway, Denmark, Iceland), EU/EEA/Swiss, other and unsure branches. It distinguishes Migri residence registration from DVV population/address registration, conditional tax-card needs and Kela assessment. It makes no personal eligibility decision. English, Finnish, Swedish and Russian copy includes numbered steps, source links and attribution.

Only explicit short branch choices are accepted; country of origin is not assumed to be citizenship. Online and document follow-ups retain the active branch. Unrelated questions return to the existing Brain route. This is a bounded first journey, not universal natural-language recognition or a complete immigration adviser. Native-speaker review remains desirable.

No model, search-provider or database calls are made by the checklist itself. Existing authentication and request controls remain. No indexing of the entire InfoFinland site, generated service cards, or PTV ID mappings are claimed.

## Sources and maintenance

- https://infofinland.fi/en/open-data — CC BY 4.0 text reuse; adaptation credited. Images are not reused.
- https://infofinland.fi/en/moving-to-finland/moving-to-finland-checklist
- https://infofinland.fi/en/moving-to-finland/nordic-citizens
- https://infofinland.fi/en/moving-to-finland/eu-citizens/registration-of-an-eu-citizens-right-of-residence
- https://infofinland.fi/en/moving-to-finland/non-eu-citizens

All four source paths have fi/sv/ru equivalents. Source review dated 17 October 2026; next review due 17 November 2026. Once due, the code withholds the checklist and shows a review notice with source links. No automated content approval is implied. Publication dates of each translation are not verified and are labelled accordingly; retrieval/review provenance is retained.

## Verification

287 unit tests passed, including four-language journey choices, online/documents follow-ups, topic switches, ambiguous/negated choices, injection-shaped inputs, expired review, safe citations and local/admin gating. TypeScript and scoped ESLint passed. Source check returned HTTP 200 for all 16 source URLs; this verifies reachability, not perpetual accuracy. Evidence: artifacts/brain-journey-unit.log and artifacts/brain-journey-sources.json.

Local HTTP GET /en returned 200. Interactive browser check remains incomplete: existing tabs became internal error pages and browser security policy rejected control of their URL protocol. No authentication bypass or alternate browser workaround attempted. Owner should open a fresh local URL and review rendering and language quality. No release build or production readiness claim.

## Owner review

Open http://127.0.0.1:18790/en#ask as the local admin. Ask “I just moved to Finland. What should I do first?”, reply “EU”, then “Can I do that online?” or “What documents do I need?”. Try Other, Nordic and Not sure, and repeat in /fi, /sv and /ru. A new unrelated question must leave the checklist flow.
