# Current status

Updated 10 October 2026.

## Merged foundations
PRs #1, #2, #3 and #4 are merged (the stacked identity/importer changes reached main through PR #2). The app has the website shell, light/dark themes, business magic-link sign-in, verified admin access, durable local job controls, the national StatFin importer and branded Enginemailer templates. The owner confirmed one authorized test email arrived and sign-in worked. Local email still defaults to capture mode.

See [local startup](LOCAL_DEVELOPMENT.md), [identity review](reviews/IDENTITY_ADMIN.md), [importer/email review](reviews/STATFIN_EMAIL.md) and [theme review](reviews/THEMES.md). Historical review reports describe the state when each increment was prepared.

## Current review increment
The municipality explorer adds all 308 official 2026 boundaries, 2020-2025 population snapshots, map count/growth layers, year/area selection, trends and exact accessible tables. It has a separate admin import job and fixture/live dataset keys. See [contract and next layers](STATISTICS_DASHBOARD.md) and [review evidence](reviews/MUNICIPALITY_DASHBOARD.md). This new increment needs owner review before merge.

## Infrastructure
- Private repository: https://github.com/AliTahir-101/suomihaku-app
- Primary target: Cloudflare Workers + Next.js/OpenNext + Neon; Linux/Docker builds.
- Local Docker Postgres/pgvector and Worker preview.
- Existing Neon development resources and Vercel fallback retained.
- No product production deployment, cloud scheduler, paid upgrade, real payment or AI call.
- Compatibility experiment remains distinct from product launch verification; see [compatibility](CLOUDFLARE_COMPATIBILITY.md).

## Next gates
Complete owner review of the population explorer. Add reviewed demographic layers incrementally; do not ingest every discovered table automatically. Shared edge read caching, hosted execution, isolated cloud verification, load testing, monitoring and recovery remain outstanding. Search, business listings and billing are still later milestones.

Use [release discipline](RELEASE_FOUNDATION.md) and separate production resources. Do not rerun the historical Composer scaffolding prompt against this implemented application.
