# Municipality comparison — owner review

13 October 2026. Implemented and tested locally; not merged or deployed.

## Scope and trust

- Compare two to four municipalities, using one common reference year and the reviewed `alue_23_20260101` classification. Mismatched boundaries or units fail closed. Earlier years use the 2026 classification; they are not a reconstruction of historical boundaries.
- Population, annual population growth, three published age shares and four broad registered-mother-tongue groups. Missing/withheld values remain absent, and growth requires the previous year in the same snapshot. This first comparison does not rank individual languages.
- Age percentages are not multiplied into invented person counts. Language shares use their own snapshot's denominator. People remain whole numbers. Tiny nonzero percentages display `<0.1%` (or `>-0.1%` for a negative change), rather than zero.
- Source update and import dates are separate and visible in expandable details. Fixture mode is labelled demo data. Preliminary status propagation is supported by the comparison contract, but the current adapters still reject unreviewed source flags; this is not a claim that preliminary data has been imported.
- PTV links open services for each municipality. No service-count quality score, safety ranking or causal inference is introduced.
- Searchable choices, explicit Apply, shareable query parameters, scroll-preserving navigation, four interface languages and responsive horizontal table scrolling. A missing/incompatible snapshot produces an unavailable state, never fabricated fallback figures.

## Database and query contract

`20261013090000_statistic_precision` widens observation values from DECIMAL(21,1) to DECIMAL(38,12). Existing whole-person and range constraints remain. Storage precision does not permit arbitrary new metrics: new adapters must explicitly validate source units, decimals, bounds and statuses and extend database constraints when necessary. Values beyond the supported scale must be rejected by their adapter, not silently rounded.

Only the selected municipalities and required measures are queried. Three observation queries project five fields, include SQL LIMIT with an overflow sentinel and cap history at a 20-year budget. The national map geometry and full language cube are not sent to this page. Stored versions remain immutable; comparison uses each current published snapshot and displays their distinct source dates.

## Local verification

- 66 unit tests passed; lint and TypeScript passed.
- Full disposable-database integration suite passed, including classification mismatch, selected-area isolation, SQL read limits, 12-decimal round trip/rollback and database rejection of fractional population counts.
- Linux OpenNext/Cloudflare application build passed in an isolated container with no environment files or production access. Existing upstream middleware deprecation and Next edge-runtime process.cwd warnings remain; no runtime deployment is claimed.
- Local real-data migration passed: 2,494,506 observations before and after, aggregate value sum exactly 1,832,158,625.2 before and after (only the displayed decimal scale changed).
- Browser: searched/selected Helsinki, Tampere, Espoo and Turku; applied 2025 and 2020; verified missing 2019 base means unavailable 2020 growth. English, Finnish, Swedish and Russian headings and localized numbers checked, plus light/dark and 390px mobile viewport. No page-wide horizontal overflow on mobile.

## Rollout and rollback

Owner review is required before merging. Production is unchanged. The numeric ALTER can rewrite/lock this large table: rehearse on an isolated Neon branch, measure duration and schedule the production migration explicitly before rollout. A read during the local migration timed out and showed the unavailable state; reloading after completion recovers. Do not promise zero downtime or run this schema change during a live refresh.

Rollback the UI by reverting the application change while retaining the widened column (old code can read it). Do not narrow the column once higher-precision values exist: that would round data. No destructive down migration is provided. No external datasets were imported by this change.

## Review locally

Use http://localhost:18789/en/statistics/compare . Port 18789 is the current Next development preview; the older Worker preview on 18788 does not include these changes. Try 2–4 places, change the year, inspect source details and open the municipality service links.
