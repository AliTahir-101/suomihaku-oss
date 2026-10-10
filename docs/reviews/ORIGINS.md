# Origin views review

10 October 2026. Awaiting owner review; no merge or deployment authorization.

## Implemented
Recent-arrival origins and resident countries of birth, 2020–2025 trends, top ten, year/region/age filters and municipality country-of-birth view. Exact tables, unknown values, source periods and unsupported municipality age breakdowns are explicit. Native forms and links work without JavaScript.

Annual source snapshots publish independently under the existing provider/job leases. Three disabled admin jobs advance one year per tick. Existing country/age uniqueness and allowed immigration measures have additive migrations. Captured official fixtures include source attribution and SHA-256 hashes.

## Evidence so far
- Lint/typecheck passed.
- Fresh database applied all 11 migrations; integration checks passed origin no-op, failed-import preservation, stale job rejection and source-mode isolation, alongside the existing suites.
- 34 desktop/mobile Next browser tests passed, including source/view filters, unsupported municipality ages, no-JavaScript use, light/dark accessibility and existing admin controls.
- All 18 annual live source imports succeeded and matched fixture content hashes: 1,042,380 observations in each source mode.
- Linux OpenNext build and all 34 desktop/mobile local Cloudflare Worker browser tests passed after the admin metadata-only fix (59 seconds). Combined CI d33a7b3 passed (run 38081916489); the later PTV comparison fix has a separate final CI gate. No hosted verification is claimed.

## Failures found and fixed
- An editing encoding failure truncated the statistics page. Restored its tracked content and reapplied the small link change in UTF-8; typecheck and browser navigation passed.
- Initial origin import rejected the new measure under an older database constraint. Added migration 011; no applied migrations were edited.
- Browser tests exposed ambiguous implicit select labels. Added explicit accessible names; filters and no-JavaScript tests passed.
- Full-data admin preview loaded excessive country/age rows. An initial total-country/all-age filter passed Next testing but still hit the three-second database statement limit in the local Worker with both source modes loaded. Origin admin summaries now read snapshot metadata only; selected public charts retain scoped observation queries. The complete Worker browser rerun then passed.
- Concurrent desktop/mobile admin tests raced on the same captured sign-in token. Mobile now depends on desktop, retaining parallel independent tests. Local captured-mail test quotas were cleared only for the test admin and local client before the successful complete rerun. Authentication limits were not relaxed.

## Limits
No hosted runner or deployment; no municipality arrival-by-country-by-age claim. Historical country categories are not merged. Annual publication is atomic per year, not one transaction across the entire history. The reviewed window remains fixed to 2020–2025. Storage/retention and cloud capacity require measurement before enabling recurring jobs. PTV full-capture verification is tracked separately.

Fixture integrity: all 21 captured JSON files now use documented LF-normalized SHA-256 checks so Windows/Linux clones verify identically; 33 unit tests pass. Added a guarded read-only national PTV verifier for publication, relationship gaps, geographical queries and storage.

Final source-definition review corrected arrivals from people to moves (including repeat moves by the same person). Age is age at the move. Resident views retain people units. Browser regressions check both labels. See the [source-definition note](../MIGRATION_ORIGINS.md). Latest-head CI is authoritative in [PR checks](https://github.com/AliTahir-101/suomihaku-app/pull/8/checks).


## Label clarification — 11 October 2026
Owner review correctly identified that “Unknown country: 117 / Total, all countries: 51,121” could be read as numbers of countries. These are observation values (moves), not category counts. The arrival labels now say “Moves with unknown origin” and “Total immigration moves”. Resident views explicitly say “Residents with unknown birth country” and “Total residents (including Finland-born)”. Values and source queries are unchanged. Country chart links and filter submissions now preserve scroll; desktop/mobile regressions passed in both local production Next and Cloudflare Worker runtimes.


## Chart interaction review — 11 October 2026
The municipality map, demographic rings and population/demographic trend points now share a styled tooltip. Native SVG title hover labels were removed. Details include place, reference year, measure and units; pointer hover, keyboard focus and touch activation are supported. Escape or an outside tap dismisses details. Trend markers have larger pointer hit areas. Accessible exact-value tables and the municipality selector remain available; the map does not add hundreds of keyboard stops.

Origins now call the ranking “countries of previous residence” and explicitly state that counts follow the selected area, year and age group. Named language counts explain that they are residents with that registered mother tongue, and unavailable percentages no longer produce an incomplete sentence. Source values are unchanged.

Validation: lint, TypeScript, 34 unit tests and 47-document checks passed. All 38 desktop/mobile browser tests passed against the rebuilt local Cloudflare Worker, including accessibility checks, no-JavaScript tables, scroll preservation and focus/hover/tap/Escape tooltip behavior. Browser review also confirmed the official arrivals values read “Moves with unknown origin: 117” and “Total immigration moves: 51,121”.

Failures corrected before the passing rerun: an early test attempt could not connect during rebuild; SVG trend circles needed an explicit image role; removing a map tooltip under the pointer could immediately reopen it (now suppressed until re-entry or explicit activation). Local captured-mail test quotas were reset only for the test admin/local client; authentication policy was unchanged. National PTV verification is still running and PR #8 remains unmerged.


### Follow-up: unobstructed chart selection
Owner review found that floating map/line details obstructed chart selection. The shared component now reserves a details strip above map, line and bar plots; activating details does not overlay plotted values. Pie/donut tooltips retain floating placement. Added focus/hover/tap details for demographic share bars, named-language history, origin rankings and annual origin columns. Server-rendered origin charts pass only serializable display details; source queries and country navigation are unchanged. Regression coverage checks tooltip bounds above the plot and continued municipality selection while details are visible. Verification: 39 of 40 checks passed in the full local Worker suite. The remaining mobile assertion read two viewport rectangles during smooth scrolling; measuring both in one frame removed that test race, and its focused mobile rerun passed. All 40 checks are therefore covered, including desktop/mobile accessibility and bar interactions. Lint, TypeScript and documentation checks passed. Visual review confirmed the map remains clear and confidential bar values remain labelled Withheld.
