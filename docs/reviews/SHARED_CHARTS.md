# Shared population and language charts

Owner-approved release scope: population and language trends, compositions and named-language bars use a lazy SVG ECharts renderer. Existing exact tables, null gaps, integer population values, composition denominator remainders and keyboard selection controls remain. Municipality map and Cytoscape network are unchanged.

No API changes, database migrations, new requests or weather routes. No forecast fetching or weather history is included.

Validation: 99 unit tests, disposable localhost integration suite, lint, generated Worker types/typecheck, docs and dependency audit (zero vulnerabilities) passed. Four chart-specific desktop/mobile browser checks passed against the existing local statistics, covering both themes, keyboard access, exact tables, stable scroll and no extra chart API requests. An initial browser run without a database had no published snapshots and was stopped; it is not counted as a pass. Linux/OpenNext build is the final gate. GitHub Actions is billing-disabled; local checks and the exact-commit Cloudflare build remain required.
