# Refresh contracts

These are offline contracts, not proof that production is healthy. `npm test`
automatically discovers `refresh-contracts.test.ts`; it makes no network calls.

- FMI: reuse `../fmi/history.xml`, the captured 1–2 January 2025 daily
  multipointcoverage response. Its provenance is in `../fmi/README.md`.
- StatFin: reuse the committed population, municipality, age, broad/named language,
  origin, employment, rent, crime and accident fixtures and their existing manifests.
  No provider response or aggregate value was changed. `fields.json` pins normalized
  field names, while real parsers exercise dimensions, units, values and pagination.
  Safety metadata examples are synthetic, derived from captured dimension keys
  and the reviewed municipality list; they test safetyPlan's metadata contract,
  not an independently fetched full classification. Safety data uses captured cubes.
- PTV: `ptv-v12.json` contains synthetic, sanitized examples of all five search
  and archive envelopes, including the 3 November 2026 connection-pair identity.
  UUIDs, titles and dates are synthetic; no contacts or personal data. These are
  schema examples informed by the existing captures and official v12 change log,
  not newly fetched production responses. Full earlier captures remain untouched.
- Web ingestion: synthetic robots and sitemap examples, restricted to known source
  URLs. The hosted refresh Worker rejects this local-only job. Existing ingestion
  and extraction suites cover HTML/policy variations; websites have no stable API.

`npm run contracts:live` is optional, never called by CI (and refuses `CI`). It
probes all ten StatFin tables (metadata + one cell), ten PTV endpoints (one item,
skipped without `PTV_API_KEY`), one FMI station/day, and the seven registered web
sources' robots files. URLs are fixed/allowlisted, redirects are rejected, calls
are sequential with 3.1-second spacing, 15-second deadlines and 2 MiB body caps.
It never loads `.env`, writes data, sends email, invokes models or logs bodies,
keys or unknown field names. Missing known fixture fields and counts of added
fields cause exit 1 for review; optional fields, dense/sparse values and empty
archives need human interpretation. A tiny live sample cannot prove full coverage.
PTV empty pages explicitly mark item contracts unverified. No baseline auto-update.
