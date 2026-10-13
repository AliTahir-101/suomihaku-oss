> Historical design/review: the standalone explorer reader and its verification scripts were removed on 13 October 2026. The current service graph uses the PTV directory and connection readers. Commands below describe historical evidence, not current instructions.

# Connected Finland review

First bounded graph explorer requested by the owner. Separate from PR #8; do not merge this feature without owner review.

## Implementation
`/en/statistics/explore` connects a selected municipality to population, age groups, registered mother-tongue groups and PTV service examples. Nodes update a linked detail/chart panel; chart selection updates the statistics year. Services show real publisher/channel relationships and official links. Existing conventional dashboards remain linked.

The client receives selected-area series and capped service examples, not raw national source payloads. Cytoscape.js 3.34.3 is the only new package (MIT); no paid APIs, provider requests from the browser, database migrations or production deployment.

## Earlier tree prototype (superseded by owner reference)
- TypeScript and lint passed; 35 unit tests passed including graph endpoint/cap checks.
- Linux OpenNext/Cloudflare build passed locally.
- Initial 24 browser checks passed: all desktop regression checks plus the new mobile interactions and no-JavaScript checks. Selected-area resident values match the existing captured fixtures exactly (Tampere 263,337 in 2025; 241,009 in 2020).
- Accessibility checks passed in light/dark modes. Chart detail boxes stay outside the plotted area. Missing values are unavailable, not manufactured zeros.
- Final local Cloudflare Worker regression: **44/44 desktop and mobile checks passed** (11 October 2026), including selecting chart bars with the keyboard.
- Dark/light full-page review screenshots saved as `connected-finland-dark.png` and `connected-finland-light.png` in the task visualizations directory. Local preview: http://localhost:18788/en/statistics/explore.
- CI and the national live capture for prerequisite PR #8 are separate gates; this report does not claim they have finished.

## Limits
This is the first connected explorer, not an unlimited Obsidian-style graph. At most five service examples and two channels per service; named-language and origin views remain in their existing dashboards. No claim that municipality coverage means an office is physically located there. No causal or service-demand claims based on demographics. Source content may be Finnish/Swedish in the English interface. Hosted caching, load testing and deeper category navigation remain future work.

## Obsidian-style network revision — 11 October 2026
Replaced the original tree with a force-directed canvas, real municipality/region/source connections, selected-area detail nodes, searchable node selection, group switches, force sliders, drag/pan/zoom and linked charts. The dark network surface works within either application theme. Positions are not geography or a similarity score.

TypeScript, lint and all 37 unit tests pass. New tests check real regional/source edges, endpoint integrity, service caps and null-versus-zero annual values. Dependency installation and production audit report zero advisories. The first revised Linux OpenNext build and desktop network interactions/accessibility passed. A full run was initially started before the preview was ready; the next run passed 21 desktop checks but its synthetic admin email hit the unchanged hourly rate limit, preventing dependent mobile checks. The final rebuild and full rerun are in progress; earlier tree screenshots and 44-test results above do not constitute verification of this revised renderer.

The subsequent desktop pass exposed an admin query timeout with populated national data. PR #8 now replaces multi-parent nested previews with SQL-limited reads and adds executed-SQL budget regressions. The network reader reuses the same bounded snapshot helper. Final combined browser verification is pending after these fixes. Root lockfile SHA-256: `7CE79C973960F110F5F0856BD6FD74B648A64B2D5A7568973F538BE73F07961D`. Prisma schema validation and migration SQL generation passed; no database changes are introduced by the network.


### Final force-network browser result
After the request-read safeguards, the combined local Cloudflare preview passed **44/44 browser checks** on 11 October, including desktop/mobile network interaction, linked charts, light/dark accessibility, conventional charts/maps/origins, no-JavaScript content and admin controls. All 38 unit tests passed. The new screenshot is `connected-network-dark.png`; the older tree screenshots are superseded. The subsequent additive PTV inbox migration is separately undergoing CI/live verification. No production capacity claim or merge approval for this PR is implied.


### Usability and motion revision
Replaced the two node-search controls with one plain-language topic selector, a single place form, immediate population facts and secondary display settings. Added pausable ambient drift, short chart entrance motion, live reduced-motion support, offscreen/hidden-page suspension, stronger button/wheel zoom and cursor-offset HTML point labels.

