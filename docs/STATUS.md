# Current status

Updated 10 October 2026.

## Ready for review
M0 documentation and the separate Cloudflare compatibility experiment are complete.
**M1 is approved and merged** through PR #1 on 10 October 2026. Light/dark appearance and the brand review are being validated separately. See [the M1 report](reviews/M1.md) and [local startup guide](LOCAL_DEVELOPMENT.md).

The root app includes the website shell, local Postgres/Prisma foundation, environment guards and tests. Search, statistics imports, accounts and billing are not live features yet. The historical Composer scaffolding prompt should not be rerun.

**Primary target: Cloudflare Workers via standard Next.js/OpenNext, using Linux/Docker builds.** Vercel is a retained fallback. The original [hosted compatibility results](CLOUDFLARE_COMPATIBILITY.md) remain separate from the product checks.

## Infrastructure
- Private GitHub repository: https://github.com/AliTahir-101/suomihaku-app
- Local Docker Postgres 17.11/pgvector and Linux Worker development image.
- Root product dependencies audited separately from the experiment; see [baseline](DEPENDENCY_BASELINE.md).
- Existing Neon development database and Vercel fallback settings retained, untouched by M1.
- Compatibility Worker's public and preview URLs remain disabled.
- No paid-plan upgrade, real payment or AI call.
- No product cloud deployment, production database or custom domain yet.

## Next
Review [appearance and brand findings](reviews/THEMES.md). Then verify the actual product in an isolated hosted Cloudflare preview with dedicated Neon/Hyperdrive resources before broad feature expansion.
M2 source discovery and [integration planning](STATISTICS_PLAN.md) have started, with a six-cell population capture checked against publisher CSV. The importer, migrations, chart and scheduler remain unimplemented. M3 and M5–M7 remain unstarted; the identity portion of M4 was brought forward at the owner's request. Production security, real login/payment flows, source correctness, load, monitoring and restore gates remain outstanding.

Use [release discipline](RELEASE_FOUNDATION.md) rather than swapping local env files to production. The owner authorized use of existing credentials when needed, but M1 needs none and defaults entirely to local resources.

## Current work: identity and admin
At the owner's request, business magic-link sign-in and admin job controls are implemented and locally validated before M2 ingestion. See [scope](IDENTITY_ADMIN.md) and [review evidence](reviews/IDENTITY_ADMIN.md). Theme PR #2 passed full CI and remains unmerged pending owner review. The auth work is PR #3, based on that branch. All 20 browser checks passed on local Cloudflare workerd; independent PR CI and owner review gate merging. No production email or cloud scheduler is configured.

## Live importer and email
PR #3 merged into codex/theme-and-brand-review with owner approval; PR #2 remains open. The next review branch implements M2b live population ingestion, admin integration and Suomihaku-branded Enginemailer templates. See [review](reviews/STATFIN_EMAIL.md). Local live import and no-op verification passed; no hosted scheduler or production deployment.
