# Schedule register

## Complete local audit — 3 November 2026

The [refresh job audit](REFRESH_JOB_AUDIT.md) inventories all **18** current job
keys, including weather, safety, economy and local-only Brain ingestion, with
migration defaults distinct from production settings. All migration registrations
default disabled. Current production last-run state needs an owner DB read.

Round two adds bounded retries to failed scheduled runs: 1 h, 4 h, then 8 h,
maximum three before the original next regular slot. Review/quarantine/schema,
initial-import and catch-up errors receive no extra retry. Regular slots survive
retries and delayed ticks. Weather retains 04:00 Helsinki regular starts but
permits bounded daytime retries; no hard overnight execution window existed.
Enabled jobs stale beyond 2× interval (weather 48 h), plus daily permission
findings, now enter the shared Helsinki-day alert. These changes are local,
not deployed; see [validation](reviews/REFRESH_GUARDS_ROUND2.md).

The admin dashboard is the operational control panel. `JobSchedule` is the source of truth for enabled state, fixture/live mode, interval, next due time and revision. `JobRun` records execution; `AuditEvent` records configuration changes. This register describes purpose and proposed policy, not a second scheduler.

## Current deployment state — 15 October 2026

Production automatic refresh and bounded history cleanup are active; see [verified rollout](PRODUCTION_REFRESH.md). New employment and housing schedules are **registered locally, disabled and not deployed**. Their 720-hour cadence means every 30 days. Proposed activation slots are 00:40, 00:50 and 01:00 UTC (overnight in Helsinki year-round); set those anchors during the separately approved rollout.

| New job | Coverage | Review state |
| --- | --- | --- |
| statfin-employment-import | 115x employment and unemployment | Local import verified; disabled |
| statfin-rents-import | 15fa rents per square metre | Local import verified; disabled |
| statfin-rent-distribution-import | 15fc median and quartiles | Local import verified; disabled |

See [employment and housing contract](EMPLOYMENT_HOUSING.md). Existing published datasets, shared provider pacing and idle hints are reused.

## Earlier deployment state — 15 October 2026

- Production automatic refresh: **not activated**; owner review and cost/retention gates remain.
- Isolated hosted rehearsal: **passed and disabled**, remote cron list empty.
- Local runner: starts only when a developer runs `npm run jobs:work`; it is not a production schedule.
- Cloudflare's proposed two-minute cron wakes one runner. It does not mean every dataset is imported every two minutes. Database schedules select due work; bounded KV idle hints reduce idle database checks.

Use `npm run jobs:inventory` for a read-only local inventory, including missing registrations, source mode, next due time and the latest result per job. The command rejects remote databases. Inspect production through the authenticated admin dashboard; local settings do not establish production state.

## Implemented jobs

All cadences below are recommendations, **not activation instructions**. Enable live jobs individually after a verified manual import and budget review.

| Job key | Purpose | Proposed cadence |
| --- | --- | --- |
| statfin-population-validate | Fixture validation, no live publication | Manual only |
| statfin-population-import | National population | Weekly |
| statfin-municipalities-import | Municipality population | Weekly |
| statfin-age-import | Age groups | Weekly |
| statfin-language-import | Broad language groups | Weekly |
| statfin-languages-import | All published mother tongues | Weekly |
| ptv-helsinki-import | Original Helsinki pilot | Manual only; national importer supersedes it |
| ptv-finland-import | National services, channels and organisations | Weekly initially; review measured runtime before daily |
| statfin-origins-arrivals | Recent arrivals | Weekly |
| statfin-origins-birth-regions | Countries of birth by region | Weekly |
| statfin-origins-birth-municipalities | Countries of birth by municipality | Weekly |

## Timing and operation

Intervals supported by admin are 24, 168 and 720 hours. The last is **every 30 days**, not a calendar month. All operational timestamps are UTC. Saving a schedule sets its next due time to now plus its interval. A delayed runner coalesces missed intervals rather than creating a backlog for each missed tick. Queue deduplication and a shared lease prevent overlapping work. An active resumable import continues on subsequent ticks. Disabling a schedule prevents future automatic queueing; it does not cancel existing work.

