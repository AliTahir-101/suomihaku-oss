# Searchable selectors and one service directory

11 October 2026. Locally implemented and verified; awaiting owner review. Not merged or deployed.

## Product decision
Find services is the single entry point. Search results retain the original source details and contact actions. View connections opens an optional graph above those same results, retaining query, area and page. Close connections returns to the results. Same-publisher browsing preserves geographic filters and explains that it is not a recommendation. It clears the text query so other services can be discovered.

Connected Finland no longer appears in navigation or the sitemap. Its old route redirects municipality, search and related-publisher parameters to the directory. The public sitemap now contains five English pages; redirect, business, admin and sign-in routes are excluded. Publication indexing remains intentionally disabled pending launch.

## Usefulness review
Task walkthroughs cover finding a library, identifying its publisher, reaching an actual published contact, discovering other services from that publisher and returning to results. The graph has value as an optional explanation of published relationships, not as a second search tool. A directory card remains the faster route when someone just wants a phone number or website. We do not infer service quality, availability, similarity, eligibility or physical proximity from connections. This is a functional walkthrough and design assessment, not a study proving usefulness for representative users; real visitor feedback is still needed.

## Selectors
Every native selector call site now uses the shared SearchableSelect component, including jobs, services, origins, municipality, year, measure, age and language controls. Typing filters labels and group names with case/accent-insensitive matching. Arrow keys and Enter select; Escape and Tab discard unfinished text. Existing stored values, disabled choices, optgroups and form submission are preserved. No-JavaScript visitors retain native dropdowns. Menus stay within the viewport and respond to scrolling and keyboard resizing. No new dependency or external search API.

## Graph and data
Selected nodes have an explicit Selected label plus an outline that remains four screen pixels wide at every zoom. Its light-theme outline is dark teal; dark-theme outline is pale mint. Motion and reduced-motion support remain. The optional graph reuses the bounded directory result rather than loading statistical comparisons. Database directory reads now live in lib/ptv/read-directory.ts, separate from UI rendering, so data verification scripts remain independent.

## Evidence
Types, lint and 41 unit tests passed. Live local snapshot check passed same-publisher identity, source exclusion, coverage, exact counts, pagination and contact bounds. Initial browser run passed 16 of 20 checks; remaining checks exposed popup landmark/keyboard access, off-screen positioning and a hydration timing issue in the test. Fixes are under final verification. No production changes or national re-ingestion.

Final verification: all 20 focused desktop/mobile browser tests passed, including all public statistics selector variants, origin/service form values, graph selection, contact journey, accessibility in both themes, menu placement, reduced motion, no-JavaScript fallback, navigation, pagination and sitemap. Light/dark selection screenshots were inspected. Typecheck and lint passed after the fixes. The full national live integrity/read-budget audit passed against the existing published 175,961-connection snapshot. Admin selector call sites use the same component; no live admin job was queued and no email was sent for this review.
