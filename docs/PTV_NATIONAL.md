# National PTV directory
Implementation increment following owner-approved merges of PRs #6 and #7. All provider reads are free public-data API reads using the existing server-only key. No hosted deployment or new paid resource.

## Scope and data model
Fixed v12 searches for organization, general-description, service, service-channel and connection without municipality or description-language restrictions. This includes national, regional, wellbeing-county, municipal and Åland records published by PTV. It does not promise that every Finnish provider is represented.
All available source language versions, classification fields, producer roles, general-description references, contacts, source dates and geographic declarations are retained in the payload. Typed columns index identity, association endpoints, owner organisation, searchable multilingual names and coverage.

PtvCatalogue points to one published PtvBuild. PtvEntity identities are build/resource/content ID; connection identity is the service/channel pair. A partial build is invisible to public reads. The original Helsinki catalogue remains separate as a fallback until the selected source mode has a national build.

## Durable job
Admin key ptv-finland-import; fixture by default, weekly interval, scheduling disabled. Existing verified admin authorization and audit controls apply.
A tick fetches up to ten pages, page size 100, under a 110-second deadline. Shared provider lease and at least three seconds between calls apply across the pilot and national importer. The transport permits 24 attempts, bounded retries and Retry-After, 2 MiB bodies and 12 MiB per tick.
Each page and its checkpoint commit together under provider/job fencing. Protocol 3 upserts observed content while source totals move. Per-resource scan epochs identify records observed in a completed sweep; unseen older staging records are pruned only inside the candidate. Overlap omissions are detected by exact source counts and trigger bounded resource-only repair, never public partial replacement. Missing-count repairs keep the union of observed identities when no archive occurred and stop once the count is recovered; archive or excess-count repairs use a new epoch/census. Every repair still passes catch-up and final verification. Only top-level migratedAt is excluded from semantic comparison.

After the base scan, one resource per tick catches up published and archived feeds from capture start minus a two-hour visibility/clock buffer, replaying the same window on every pass. Each feed permits at most eight pages / 800 unique identities; malformed pages, contradictory duplicates or unstable feed totals cannot advance the watermark. Archive removal precedes current published upserts, allowing republication. The audit watermark is taken before reading; it never narrows the replay window during this capture. This catches late-visible updates whose publication timestamps precede an earlier read. Counts that still differ replay the window twice before a resource-only scan repair. Up to three repairs and six moving-tail rounds are allowed; caps quarantine the candidate and preserve the public snapshot.

PTV archived connection responses expose UUID contentId, while published connections expose only service/channel pairs. These cannot safely be joined. Any previously unhandled connection archive in the window requires a fresh connection sweep, with a new scan epoch and a durable receipt of the observed archive IDs; it never guesses which association to remove. This is slower but preserves the integrity gate. A busy archive stream can exhaust the bounded repair budget rather than produce a false success.

A final verification phase requires the replayed changes and first source page to make no semantic change to the candidate and rechecks exact total counts. Already-applied nonempty feeds are safe to replay; genuinely changing content repeats catch-up within the round cap. All five resource checks must complete before atomic publication. This is an observed, converged mirror, not an upstream transactional snapshot: the beta API provides no snapshot token and changes after the checks belong to the next refresh. Accurate host time is required for provider timestamp queries. Capture expires after 24 hours. No continuous incremental hosted sync is enabled by this change.

Successful partial ticks requeue the same admin run. Transient failures retain checkpoints; Run again resumes. Schema, exhausted reconciliation, oversized provider responses and removal failures quarantine the build. More than 25% removal in any resource requires review. Protocols 1/2 are not automatically resumed as protocol 3. The reviewed local recovery reused the known protocol-2 staged records only after verifying its identity/status/counts, restarted the entire connection scan with a new epoch, and required protocol-3 catch-up and verification before publication.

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
Provider links accept only HTTP(S) without embedded credentials. Source text is escaped, never rendered as untrusted HTML. Contact expansion is capped in SQL at five associations per service (six read including an overflow sentinel), at most 100 per 20-result page. Truncation is disclosed and official service pages remain available. See [large-data read safeguards](LARGE_DATA_READS.md).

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


