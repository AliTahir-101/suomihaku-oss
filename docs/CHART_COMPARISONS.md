# Useful multi-line comparisons

Reviewed 11 October 2026. Recommendations based on existing components and imported datasets. Optional age and broad language-group comparisons are now implemented; see the implementation note below. No new data imports or chart dependency are required for the first two proposals.

## 1. Age structure: compare three life stages together
Replace the single selected-age trend in demographic-profiles.tsx with three lines: Under 15, 15–64, 65+. Same municipality, years, published snapshot and percentage unit. Reader question: is this area's age mix changing? Keep the donut for one selected year's composition, collapse the duplicate bar display, and keep the exact values table accessible. The donut can highlight a series without hiding its peers. State that these are shares, not exact age counts or employment status. A rise in share alone does not establish a rise in people.

## 2. Language trends: make comparison selective
For named-languages.tsx, allow up to three selected mother tongues (for example Urdu, Hindi, English) over the same years and area, using either people OR share, never both axes together. Default to the user's selected language and let them add comparisons. Reuse the imported 11rm snapshot, with the same-area/year denominator. Break lines for withheld/missing cells and label them; never interpret those cells as zero. Counts have integer ticks and values. Keep ranking bars for a single year: lines are for change over time, not a replacement for rankings. The four-group overview can use four share lines, but Finnish's larger share will flatten smaller groups; keep a selected-series focus mode or small multiples rather than implying no change.

## 3. Compare places on population growth
Offer up to three municipalities with annual growth (%) on a common time axis, calculated from consecutive-year values in each same published population snapshot. This answers which places are growing or shrinking without letting large cities dominate raw counts. National total can be a distinct dashed benchmark, not added into municipality totals. A separate residents mode may compare whole-person counts, clearly labelled. Missing preceding years mean gaps. Needs a bounded comparison reader/contract and SQL-budget verification before implementation; do not load all municipalities' full histories into the browser by default.

## 4. Origin trends: compare countries within one view
Allow up to three country series within recent arrivals, or within residents' countries of birth, for the same supported area/age selection and published snapshot. Never overlay arrivals (annual flow) with resident stock as though they are the same measure. Keep top-ten bars for rankings. Respect aggregate/unknown exclusions and published age/geography limitations already handled in origins.tsx. Needs a bounded reader if the current response does not contain all selected histories.

## Shared presentation rules
- Give the chart a plain-language question/title and name the area, years and unit.
- Default to three or fewer lines (maximum four), with persistent labels, distinct stroke patterns and colour contrast in both themes; colour alone cannot identify a series.
- One tooltip for a chosen year shows each visible series, accessible by keyboard, tap and pointer. Keep details outside the plotted area and provide an exact table.
- Preserve missing/suppressed values as gaps, without interpolation. Use straight connections between annual observations; decorative curves can invent intermediate values.
- Use an honest shared scale. Default percentages to 0–100; an optional clearly labelled focused range can expose small changes without silently exaggerating them. Count axes and tooltips show whole people.
- Describe percentage-point changes as percentage points, not percent growth. Do not claim causes, demand, safety, or future outcomes from a trend alone.
- Avoid dual axes, animated perpetual chart motion and crowded all-country/all-language overlays. Respect reduced motion.
- Test exact source values, gaps, zero denominators, theme/keyboard/mobile behavior and SQL read budgets. Reuse ChartTooltip and bounded published-snapshot readers.

## Recommended next increment
Implement age comparison first, then a three-language comparison. They offer clear value with data already present. Keep the network explorer as optional discovery; ordinary comparison charts should answer the question without requiring users to navigate a graph.

## Optional comparison implementation — 11 October 2026
Age groups and the four broad language groups now offer “Compare groups with a line chart” beside the existing single-group trend. The existing composition, exact current-year table and single trend remain the default. Comparison replaces the single trend in place; “Show single-group trend” restores it. Rankings and unrelated charts are unchanged.

The comparison uses already-loaded, same-snapshot percentage observations, distinct line patterns and a visible key, docked per-year keyboard/tap/pointer details, exact yearly table, missing-value gaps and a default 0–100% axis. An explicitly labelled focused-scale option is available. A larger share does not imply more people. Named-language, municipality and origin comparisons remain planned.