Validation: 38 unit tests, lint and typecheck passed. The Linux OpenNext build passed. Four targeted desktop/mobile Cloudflare browser tests passed (11.9 seconds), covering default/selected values, years, place navigation, service links, zoom buttons and real wheel gestures, motion pause and reduced-motion changes, light/dark accessibility, responsive layout and no-JavaScript content. The initial wheel test fired a single event while the renderer was settling page scroll/sampling wheel input; the corrected test uses a short real wheel gesture. The updated PR CI remains a separate gate. This usability revision is not merged and requires owner review.


### Actual point motion, close-up labels and matching themes
The previous whole-canvas drift was too subtle and stopped while hovering the graph. It is replaced by bounded animation of individual point positions and their connected edges. Hovered/selected/dragged points remain stable; pause, reduced motion, visibility and offscreen suspension limit unnecessary work. The animation is illustrative, not new statistical data.

Wheel zoom now uses a pointer-anchored normalized gesture (about 2.2x for a 100-pixel wheel delta), and buttons use 2x steps. Close-up points contain centered labels; visual review caught oversized cards, which were reduced before review. Canvas, line/text contrast and controls follow light/dark/system preferences.

Source validation: lint, typecheck, documentation checks and 38 unit tests passed. The first browser pass exposed different mouse-wheel delta scaling in touch-device emulation; the desktop test verifies a single strong wheel gesture, while both viewport tests verify button zoom and close-up labels. Final rebuilt browser results are recorded below.

Final result: Linux OpenNext/Cloudflare build passed and all **4/4 targeted desktop/mobile browser checks passed** (11.0 seconds). These verify actual point-position changes, pause/resume, desktop wheel zoom, button zoom and close-up labels, light/dark canvas colours and accessibility, linked values, responsive layout and no-JavaScript content. A visual review confirmed compact centered labels at close zoom. Screenshot: `explorer-motion-labels-light.png` in the task visualizations directory. These focused checks do not replace the remote PR CI gate. PR #9 remains unmerged for owner review.


### Owner-approved slower zoom follow-up
On 11 October the owner approved PR #9 conditional on successful verification and requested half the zoom speed. Wheel sensitivity is now 0.004 (formerly 0.008); buttons/keyboard use square-root-of-two increments. Two gestures cover the previous single gesture distance. Lint, typecheck and Linux Worker build passed, followed by **4/4 focused desktop/mobile browser checks** (11.6 seconds), including upper and lower zoom bounds. PR #9 still awaits exact-head CI and prerequisite PR #8 full national audit/merge; this approval does not bypass either gate.


### Fixed panel controls and monochrome styling
Owner requested another modest zoom reduction, persistent panel controls and black tiles with white borders/text in both themes. Wheel sensitivity is 0.0034, button/keyboard factor 1.34. The panel header holds both buttons and the topic selector; only the focusable lower details/settings region scrolls. Muted gold marks focus/connected edges; group labels no longer imply colored points.

Lint/typecheck, documentation checks and the local Linux Worker build passed. All **4/4 focused desktop/mobile checks passed** (9.5 seconds), including scrolling the lower panel while measuring control position relative to the panel, zoom upper/lower bounds, theme/accessibility and no-JavaScript content. The initial control-position test measured viewport movement from page scrolling; it was corrected to measure the relevant panel-relative position. Screenshots: `explorer-monochrome-light.png` and `explorer-monochrome-dark.png`. A final copy-only removal of “coloured” from the intro followed the preview build; CI builds that final source. Owner authorized recurring monitoring and ordered merge of #8 then #9 after all gates pass.


### Selected-measure black-to-gold municipality scale
Implemented a linear scale for the selected measure/year over available municipality values, neutral non-municipality nodes, grey dashed missing values, a labelled range/count legend, exact-value table and measure/year/value hover text. Three narrow SQL-limited comparison queries reuse published versions; the new executed-SQL audit verifies limits and agreement with the selected-area series. No schema or provider changes.

Validation: lint/typecheck/docs passed; **40 unit tests** passed, including missing/zero/equal-value semantics and >=4.5:1 label contrast across 101 ramp samples. `node --conditions=react-server --import tsx scripts/verify-connected.ts` passed on local fixture data and is added to CI. Linux OpenNext/Worker build and **4/4 desktop/mobile browser tests passed** (12.9 seconds), including exact Tampere population, measure/year legend changes, fixed controls, theme accessibility and no-JavaScript content. Visually inspected both themes; screenshots `explorer-gold-dark.png` and `explorer-gold-light.png`. Exact-head CI and PR #8 national publication/audit remain merge gates.
