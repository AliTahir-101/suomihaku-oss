# Current status

Updated 10 October 2026.

## Ready for review
M0 documentation and the separate Cloudflare compatibility experiment are complete.
**M1 is implemented and awaiting review** on codex/m1-foundation. See [the M1 report](reviews/M1.md) and [local startup guide](LOCAL_DEVELOPMENT.md).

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
Review M1 and its evidence. Then verify the actual product in an isolated hosted Cloudflare preview with dedicated Neon/Hyperdrive resources before broad feature expansion.
M2–M7 remain unstarted. Production security, real login/payment flows, source correctness, load, monitoring and restore gates remain outstanding.

Use [release discipline](RELEASE_FOUNDATION.md) rather than swapping local env files to production. The owner authorized use of existing credentials when needed, but M1 needs none and defaults entirely to local resources.
