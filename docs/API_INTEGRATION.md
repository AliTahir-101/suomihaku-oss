# API integration playbook

Import only data tied to a real question or screen. An API returning HTTP 200 does not prove the displayed result is correct.

## Repeat for each provider

1. Fill docs/templates/INTEGRATION_SPEC.md: purpose, endpoint/version, authentication, licence, attribution, limits, selected dimensions and expected freshness.
2. Inspect actual metadata plus a small response. Preserve raw types/codes; map each needed field to the data dictionary.
3. Save a small permitted fixture with capture date/version/hash and expected values. Synthetic fixtures are explicitly labelled and never published as real statistics.
4. Build adapter methods: inspectMetadata, fetchPage(cursor), normalize, validate, publish. Transport and parser are independently testable; fake HTTP is the default.
5. Dry-run reports planned insert/update/archive/error counts and performs no DB writes or embeddings. A live dry-run still consumes network requests and must say so.
6. Fetch with shared per-source concurrency, timeouts, page/byte ceilings, retry backoff/jitter and Retry-After. Validate redirects/hosts; credentials only to intended origin. Never log keys.
7. Stage all records for a publishable version. Check schema, units, counts, language, keys and duplicates. Reject malformed changes; no silently partial successful snapshot.
8. Publish transactionally and advance cursor; invalidate dependent caches. Retry is idempotent. Retain last good data with its actual date on failure.
9. Compare source → stored → API response → rendered chart/card using independently selected known values.
10. Add schedule, monitoring, retention, rollback and a documented manual re-run.

Scheduling uses source release metadata where available; otherwise conservative polls. A recent fetch does not imply recent source publication. Revisions/deletions need handling, not just newest records.

## First: StatFin population slice (M2)

Choose actual table and filters after examining current metadata; no hardcoded guessed table ID in this handoff.
Store dimension codes/labels, unit, period, observation status, publication/revision metadata and selected values. Read through getStatistic(indicator, geography, period), validating all three against an allowlisted catalogue.
Chart displays latest published reference period; never label it real-time population. No embeddings of numerical cubes. Calculations happen deterministically; record definitions and denominators.

Rate documentation conflicts: older prose says 30/10 seconds while the supplied research quotes configuration 40/60 seconds and 120,000 values. A browser config fetch returned a catalogue, so the number was not independently confirmed. Verify the exact endpoint at implementation. Proposed conservative starting cap: 1 request per 3 seconds, one importer at a time, <=10,000 cells/request, strict run limits; lower these if provider config requires. Shared across jobs, not per visitor.
Tests: dimension order permutation, decimal/zero/missing/suppressed, revisions to old periods, region boundary changes, metadata schema change, pagination/slicing, duplicate run and incomplete publication.
Use licence/attribution from the exact dataset, including source, table and date.

## PTV service directory (M3)

Reuse old ptv.py/ptv_client.py tests as reference. Pin current OpenAPI version and auth header from official docs; do not assume old v12 dates/limits are still correct.
Importer handles organizations, service/channel connections, language records, archived IDs and incremental cursor overlap. Periodic reconciliation catches missed deletes/late updates. Limited/demo runs must not advance the full-sync cursor.
Resolve public citation URLs from source records; internal IDs/schemes are not clickable user citations.
Keep Free/Charged as a flag, actual instructions as text, source coordinates as declared. Do not synthesize fees.
Verify real key availability through secure configuration; the research says a key exists but no key is copied here.

## Guidance pages and Finlex

Start with permitted curated guidance that supports the question set; source registry determines full/quote/link use. Do not infer permission from robots alone. Website extraction uses a separately permitted runner; switching to Cloudflare does not remove source-policy or runtime constraints.
Finlex is a later selected-topic connector: XML/section structure, law/document/version identifiers, effective dates and amended/repealed status. No AI-generated eligibility calculator from one statute. Use a bounded parser with external entities disabled, size limits, User-Agent and 429 handling. Verify language/version/public citation links. Translate only with clear labels and evidence; do not represent unofficial translations as authoritative.

## CKAN, Kela, Vero and optional APIs

CKAN/avoindata is dataset discovery. Resource URLs can be CSV/JSON/PxWeb/etc.; import chosen resources with their own licence/format. A catalogue listing does not grant all linked content one licence.
Kela open statistics support dashboards, not personal benefit eligibility or application guidance.
Vero transaction APIs for taxpayer-specific filings/lookups are outside this public-information MVP. Public guidance and statistical datasets are distinct.
THL/Sotkanet and business-register verification are future integrations; do not claim implemented access or verification.

## Inspectability

Provide a local/protected operator screen for a dataset: endpoint/filter summary, last successful run, current version, counts, next due check, safe errors, selected raw-to-normalized comparisons, missing values and lineage links. Never expose credentials/private raw data.
An integration is accepted only after the owner can trace one displayed value/card back to the original source and tests demonstrate safe refresh failure.
