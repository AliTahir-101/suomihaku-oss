# Connected Finland — first interactive explorer

Review increment after PR #8, route `/[locale]/statistics/explore`. The existing map and statistics dashboard remain available. This is a bounded connected-data explorer, not a general graph database or an AI-generated knowledge graph.

## Included
- Municipality → population, life-stage shares, registered mother-tongue groups, and service examples.
- A force-directed network connects municipalities to their regions and available published population snapshots. Selecting a municipality loads its bounded detail graph; selecting a metric changes the linked six-year chart and source panel. The year selector and chart bars change the displayed reference year.
- Service examples expose the actual publishing organisation and up to two connected channels, with the official service link for contacts and eligibility. The count means published services declaring applicable geographic coverage, not physical offices, capacity, or quality.
- Native keyboard/touch controls, Escape to fit, drag/pan/pinch and bounded zoom, light/dark themes, reduced motion and a list/table alternative. The municipality GET form and server-rendered values work without JavaScript.
- Reuse of published local data only. Browser interaction does not call PTV, Statistics Finland or an LLM. No paid API. Cytoscape.js 3.34.3 (MIT) renders the network locally in the browser.

## Data and accuracy
The server supplies municipality names and regional membership from the captured official 2026 classifications. The server validates the municipality against the captured 2026 classification. Parameterized Prisma reads are restricted to published snapshots in the configured source mode. A selected-area response contains at most eight metric series, six annual values per series, five service examples and two channel examples per service. Raw provider records and API keys are never serialized to the browser.

Population is a year-end resident count. Age measures are source percentages. Mother-tongue shares are calculated from registered counts and the corresponding year/area total, then rounded to one decimal for display. Missing values remain unavailable; hollow chart markers do not mean zero. Mother tongue does not imply nationality or ethnicity. No relationship implies causation or that a demographic group uses a service.

The PTV directory is a current published snapshot, independent of the statistics year selection. Both date meanings are shown. Examples are sorted deterministically by source title, not ranked as recommendations. Missing organisation/channel records are not fabricated. Source language may differ from the interface language.

## Scope still to expand
Named mother tongues, arrivals/countries of birth, service category filters, larger relationship exploration, comparisons between places and saved explorations can follow as separately reviewed increments. The existing conventional dashboard already provides named-language and origin views. Weather, crime, religion and nightlife are not invented from this dataset.

The owner-provided Obsidian screenshot is the design reference: a dark canvas with small coloured nodes, fine connections and a compact Groups/Forces panel. Cytoscape is loaded on demand on the client; the server imports only types. The bounded CoSE layout runs without animation on initial load or an explicit Arrange action. It does not continuously simulate physics. Existing node positions and viewport are retained across municipality changes. Search highlights matching nodes; a native searchable node selector exposes the same interactions to keyboard users. Group switches hide nodes and their incident connections.

The overview contains at most 308 municipalities and their current region memberships, plus only the selected municipality's detail nodes. A source-to-municipality edge appears only where the published population snapshot actually has observations. Null annual values never create value nodes. Shared organisations and channels are deduplicated by provider ID. Spatial proximity in the layout does not mean geographic proximity, correlation, similarity or service use. The graph deliberately does not invent edges to imitate screenshot density. Shared caching and hosted load tests remain launch work; this preview does not establish capacity for thousands of concurrent database-backed requests.

## Review evidence
Validation results and screenshots are recorded in `docs/reviews/CONNECTED_FINLAND.md` once completed. PR #8 approval does not authorize merging this separate feature.


## Plain-language explorer revision
The primary flow is Choose a place, choose a topic, then read facts or service contacts. Population is shown immediately. The redundant node search/selector is removed; display-group and spacing controls are secondary. Points retain direct selection, and place changes preserve page scroll.

Zoom buttons now change scale by 1.6x (and the reciprocal for zoom out); wheel sensitivity is 0.6 and maximum scale is 20. Hover labels use a fixed-size, pointer-transparent overlay above the pointer, or below it near the top edge. Gentle three-pixel ambient drift pauses during interaction and when hidden/offscreen; a pause control and live reduced-motion preference disable it. Chart entrance motion is brief and also respects reduced motion. Animation does not change data or imply a live feed.
