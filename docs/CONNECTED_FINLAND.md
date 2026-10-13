> Historical design/review: the standalone explorer reader and its verification scripts were removed on 13 October 2026. The current service graph uses the PTV directory and connection readers. Commands below describe historical evidence, not current instructions.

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

The owner-provided Obsidian screenshot is the design reference: points and fine connections, now using the selected light/dark theme and plain-language controls. Cytoscape is loaded on demand on the client; the server imports only types. The bounded CoSE layout runs without animation on initial load or an explicit Arrange action. It does not continuously simulate physics. Existing node positions and viewport are retained across municipality changes. The place form and topic selector provide keyboard access without a second node-search interface. Group switches hide nodes and their incident connections.

The overview contains at most 308 municipalities and their current region memberships, plus only the selected municipality's detail nodes. A source-to-municipality edge appears only where the published population snapshot actually has observations. Null annual values never create value nodes. Shared organisations and channels are deduplicated by provider ID. Spatial proximity in the layout does not mean geographic proximity, correlation, similarity or service use. The graph deliberately does not invent edges to imitate screenshot density. Shared caching and hosted load tests remain launch work; this preview does not establish capacity for thousands of concurrent database-backed requests.

## Review evidence
Validation results and screenshots are recorded in `docs/reviews/CONNECTED_FINLAND.md` once completed. PR #8 approval does not authorize merging this separate feature.


## Plain-language explorer revision
The primary flow is Choose a place, choose a topic, then read facts or service contacts. Population is shown immediately. The redundant node search/selector is removed; display-group and spacing controls are secondary. Points retain direct selection, and place changes preserve page scroll.

Hover labels use a fixed-size, pointer-transparent overlay offset from the pointer. Chart entrance motion is brief and respects reduced motion. Animation does not change data or imply a live feed. See the current point animation and zoom behaviour below.


## Point animation, zoom labels and theme follow-up
The earlier whole-canvas CSS drift is replaced by actual bounded point-position animation; edges follow their endpoints. Motion runs at about 24 frames per second only while the graph is visible, stops for hidden tabs, obeys pause/reduced-motion preferences, and holds hovered, selected or dragged points still. Dragging/rearranging rebases the animation instead of snapping back to old coordinates.

Native wheel handling anchors zoom at the pointer and normalizes delta units: a 100-pixel wheel step changes scale by about 1.40x, with per-event bounds and a 0.1–20 range. Buttons use 1.34x steps. The owner requested a further modest reduction after halving the original speed. Pinch remains available. At scale 2.2 and above, points become labelled rounded cards with centered text; the overview remains uncluttered. Close-up labels are capped at 12 screen pixels and cards at 80 by 40 screen pixels, so further zoom separates points instead of inflating labels. The canvas, edges, text and controls now follow explicit light/dark and system theme changes without rebuilding the graph.


## Fixed controls and monochrome tiles
The panel buttons and topic selector stay outside the scrollable details region on desktop and mobile. Only the lower facts/help or display-settings section scrolls; its focusable region supports keyboard scrolling. Nodes use black backgrounds, white borders and white centered labels in both themes. Muted gold focus and connected edges indicate selection; group controls retain explicit text/counts instead of relying on color. Canvas backgrounds still follow the application theme.


## Selected-measure gold scale
Only municipality nodes are colored by the selected measure and year, using a linear black-to-gold scale over available municipal values. The legend names measure, unit, year, minimum/maximum and availability count. Exact values are available in an expandable accessible table and pointer-transparent node tooltips. Services, organisations, regions, measure and annual-value nodes stay neutral: counts, percentages and years are never mixed into one scale. Missing values are grey with dashed borders, never zero; equal available values use one midpoint color. Label foreground uses luminance-based black/white contrast (tested at 101 points across the ramp).

Comparison data comes from the same published versions as the selected-area charts. Three narrow SQL-limited reads cover up to 308 municipalities, six selected-area years and approved measure codes, with an overflow sentinel. At most 16,632 observation rows plus three sentinels are requested across these reads; only computed values enter the client model. No provider calls or new database schema. Language shares use each municipality's same-period denominator, preserving null and zero-denominator cases. `scripts/verify-connected.ts` checks fixture comparisons against selected-area series and executed SQL bounds; CI runs it after fixture imports.
