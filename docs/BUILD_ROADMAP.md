# Build roadmap

M0 is complete. M1 is approved and merged; see [its report](reviews/M1.md). M2 ingestion and the identity portion of M4 are merged; the municipality dashboard is in review. Other features remain staged below. Finish one milestone, record evidence, then obtain the owner's independent review before advancing.

## M1 — Clean website and local foundation

Read PRODUCT, ARCHITECTURE, REUSE_INVENTORY and LOCAL_DEVELOPMENT.
1. Start with the exact versions and overrides in [DEPENDENCY_BASELINE](DEPENDENCY_BASELINE.md); audit additional packages, use npm and commit one product lockfile.
2. Scaffold Next App Router at root. Adapt minimal Barakah layout/theme/navigation; remove all story/subscriber assumptions.
3. Add locale-ready Search, Statistics and Businesses navigation, responsive UI, accessible loading/error/not-found states and honest development placeholders.
4. Add isolated Docker Postgres 17/pgvector with health check and Prisma connection test. Public shell must not require a cloud database.
5. Validate env by feature; fixture mode by default. Missing email/Stripe/AI credentials must not break the shell.
6. Add lint/typecheck/unit/integration/browser harnesses; CI uses a disposable DB and fake providers.
7. Verify fresh startup/build in the owner's Windows/Docker workflow and document actual commands.
8. Add a reproducible Linux/Docker OpenNext build and local Workers preview against Docker Postgres, with generated binding types and request-scoped database clients. Exclude experiments/ from root app compilation/tests/deployment. Read CLOUDFLARE_COMPATIBILITY and DEPENDENCY_BASELINE: the patched baseline passed the compatibility suite, but the experiment lockfile must not be copied as the product lockfile.
9. Audit chosen versions, resolve or explicitly report advisories, and retest Workers behavior after dependency changes. No vendor-code patching to pass the gate.

Done: fresh install/start/build, DB round trip, mobile/keyboard navigation and tests pass; no secret exposure or external calls.
Evidence: commands/results, screenshots, versions, DB target verification and limitations.
Exclude: real auth, billing, live imports, AI, cloud migrations and deployment.

### Gate after M1 review
Before broad feature work, verify the actual foundation in an isolated Cloudflare preview, its Neon connection and asset delivery. This is a separate reviewed action, not automatic deployment by Composer during M1. Keep test/prod credentials and data isolated.

## M2 — One statistic from source to chart

Read DATA_MODEL, API_INTEGRATION, TESTING_AND_REVIEW and [the detailed statistics plan](STATISTICS_PLAN.md). M2a source discovery is captured; M2b–M2d remain to build.
1. Inspect StatFin metadata; choose a small population slice, exact dimension codes and years/areas.
2. Save a small permitted fixture; manually verify selected values against publisher table/export.
3. Add dataset/version/dimension/observation migrations.
4. Implement fixture import, explicit live mode, dry run, validation and idempotent atomic publishing.
5. Build getStatistic plus one chart and accessible data table.
6. Build a development-only/protected inspector: source values → normalized records → rendered values and refresh status.
7. Configure refresh only after bounded manual live import and runner verification.

Done: selected values match; units/periods correct; repeated import no-ops; revision handling correct; missing/suppressed remains non-numeric; failed/partial imports keep old snapshot; provenance visible.
Exclude: all StatFin tables, new providers, AI SQL and full data warehouse.

## M3 — One trustworthy search topic

M3a: selected PTV/guidance fixtures, source registry, versioned documents, lexical+vector retrieval and source cards.
M3b: fake-provider grounded answer contract, citations, genuine progress, cancellation and deadlines.
M3c: durable shared spending/abuse limits and exact cache; then bounded live provider smoke test.
Fix a reviewed multilingual question set before tuning. Include the old Kela child-benefit mismatch; directory records cannot prove missing fees/eligibility.

Done: SEARCH evaluation gates pass; quote-only text excluded from prompts; stale/weak evidence cannot generate confident answers; shared concurrency/budget tests pass across processes; failures and cancellations settle safely.
Exclude: unrestricted browsing, agents, semantic answer cache and broad crawling.

## M4 — Sign-in and draft listings

