# Identity and admin review
Status: locally validated; owner review required before merge. Depends on theme/statistics-plan PR #2, which passed its full GitHub CI.

Implemented: verified magic-link signup/sign-in, local captured email, server-checked admin allowlist, business account shell, durable validation-job scheduling/queue/history and separate local runner.

Migrations: 202610100002_identity_jobs adds only this app's identity, capture, rate-limit and job tables, constraints and disabled validation schedule. Applied to local Docker Postgres and a disposable integration database. No cloud or reference database migration.

Initial checks passed: eight unit tests; lint/typecheck; disposable database checks for atomic token consumption, concurrent send limits, concurrent queue deduplication, one worker claim, stale schedule revision, due scheduling and expired-lease fencing. Four desktop/mobile sign-in/admin browser journeys passed on Next development. Local job tick processed a queued fixture validation.

The Linux/OpenNext build and all 20 desktop/mobile browser checks passed against local Cloudflare workerd on 10 October 2026. A first run exposed a pre-hydration admin click being ignored; sign-in and job controls now remain disabled until interactive. Lint, typecheck, eight unit tests, disposable database integration checks, documentation checks and full npm audit pass (zero advisories). PR #3 CI is the independent release gate; check its latest run before merge. No live email delivery or production deployment has been verified. [Implementation/security details](../IDENTITY_ADMIN.md).
