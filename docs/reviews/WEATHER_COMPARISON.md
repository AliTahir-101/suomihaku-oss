# Optional annual weather measures — local review

16 October 2026. Owner approved release; deployment verification pending. Supersedes the separate monthly Recorded weather section, which has been removed.

## Behaviour

Choose measures and languages → Weather (optional): average temperature, highest/lowest recorded temperature, precipitation and frost days. Defaults remain unchanged. Selected weather measures appear in the main table and in copy/CSV exports. The shared municipality and reference-year selections apply. Weather is read only when selected. No polling, new provider calls on page requests, extra services, schema or schedule changes.

Station observations are not municipality averages or climate normals. Exact FMI municipality names match the catalogue. One station is selected by current-period temperature reporting coverage, then precipitation/minimum-temperature coverage and ID. The same station supplies the prior period. Stations with missing period metadata or coordinate/municipality changes across the comparison window are excluded. No neighbouring municipality is substituted.

## Accuracy

Full years compare calendar years; partial years compare January 1 through the same month/day in the prior year. February 29 maps to February 28 when absent. Calendar-year denominators explicitly allow 365/366 days. Changes require every relevant measurement day in both periods at the same station. No incomplete sum, mean, extreme or count generates a change. Current incomplete observations remain visible with an immediate incomplete-day label. Missing is never zero.

Rain -1 means zero; trace rain remains a lower-bound total. Changes in precipitation totals are unavailable when either period contains traces. Frost days count daily minima below 0°C. Temperature changes use °C, precipitation mm, frost days days. Green arrows mean numerical increases and red arrows mean decreases, as requested; these do not judge desirable/undesirable weather. Station name, current/prior coverage and dates are available per cell. Sources describe the method. Copy/CSV preserves values, status, dates, source, station, coverage and derived changes.

## Local 2024 extension

User authorized a local 2024 capture. Explicit --start-year 2024 option reuses monthly checkpoints with at most 36 requests per invocation. This run fetched 12 months of 2024 and the updated October 2026 chunk; existing 2025/2026 chunks were reused. Import validates the capture and atomically publishes a new local build, preserving the old one. 262,767 station-day records / 275 stations, 2024-01-01 through 2026-10-15. A second import performed no writes. All retained local weather builds plus indexes total 150,257,664 bytes (~143 MiB); this includes the previous build, not just the new history. No production import or cost change.

## Cost and validation

Reader returns at most eight annual aggregate rows for four municipalities/two periods (ninth row overflow sentinel). Repeatable-read publication snapshot; cache key includes build ID and updatedAt revision so overnight corrections invalidate cached results. Existing composite station/day indexes are reused.

- Independent local raw-capture verification matched all fields for eight station-years (Helsinki Kaisaniemi, Tampere Härmälä, Espoo Nuuksio, Turku Artukainen). Aggregate payload 2,419 bytes. Read plus loading/verifying local capture files took 274 ms; not a production benchmark.
- Full disposable-database integration suite passed, including bounded SQL, station selection, relocation exclusion, missing values and correction tests.
- Unit tests cover matching partial-year dates, leap years, missing prior year, incompatible stations, incomplete coverage and trace precipitation. Full suite initially caught an encoding issue in a loading label; fixed and localization rerun passed.
- Six browser tests passed across desktop Chromium, mobile Chromium and Safari/WebKit: optional controls, main-table placement, missing municipality coverage, source-day coverage, CSV content, accessibility and dark theme.
- Lint/typecheck passed. Final unit/document checks recorded in local artifacts.

Review URL: http://127.0.0.1:18790/en/statistics/compare?areas=KU091%2CKU837%2CKU049%2CKU853&year=2025&measures=vaerak-vaesto%2Cweather-mean%2Cweather-high%2Cweather-low%2Cweather-rain%2Cweather-frost&languages=#people-heading

Owner approved dev/main merges and the production 2024 history extension. Linux/OpenNext release build, full unit suite, lint, typecheck, documentation checks, production dependency audit and full disposable integration suite passed. Production history extension and deployment verification remain pending.

## Review refinements

Generic selected-measures navigation and heading include weather. Change labels inherit the same direction colour as arrows, including the previous-year text. Average rents now use a lazy-loaded shared ECharts grouped bar display with native interactive municipality legend and tooltip, preserving selected flat size/quarter and exact values/missing statuses below. No additional data requests or dependencies. Targeted typecheck, lint and annual weather unit tests passed. Desktop Chromium and iPhone/WebKit browser checks passed, including native legend toggling and inherited change colours in both themes. Initial WebKit test failures were hydration timing and SVG text hit-target issues; the test now waits for the hydrated selector and clicks the actual legend icon. Rent bars use the default ECharts palette as requested.

Native ECharts labels show two-decimal rent values above bars; missing values remain unlabelled.
