# Admin address review — implementation for owner review

## Scope and safety

The admin page groups existing operations into health overview, schedules, provider addresses, recent runs, import diagnostics and published snapshots. Each job is an expandable row. Navigation opens the relevant section, controls remain keyboard accessible, and times for next scheduled runs use Europe/Helsinki. Technical job results are expandable rather than always showing raw JSON.

Provider address review covers the fifteen fixed Statistics Finland/PTV source endpoints. It does not manage email delivery redirects or arbitrary URLs. A redirect is not followed automatically: the importer records a bounded notice and preserves the last published data.

Only HTTPS on the exact original hostname and port, inside the expected API namespace and for the same resource/table, can be approved. API-version changes can be proposed; different resource identities, domains, ports, credentials, query changes and fragments need developer review. Unsafe destinations are not stored or rendered, since arbitrary paths/queries may contain credentials.

Approval performs a bounded read-only metadata/page probe with manual redirect handling, then uses an optimistic revision check and an audit event. The importer still performs its complete publication validation. Approval is not a claim that a new API version is semantically compatible. No network request runs inside a database transaction. Active provider leases and staging or recent resumable failed national captures prevent applying or rolling back address mappings mid-import. Rollback restores the configured original address; it does not roll back published data.

The next import calls the approved path directly with the original query/body; no redirect chain is followed. Configuration is read once per transport/import invocation using the existing database connection. Each known source has one deduplicated record; repeated notices update its count at most once per wrapper instance. The registry is capped at fifteen records. Approved actions are audited; there is no background polling, additional subscription, or email sending in this feature.

## Operational limits

The production refresh role already has AppMetadata/AuditEvent/ProviderLease permissions. No new schema migration or production permission change is required. Admin handlers recheck authentication and same-origin requests; public users cannot fetch the review data. Provider secrets remain server-only.

A probe's generic metadata/page shape check is preliminary. Complete field, coordinate and publication checks still run in the importer. Cross-domain migrations and changed resource paths need reviewed code changes. No arbitrary address input is exposed in admin.

Local preview uses captured mail and fixture mode; production has not received these admin changes. Keep this branch unmerged until owner review.


## Verification

90 unit tests and full disposable-database integration passed, including no-follow behavior, exact-origin/resource restrictions, deduplication, approve/direct-use/rollback, stale revision rejection and active-lease protection. Static checks and documentation links passed. Desktop and mobile admin authentication/control flows, keyboard-accessible disclosures, both themes, horizontal-overflow assertions and axe accessibility checks passed. The Linux OpenNext/Cloudflare build passed. GitHub Actions remains billing-disabled. Local preview uses captured email; it shows local job status, not production status.
