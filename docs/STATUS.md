# Current status

Updated 10 October 2026.

## Ready for you
M0 documentation is complete. Start **M1 only** using [the Composer handoff](COMPOSER_HANDOFF.md).
The repository contains specifications and a documentation checker; there is no application, package.json, schema or deployment yet.

## Provisioned
- Private GitHub repository: https://github.com/AliTahir-101/suomihaku-app
- Vercel project: suomihaku-app in nextgenfolks.
- Neon Free project: suomihaku-app, Frankfurt, development branch and suomihaku database.
- Vercel DATABASE_URL configured for development/preview; DIRECT_DATABASE_URL for development only.
- Read-only Neon query confirmed database suomihaku, role suomihaku_owner, PostgreSQL 17.11.
- Environment names, encrypted storage and targets were read back from Vercel.
See [infrastructure](INFRASTRUCTURE.md) for IDs, limitations and remaining release work.

## Not yet verified or implemented
Vercel-to-Neon runtime query cannot be verified until the app exists. No application tests have run.
GitHub automatic deployment linkage to the existing Vercel project remains pending: the connector cannot attach a repo to an existing unlinked project, and the available dashboard browser requires login.
No production database/configuration, migrations, auth, Stripe, ingestion, search, scheduled jobs or custom domain exists.
M1–M7 remain planned. Nothing here certifies production readiness.

## Updating this file
After each milestone record commit, commands/results, screenshots where useful, actual database/environment target and remaining limitations. Add a report using [the review template](templates/REVIEW_REPORT.md). Do not mark a milestone complete merely because files exist.
