# Live importer and email review
Status: implementation and local evidence prepared; local Cloudflare browser checks passed; independent CI remains the merge gate. Owner review is required before merge.

PR #3 was approved and merged into its parent review branch on 10 October 2026. PR #2 remains open; this increment is stacked on that branch.

Implemented: approved live population import, versioned Postgres publication, admin mode/schedule/manual run controls, source and exact-value inspection, professional Suomihaku sign-in email and Enginemailer transport.

Evidence: 13 unit tests, disposable database integration, lint/types and zero-advisory full audit pass. Live dry-run/import/repeated-import against LOCAL Postgres passed with six matching values and a no-op on repetition. Mobile accessibility initially exposed a horizontally scrollable history region without keyboard focus; it now has a labelled focusable region and all 20 desktop/mobile checks subsequently passed on local Cloudflare workerd.

No cloud database migration, public deployment, scheduled cloud job, public statistics chart or billing was performed. Version history is retained; no historical cleanup is implemented. One authorized real email was accepted by Enginemailer; the owner confirmed inbox arrival and successful sign-in on 10 October 2026. Final CI status is recorded in the PR.

Read [operator guide](../STATFIN_IMPORTER.md) and [email setup](../EMAIL_SETUP.md).
