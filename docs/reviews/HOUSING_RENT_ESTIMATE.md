# Housing rent estimate — local review

Removed the repeated visible €/m² rows and the median/range graphic from the housing section. Published rates remain in the grouped bar chart and collapsed exact-values table, with explicit missing municipality notes. Added a collapsed floor-area estimate using the selected room category and quarter: published average €/m² multiplied by entered m², rounded to whole euros for display. The estimate is not an offer, prediction, or additional-charge estimate. Missing rates never become zero. Input is bounded to 10–500 m². Existing source data and exports remain unchanged; calculated estimates are not added to exports.

All four interface languages supported. The estimate chart mounts only when expanded. No added data queries, external calls, dependencies or paid services.

Validation: lint, typecheck and diff whitespace checks passed. Two populated-local Playwright tests passed (desktop Chromium and iPhone WebKit), testing 50/100 m² math, missing Espoo data, empty/out-of-range input, no extra API requests on size edits, and light/dark accessibility. Physical iPhone testing is still available for owner review. Browser test is opt-in via E2E_HOUSING_ESTIMATE=1 and E2E_BASE_URL.

Local review only. Nothing merged or deployed.

Preset follow-up: added 30, 40, 50 and 70 m² buttons (50 default) and a custom-size input. Flat category and quarter remain visible; wording explains neighbourhood/building variation and residential-only scope. Updated browser regression verifies each preset calculation, selected state, custom input and category changes. Lint/typecheck and desktop/iPhone WebKit checks passed. Still local-only.

Custom input clipping fix: reproduced the left focus-outline clipping inside the overflow container. Added a padded field wrapper, 44px minimum input height, readable internal padding and explicit theme styling. Desktop and iPhone WebKit regression checks passed, including focus clearance and both-theme accessibility; targeted lint passed. Visually checked the focused input after repair. Local only.
