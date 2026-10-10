# National PTV directory
Implementation increment following owner-approved merges of PRs #6 and #7. All provider reads are free public-data API reads using the existing server-only key. No hosted deployment or new paid resource.

## Scope and data model
Fixed v12 searches for organization, general-description, service, service-channel and connection without municipality or description-language restrictions. This includes national, regional, wellbeing-county, municipal and Åland records published by PTV. It does not promise that every Finnish provider is represented.
All available source language versions, classification fields, producer roles, general-description references, contacts, source dates and geographic declarations are retained in the payload. Typed columns index identity, association endpoints, owner organisation, searchable multilingual names and coverage.

PtvCatalogue points to one published PtvBuild. PtvEntity identities are build/resource/content ID; connection identity is the service/channel pair. A partial build is invisible to public reads. The original Helsinki catalogue remains separate as a fallback until the selected source mode has a national build.

## Durable job
Admin key ptv-finland-import; fixture by default, weekly interval, scheduling disabled. Existing verified admin authorization and audit controls apply.
A tick fetches up to ten pages, page size 100, under a 110-second deadline. Shared provider lease and at least three seconds between calls apply across the pilot and national importer. The transport permits 24 attempts, bounded retries and Retry-After, 2 MiB bodies and 12 MiB per tick.
Each page and its checkpoint commit together under provider/job fencing. Capture protocol 2 compares published payloads before deduplicating overlaps, including repeated IDs within a page. Identical repeats are retained once; conflicting content quarantines the candidate. At each resource end, its unique record count must match the stable advertised total. An incomplete union resumes from page 1, up to three passes, recovering omitted IDs without overwriting earlier content. Exhaustion or excess IDs fails closed. Only top-level migratedAt is excluded from semantic comparisons; raw payloads remain intact. A separate final tick rechecks all five source totals and first-page identities/content, then requires empty published/archived change feeds since the capture began. Any source change rejects publication. Per-resource totals and reconciliation pass counts are retained for audit. Captures expire after 24 hours. These safeguards are not an upstream transactional snapshot guarantee.

Successful partial ticks requeue the same admin run. Transient failures retain checkpoints; Run again resumes. Schema/count/conflicting-content/exhausted-reconciliation/removal failures quarantine the build, preserving the previous publication. A subsequent run starts a fresh build. More than 25% removal in any resource requires review. Full captures reconcile removals; incremental timestamp/archive syncing is not implemented.

The source sample on 10 October reported 2,254 organisations, 307 general descriptions, 30,133 services, 72,998 channels and 175,951 connections: 2,819 pages before verification/retries. At three-second pacing a full capture takes at least about 141 minutes. Do not run this in a visitor request or raise request limits to hide that duration.

## Local commands
- npm run ptv:national — one fixture batch.
- npm run ptv:national -- --live — one bounded live batch to guarded local Postgres.
- npm run ptv:national -- --live --complete — explicitly continue batches until published, with a 2,500-batch invocation cap. A failed process can be restarted.
- npx tsx scripts/verify-national-ptv.ts --live — read-only verification of the published local live catalogue, missing relationships, sample municipality queries and storage. Missing upstream relationships are reported, not silently fabricated. Omit --live to verify the linked fixture.
- npm run jobs:work — existing admin runner; national partial runs continue automatically while it stays active.

Fixture and live keys are separate. The public route follows SOURCE_MODE. Credentials never go to the browser. The code does not create a cloud scheduler.

## Public directory
Search multilingual service names; select a named municipality or region. Municipality selection derives its region and wellbeing county from captured official valid code lists and includes applicable national services. A region includes directly declared regional coverage and municipal coverage in that region. Åland excludes WholeCountryExceptAland. Physical contact addresses are not used as eligibility boundaries.
Service cards show the owning/publishing organisation and connected channels. This role is not silently equated with every producer. English UI may show Finnish/Swedish source text with a language label.
Connection-specific contacts take precedence when populated; channel contacts are fallback. Keep association instructions separate. Raw source data is retained for richer hours/accessibility rendering later. No fabricated open-now, wait-time, eligibility or service-quality claims. Missing linked records are labelled unavailable with the official service citation.
Provider links accept only HTTP(S) without embedded credentials. Source text is escaped, never rendered as untrusted HTML. Contact expansion is capped at 2,000 associations per results page and linked source pages remain available.

## Operational limits before launch
The full national live attempt failed at the final channel page: 92 of 98 returned IDs were already staged although the total count was unchanged. The candidate remains quarantined and unpublished. See [full evidence and remaining gate](reviews/NATIONAL_PTV.md). Do not describe the preview sample as nationwide live coverage. A complete consistent capture must be demonstrated before enabling the national live directory.
The nationwide dataset is materially larger than the pilot. Measure compressed database size, query latency and hosting transfer before enabling scheduled live imports on Neon. No free-tier storage fit is promised.
Immutable national builds currently require a retention/restore policy before recurring hosted use; do not enable recurring national jobs without it. Shared cache, hosted runner, monitoring, retention, full-scale performance and recovery remain launch gates.
Official area labels were captured 10 October 2026; refresh/review when classifications change. Do not silently map unknown area codes.
The v12 API remains beta: inspect [lifecycle](API_LIFECYCLE.md) and official [OpenAPI](https://docs.palvelutietovaranto.suomi.fi/api-documentation/v12/openapi.json) before upgrades.

See [migration-origin discovery](MIGRATION_ORIGINS.md) for the separately requested statistics views.

Unchanged full captures are compared to the current payloads in Postgres. Only the top-level migratedAt provenance field is excluded from this content comparison. An identical candidate is discarded and the existing publication retained. This comparison also needs full-scale latency verification before hosted scheduling.


## Reconciliation follow-up — 11 October 2026
The previous failed capture remains quarantined. Protocol 2 never resumes a protocol-1 checkpoint. A new complete national capture is under verification; implementation tests are not a claim that this live run has passed. The source offers no snapshot token or stable-sort option, so an absolute point-in-time snapshot cannot be promised. Stable totals, overlap content checks and publisher change feeds are explicit publication gates; busy-source runs may need retrying. Source changes arriving after the final checks are handled by the next refresh, not represented as part of this capture.
