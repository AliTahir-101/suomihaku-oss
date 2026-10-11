# Connected Finland review

First bounded graph explorer requested by the owner. Separate from PR #8; do not merge this feature without owner review.

## Implementation
`/en/statistics/explore` connects a selected municipality to population, age groups, registered mother-tongue groups and PTV service examples. Nodes update a linked detail/chart panel; chart selection updates the statistics year. Services show real publisher/channel relationships and official links. Existing conventional dashboards remain linked.

The client receives selected-area series and capped service examples, not raw national source payloads. No new packages, paid APIs, provider requests from the browser, database migrations or production deployment.

## Verification so far
- TypeScript and lint passed; 35 unit tests passed including graph endpoint/cap checks.
- Linux OpenNext/Cloudflare build passed locally.
- Initial 24 browser checks passed: all desktop regression checks plus the new mobile interactions and no-JavaScript checks. Selected-area resident values match the existing captured fixtures exactly (Tampere 263,337 in 2025; 241,009 in 2020).
- Accessibility checks passed in light/dark modes. Chart detail boxes stay outside the plotted area. Missing values are unavailable, not manufactured zeros.
- Final local Cloudflare Worker regression: **44/44 desktop and mobile checks passed** (11 October 2026), including selecting chart bars with the keyboard.
- Dark/light full-page review screenshots saved as `connected-finland-dark.png` and `connected-finland-light.png` in the task visualizations directory. Local preview: http://localhost:18788/en/statistics/explore.
- CI and the national live capture for prerequisite PR #8 are separate gates; this report does not claim they have finished.

## Limits
This is the first connected explorer, not an unlimited Obsidian-style graph. At most five service examples and two channels per service; named-language and origin views remain in their existing dashboards. No claim that municipality coverage means an office is physically located there. No causal or service-demand claims based on demographics. Source content may be Finnish/Swedish in the English interface. Hosted caching, load testing and deeper category navigation remain future work.
