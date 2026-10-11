# Light MVP review

11 October 2026. Separate review increment stacked on PR #9; not merged or deployed.

## Changes
- Admin-only email requests, Auth.js sign-in callback and session checks enforce the configured allowlist. Existing non-admin sessions no longer authorize access.
- Business links and route removed from the public MVP. English only; FI/SV have hover and keyboard-focus availability hints.
- Stacked statistics cards and the named-language section have separation without adding gaps inside side-by-side grids.
- Corrected logo: magnifying glass encloses the s and dot in its lens; wordmark retained. Header and favicon share public/suomihaku-icon.svg. See [legal limits](../LOGO_REVIEW.md).
- [Live-data bootstrap](../LIGHT_MVP_LAUNCH.md) is documented only, not executed.

## Validation
- Lint, TypeScript and documentation checks pass; 41 unit tests pass.
- Local OpenNext/Worker browser run: 28 checks passed across foundation, statistics, themes and auth. Four admin-login checks encountered the existing local email rate budget (429), rather than bypassing that safeguard.
- All six desktop/mobile auth checks passed against a newly migrated isolated local test database with captured email: admin login, scanner-safe redemption, logout, one-use token, job controls, and non-admin rejection. This rerun used Next development runtime on port 18790, not Worker runtime; it does not replace CI's full Worker checks.
- React review: no new dependencies, data fetching, hooks, client secrets or unbounded reads. Server-side access is checked independently of hidden navigation; decorative logo SVG has an accessible parent link, language hints support keyboard focus.

- Final OpenNext/Worker rebuild passed. All 26 targeted foundation/statistics/theme browser checks passed on desktop/mobile using `--no-deps`. An earlier invocation expanded desktop dependencies and again hit the existing admin email limit (20 passed, one failed, 15 not run); no limits were reset or weakened.
- Visual review confirmed the logo in light/dark mode and an approximately 28px gap above More voices. A fuller picture. Language controls remain separated and unavailable.

## Limits
Production availability, data transfer and trademark clearance remain outstanding. National PTV publication/audit is still a separate PR #8 gate. PR #9 must merge only after #8. This increment needs its own owner review and CI.

## Logo clarification validation
The corrected enclosing magnifier passed lint, TypeScript, documentation checks and the local OpenNext build. All six desktop/mobile foundation browser checks passed. Visual review covered light and dark themes; the header image and document favicon both resolve to /suomihaku-icon.svg (HTTP 200). Trademark clearance remains outstanding.

Handle refinement: shortened the rounded handle and reduced its outer width from 10 to 6 SVG units, with a subtle highlight. Verified the served SVG and visually checked both themes. Only the shared static asset changed; the local generated asset was refreshed for review without rebuilding application code. CI must pass on the new head before merge.

## Header appearance control
Replaced the footer selector with a keyboard-accessible header sun/moon button cycling System, Light, Dark. Default follows system; explicit choices persist and synchronize between tabs; returning to System removes the override. Icon transitions respect reduced motion. Lint, TypeScript, docs and local OpenNext build passed; all 36 desktop/mobile theme, foundation, connected, statistics and origin browser checks passed.

## Statistics clarity and page navigation
Map count and growth remain separate measures: they change map colours, legend and tooltip; the area overview deliberately contains both. A visible selected-measure summary now exposes the selected area/year/value. Verified official table 11ra metadata: age bands supply rounded percentage indicators only, whereas language indicators supply counts. The page explains this limitation; it does not fabricate exact age counts from rounded shares. Person counts display without decimal places. A footer Back to top anchor returns keyboard focus to the header, works without JavaScript, and uses the existing reduced-motion rule.

Validation for statistics/navigation: lint and TypeScript passed, local OpenNext build passed, and all 20 desktop/mobile foundation/statistics checks passed, including different map units and colours, age count disclosure, and back-to-top focus/scroll behavior.

## Approved constellation logo
Replaces the earlier S/dot lens symbol with the selected network-and-magnifier design. Preserves the terminal wordmark dot; icon reduced from 40px to 34px and vertically centred. Single rim, fully transparent lens, navy/teal in light mode and light/sage in dark mode. Header and static SVG favicon route use trusted shared geometry (no request interpolation or fonts). The header follows explicit app preference; favicon follows browser system appearance. Earlier S-logo reviews above are historical.

Constellation validation: lint, TypeScript, documentation and local OpenNext build passed; all 18 desktop/mobile foundation/theme browser tests passed. Visual review confirmed 34px alignment and light/dark colours; favicon route returned 200 with shared network geometry. Subsequent Finland-map variations are concept previews only and are not implemented by this commit.

## Final approved Finland-network logo
The owner subsequently approved the compact Finland-shaped network variation for implementation, superseding the constellation preview. Shared vector geometry now puts the network mostly inside a clean transparent magnifier with small top/bottom tips outside. The 34px icon stays centred; the wordmark dot is aligned beside the upper part of the final u. The stylised brand network is not a geographic boundary dataset. See [multi-line chart recommendations](../CHART_COMPARISONS.md) for the separate requested analysis; those charts are proposed, not implemented.

Final Finland-vector validation: lint, TypeScript, docs and local OpenNext build passed; all 18 desktop/mobile foundation/theme checks passed. Reviewed light/dark header screenshots, 34px centred icon and raised 6px wordmark dot. Shared favicon responds 200 with final geometry and transparent lens. Chart-comparison recommendations are documented separately and remain proposed.

## Optional comparison views and compact wordmark — 11 October
Tightened only the icon-to-wordmark gap by 4px, preserving the terminal dot and footer spacing. Added opt-in age and broad mother-tongue multi-line share comparisons in place of each single-group trend. Default presentation remains unchanged; the comparison has a labelled shared scale, distinct stroke patterns, docked year details, missing-value gaps and exact table.

Validation: lint, typecheck, documentation check and local OpenNext build passed. All 22 focused foundation/statistics browser tests passed against the local Worker, desktop and mobile; comparison accessibility checks cover light/dark. A broader dependency-triggered run passed 23 tests but failed local admin sign-in (the existing local test identity budget); this is not counted as a full-suite pass.

The previous remote PR10 run failed because Next and Worker browser suites consumed the same five-per-hour admin email budget. Fresh fixture configuration now includes a separate Worker test admin, selected only by the Worker test runner. Real rate limits and existing local configuration remain unchanged. The next remote CI run must confirm the complete fixture flow; this correction is not yet remotely verified. PTV remains staging and ordered merge gates remain in place.

## Floating back-to-top correction
Replaced the footer-row control with a fixed 48px circular up-arrow at bottom-right, in its own accessible Page tools landmark. Safe-area offsets, keyboard label/focus, hover label, footer clearance and reduced-motion anchor behavior remain. The optional line charts are unchanged. Tooltip Escape now handles focused keyboard events directly, avoiding effect-registration timing; comparison tests move the pointer away before keyboard interaction. All 22 focused desktop/mobile foundation and statistics checks passed in the local Worker, including light/dark accessibility. Lint and typecheck passed.

## Ordered merge validation
PR #8 passed the full national live audit and exact-head CI, then merged. PR #9 passed refreshed CI and merged as 46f02882265213646ede81e55e33f87d55e62843. PR #10 has incorporated main without conflicts; its approved UI changes are preserved. The previous PR #10 CI run 38133813117 passed all checks, including separate Worker test identity. Fresh CI on this updated head remains the final merge gate. Production launch and data transfer remain separate.