Adapt Auth.js sessions/email transport; add Google. Local mail capture/fake identity tests first; separate real dev credentials for provider checks.
Create user/business/membership/draft models, server authorization, upload validation and operator moderation.
Done: login/logout/expiry/reuse/account-link tests, cross-owner denial, safe rendering, draft privacy, no production dev-auth bypass.
Exclude: real payments and client-controlled publication.

## M5 — One paid slot in Stripe test mode

Server-priced Checkout/portal; signed webhook with recoverable idempotency; canonical reconciliation; slot limits; moderation and cached public listings.
Done: concurrent publication respects quantity, duplicate/out-of-order/crashed webhook recovers, cancel/failure/downgrade follow policy, cache removal works, client never sets price/paid status.
EUR 20 remains proposed until final pricing/terms decision. No payouts.

## M6 — Launch readiness

Separate production DB/credentials; verified Cloudflare deployment/migrations; restore/rollback rehearsal; source permissions, translations, privacy and terms; budget controls; mocked load and bounded live smoke tests.
Budget for Workers Paid before launch if the measured app needs its limits; no automatic paid upgrade. If reverting to Vercel, clear its build hold and apply the earlier Pro launch plan.
Done: real-host user journeys verified; refresh/reconciliation operate without owner's laptop; no unresolved launch-critical bugs; recovery and alerts tested.
Do not infer unlimited capacity from hosting autoscaling.

## M7 — Controlled expansion

Add one indicator, source or topic using the integration template and acceptance gates. Finlex requires version/effective-date handling. Increase spending/capacity only with measured need. Consider additional infrastructure after measuring real bottlenecks.

## Owner-approved sequencing update (10 October 2026)
Before M2 live ingestion, implement the identity part of M4 plus a small admin job-control foundation. See [identity/admin scope](IDENTITY_ADMIN.md). This does not mark all of M4 complete or authorize billing/live publication. M2 source discovery is prepared; its transactional live importer and dashboard remain next.

## Current increment
PR #3 identity/admin work is approved and merged into the parent review branch. M2b live population ingestion and branded transactional email are implemented for review; see [evidence](reviews/STATFIN_EMAIL.md). M2c public read API/charts and M2d hosted execution remain pending.

## Updated delivery order after M2b
PRs 2 and 4 are merged. M2c now includes the requested municipality explorer: population first, then reviewed age/language layers, then housing/employment and postal-code views. [Implementation and use cases](STATISTICS_DASHBOARD.md). Do not start adding demographic measures by copying population units; validate each measure, schema and suppression rules. Hosted scheduling, edge read cache and load/recovery checks remain launch gates.

## Age and language increment (10 October 2026)
PR #5 population explorer is merged. The next reviewed M2c increment implements age bands, registered mother-tongue profiles and seven map share layers, with independent admin import jobs and additive measure-aware storage. See [contract/runbook](DEMOGRAPHICS.md) and [evidence](reviews/DEMOGRAPHICS.md). M2d hosted execution, shared read caching and recovery/load validation remain next launch gates; this does not complete them.

## Current owner-requested expansion
Finish named language layers, free SVG interactive charts/tooltips and the bounded PTV pilot before owner review. The pilot establishes versioned service ingestion and admin controls; it does not complete M3 search. Next PTV stages resolve classifications, organizations, channels, connections and coverage, then evaluated retrieval. See [PTV use cases](PTV_USE_CASES.md) and [integration stages](PTV_INTEGRATION.md). Review [provider lifecycle](API_LIFECYCLE.md) before adding endpoints.

## Next increment after PRs 6 and 7
Both are merged with owner approval. Review the [national PTV directory](PTV_NATIONAL.md), then finish full-scale capture, retention and hosted execution gates. Implement [arrival and birth-country views](MIGRATION_ORIGINS.md) as separate measured source adapters; regional ages must not be fabricated at municipality level.

## Later city-comparison releases
Follow the phased [living in Finland data plan](LIVING_IN_FINLAND_DATA.md): climate and recreation pilot, nature/community/events, then carefully defined safety comparisons. Validate each provider and its cost separately.

## Connected exploration and large-data acceptance (11 October 2026)
The owner supplied an Obsidian graph reference. PR #9 implements a bounded force-directed network with filters and linked statistics/service details. It follows PR #8, needs separate owner review and does not replace conventional dashboards. All request-facing readers must follow [large-data read budgets](LARGE_DATA_READS.md), including generated-SQL regression checks. Shared versioned caching, hosted concurrency/payload tests, monitoring, retention and restore remain launch work.