## Protocol 3 verification status
Implemented and tested with a fresh 13-migration disposable database: moving totals, paginated change feeds, same-count replacements, payload updates, archive deletion, connection archive rescan, overlap repair, retry checkpoints and stale-job fencing. The full live run is still in progress; final evidence belongs in the national review report before merge. CLI complete-mode budget exhaustion is an error, not a success exit.

## Delayed visibility limitation
The [April 2026 provider clinic](https://cdn.verkkopalvelu.suomi.fi/files/PTV-rajapintauudistuksen%20klinikka%20pe%2024.4.2026-60ab11ebdf62eadee3d9ec3dcfe868a8.pdf) described migration delays of 1–1.5 hours. The two-hour overlap is a defensive local policy, not a guaranteed provider latency bound. The [29 September integration guidance](https://kehittajille.suomi.fi/palvelut/palvelutietovaranto/ptv-tietojen-hyodyntaminen-ja-integraatiot/tekninen-dokumentaatio-integraation-toteuttajalle-versio-12/lisatietoa-hakurajapinnan-integraation-toteuttajalle-v12) recommends local caching, regular changed-data refreshes and fetching all connections for their current state. Changes not yet exposed by the provider, very late backdated records, and repeated archival of the same connection UUID cannot be proven absent by these endpoints. Regular complete censuses remain necessary; do not claim transactional completeness or a real-time service. Archived connection receipts are scoped to this capture only.


## Durable change inbox � 11 October 2026
The complete base census reached all five resources, then the old eight-page catch-up guard rejected 1,268 changed channels (13 pages). It did not publish the candidate. Migration 014 adds a build-scoped change inbox: provider pages of at most 100 IDs are persisted, deduplicated and checked against their advertised unique total before application. A moving total, conflicting duplicate or missing unique ID restarts that resource's inbox, at most three retries. The fixed capture-start-minus-two-hours window is retained.

Each lease performs at most eight reconciliation steps. Archived IDs are applied in keyset batches of 100; payload-bearing updates in batches of ten. Each data batch and its next checkpoint commit together under the provider/job fence. Transient failure resumes the last committed batch. Connection archive receipts live in the database and require the same full census as before. A final semantic no-change replay and exact active counts remain mandatory. The inbox is deleted when publication succeeds or cascades when an unchanged candidate is discarded. Failed-build retention remains a launch gate.

The 500,000-record source contract, response-byte limits, shared pacing, lease/deadline, 24-hour capture expiry, bounded repair rounds and last-good-publication rules remain enforced. Large feeds do not justify larger in-memory arrays or longer visitor timeouts. A run that cannot converge fails privately. Full live recovery/audit results must be recorded before merging.

## Targeted recovery after exhausted connection reconciliation
An explicit local command, `npx tsx scripts/recover-ptv-connections.ts <build-uuid> --live`, repairs only an eligible failed, unpublished protocol-3 candidate before its original 24-hour expiry. It checks service partitions of at most 20 IDs using the documented serviceContentIds filter. Matched partitions need only their count query; short partitions upsert bounded pages. It preserves existing records, uses the shared provider lease/three-second pacing, a 110-second tick and durable atomic checkpoints, and limits work to 2,000 partitions with at most two passes per mismatching partition.

It does not reset the existing repair counters, delete source records, loosen exact totals or publish directly. Excess records, changed totals, exhausted partitions, unrelated failures and expired captures stop recovery. Exact count restoration returns the SAME candidate to the original catch-up/no-op replay and publication gates. Normal full live integrity/read-budget verification is still required. A stopped recovery resumes its saved partition; after restoration, the command resumes normal reconciliation only when its completion receipt is present.
