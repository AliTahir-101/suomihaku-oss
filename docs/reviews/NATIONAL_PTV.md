# National PTV review
10 October 2026. Awaiting owner review; no approval to merge this increment.
PRs #6 and #7 were merged with explicit owner approval.

## Implemented
Separate national catalogue with all five PTV resource types, resumable ten-page batches, transactional checkpoints, shared provider pacing, same-run requeue, failure fencing, count/duplicate checks, removal quarantine and unchanged-source no-op publication.
Named municipality/region filters, linked publisher organisations and service channels, source-language fallback labels, escaped descriptions and safe provider URLs.
Origin-statistics metadata discovery and proposed top-ten/age contract; these statistics charts are not implemented.

## Evidence
- Lint and type checking passed.
- 28 unit tests passed.
- Fresh disposable local database applied all nine migrations. Integration tests passed checkpoint/resume, transient failure, partial publication protection, removal quarantine, mode isolation, stale claims and no-op handling.
- 30 desktop/mobile Next browser tests passed, including protected national job queueing and accessible directory filters/contact cards.
- Both dependency audits: zero advisories.
- Official source validation: 100 captured live records for each of the five resources validated; a live local batch saved 1,000 organisation records and checkpoint page 11. No full national live snapshot was published.
- Linked fixture: three services, two organisations, three channels, four connections, one shared description. Source pages captured from the official PTV v12 API with local server credential, CC0. Sample pagination rewritten to describe only the sample.
- Linux OpenNext/Cloudflare build passed. All 30 desktop/mobile browser checks passed against the local Worker, including the national directory and admin queueing. A visual review confirmed publisher labels, source-language names, visit addresses and provider links. Final GitHub CI remains a PR gate.

## Failures resolved
New migration initially missed the required JobSchedule.updatedAt value on the local database. Corrected before commit; completed the missing local insert and reconciled the failed migration record. A fresh database then applied all nine migrations successfully.
Initial browser run encountered a generated Next manifest parsing failure. Cleared only the generated .next cache; focused and complete browser reruns passed.
Live organisation validation found the documented municipality-organisation area variant only contains municipalities. Added explicit variant handling and regression coverage.

## Limits and review focus
Full national source capture, hosted scheduling, retention/restore and large-dataset performance remain unverified. Capture-time updates can cause conservative retries; this is not an upstream atomic snapshot.
Service records include private/nonprofit publishers; avoid government-endorsement wording. Service coverage and physical channel location are distinct.
Connection contacts can override channel contacts. Missing relationships stay visibly unavailable. Detailed hours, accessibility and producer roles remain preserved in source payloads but are not fully rendered.
No real email, cloud deployment, paid upgrade, new external credentials or AI calls.