An idle runner may take approximately 17 minutes to notice new work under healthy cron delivery. The admin history and runner heartbeat distinguish a due job from a completed job. A successful invocation alone does not prove publication; inspect its result and published source version. See [refresh operations](REFRESH_OPERATIONS.md).

## History retention

Keep the latest five terminal runs **per job and source mode**, plus all terminal runs from the last 30 days. Preserve queued/running jobs, unrecognised states, incomplete records, active claims and resumable results. This retains useful incident history while bounding ordinary steady-state growth by run frequency. Job history is separate from published datasets and PTV capture checkpoints; this cleanup never deletes those tables.

`npm run jobs:history` previews local candidates; `npm run jobs:history -- --apply` removes at most 100 eligible local records per invocation. Re-run explicitly for a backlog. No scheduled or production deletion is activated by this change. Keep audit events and alert deduplication records intact until their separate security/retention policy is approved. Do not automatically remove the latest failure merely because an alert was sent.

## Adding a schedule

1. Define the source contract, owner, freshness goal, maximum runtime, provider limits and cost estimate in an integration spec.
2. Add its supported key to `jobKeys`, a disabled migration registration, bounded handler and translated admin labels/controls. Do not add arbitrary executable commands or user-provided cron expressions.
3. Test fixture/live separation, duplicate queueing, concurrent edits, leases, retries, interruption and last-good publication. Update the inventory and this register.
4. Prove local and isolated hosted behavior, permissions and budget before owner-approved production activation.
5. Record enabled mode, cadence and review date in the deployment evidence. Disable via admin when retiring a job; preserve recovery state until resolved.

## Planned, not scheduled

| Work | Gate before scheduling |
| --- | --- |
| Job-history cleanup | Local rehearsal and owner review; explicit restricted-role delete grants and hosted verification before automatic activation |
| Snapshot retention | Separate snapshot audit, restore rehearsal and reviewed policy; job cleanup does not remove snapshots |
| Housing/employment sources | Source contract, implementation and measured import costs |
| Independent uptime monitoring | Free service review and explicit setup; no new subscription |

## Inventory and history validation — 15 October 2026

The local inventory found all 11 supported schedules registered and disabled; this does not assert production database settings. Local dry-run retention found no eligible rows and deleted none. Disposable-database tests cover latest-five retention independently per source mode, 30-day preservation, active/queued jobs, claims, incomplete and resumable results, 100-row batches, repeat no-op, and unchanged audit/publication/capture tables. Cleanup is local-only and explicitly applied; it is not called by the hosted runner and has no production delete grants.

The combined branch passed 87 unit tests and the isolated Linux/OpenNext build (dependency audit: zero advisories). The existing hosted-tested runner and rehearsal source are unchanged by the dev merge and these local-only tools. Hosted success applies to the runner tested at commit `002d05b`, not to a second unperformed deployment of the final documentation/maintenance changes. GitHub Actions remains billing-disabled. Production activation and automatic history cleanup require separate review.

## Production history follow-up

The owner approved automatic history retention on 15 October. The production Worker now has a separately gated daily maintenance hook, using the same retention policy and 100-row batch cap. A durable claim prevents concurrent or frequent attempts. Local inventory/cleanup commands remain local-only. See [rollout and verification](PRODUCTION_REFRESH.md); earlier local-only entries describe the reviewed PR33 baseline.

Overnight scheduling: production weekly jobs use 00:00–01:20 UTC anchors, remaining overnight in Europe/Helsinki in both winter and summer. Delayed ticks now advance from their previous due slot rather than execution time, preventing cumulative drift. See [actual rollout schedule](PRODUCTION_REFRESH.md#helsinki-overnight-start-windows).

## Crime and road accident refresh — 16 October 2026

`statfin-crime-import` and `statfin-road-accidents-import` are registered disabled by migration. Owner approved weekly overnight activation after first successful publication. Use Saturday 00:40 UTC and 01:00 UTC respectively (03:40/04:00 Helsinki summer, 02:40/03:00 winter). Both reuse the existing runner; no extra cron or service. The initial reviewed annual window is 2020–2025, with preliminary road values retained. These jobs check source revisions, not live incidents. New reference years need a completeness/classification review before extending the contract. Existing job-history retention applies; unchanged imports create no new snapshot.
