# Developer guide

## Start here

Use Node from `.nvmrc`, `npm ci`, then the setup steps in [local development](LOCAL_DEVELOPMENT.md). Work on a `codex/` branch from current dev. Keep production configuration separate from `.env.local`.

`npm run dev -- --port 18789` runs the supervised development server. It refreshes normal edits and restarts after stable checkout/route changes. Dependency/schema changes require explicit setup; it never migrates a database automatically. Port 18788 is a compiled Linux Worker preview, not a hot-reloading development server.

## Code map and patterns

| Area | Responsibility |
| --- | --- |
| `src/app` | Routes, URL validation, metadata and loading boundaries; call domain readers rather than embedding database logic |
| `src/components` | Reusable UI, accessible controls and client interactions |
| `src/lib/statistics` | Source contracts, normalization, snapshot imports, bounded readers and comparison calculations |
| `src/lib/ptv` | National capture/reconciliation, publication, directory reads and service connections |
| `src/lib/messages` | Finnish, Swedish and Russian interface translations; English message literals are keys |
| `prisma` | Schema and immutable migration history; the only schema owner |
| `scripts` | Explicit local, ingestion, verification and release entry points |
| `tests/fixtures` | Versioned public/synthetic inputs for reproducible offline tests |
| `docs/reviews` | Historical evidence, not the source of current startup instructions |
| `experiments/cloudflare-compat` | Historical compatibility experiment with its own lockfile; excluded from product compilation |

Validate inputs at boundaries, preserve source codes/units/periods and missing values, calculate comparisons in pure functions, and limit rows in SQL. Import into private staging and publish atomically only after validation. Keep last-good data on failure. Do not put provider calls, arbitrary SQL, secrets or bulk ingestion into browser code. See [large-data rules](LARGE_DATA_READS.md).

The service graph uses `NationalDirectory`, the PTV directory/connection readers and shared graph components. The retired standalone reader and its two verification scripts have been removed. Shared `connected.ts` graph types, components and their tests remain active. Comparison browser coverage lives in `tests/e2e/comparison.spec.ts`.

## Choose useful checks

| Change | Checks and purpose |
| --- | --- |
| Pure calculations, normalization or validation | `npm test`: edge cases, exact values, suppression, malformed input and safe fallbacks |
| SQL, importers, jobs, schema or permissions | `npm run test:integration`: disposable local PostgreSQL, migrations, atomicity, concurrency and SQL read limits |
| UI, navigation or accessibility | Targeted Playwright specs via `npm run test:e2e -- tests/e2e/<name>.spec.ts --no-deps`; review both themes and mobile where relevant |
| Hosting/runtime or release | Linux `npm run build:worker` plus `scripts/worker-ci.mjs` in fixture-configured CI; verifies actual Worker runtime and database access |
| Every code change | `npm run lint`, `npm run typecheck`; typecheck generates Next declarations first |
| Documentation | `npm run check:docs`; checks local links and basic credential patterns, not factual accuracy |
| Dependency/release | `npm audit` includes production and development dependencies; a second `--omit=dev` audit is redundant |

Use `--no-deps` for targeted, independent public-page checks: the mobile project otherwise schedules the entire desktop dependency project. Keep dependencies for the full suite and shared-identity auth tests.

The Node and Worker browser runs use different runtimes. Keep both for now: similarity is not proof that either runtime's coverage is unnecessary. A future optimization can use a smaller Node smoke suite after measuring failures and duration. No live national ingestion belongs in ordinary CI: fixture imports are intentional. A full national audit is a separate bounded operational check after importer/publication changes.

Do not remove security, precision, missing-versus-zero, pagination/catch-up, publication fencing, idempotency, SQL budget or keyboard-accessibility tests merely because they are expensive or overlap a unit test. Source-shape guards enforce specific architecture constraints; integration tests prove actual database behavior. Neither replaces the other.

## Repository hygiene

Keep source, migrations, lockfiles, small reviewed fixtures and their provenance/checksums, required public assets and useful documentation in Git. The largest current files are captured public origins fixtures; they are replay inputs, not production database dumps. Reducing them needs a documented coverage-preserving fixture redesign, not ignoring files that tests need.

Generated Next declarations, build output, browser traces/screenshots from test runs, caches, credentials and database dumps stay ignored. Put ad-hoc exports and rehearsals under ignored root `artifacts/` or `tmp/`. Do not put captured output under `public/`: it is served to visitors. Curated historical review images are intentionally versioned evidence; new transient screenshots belong in `test-results/`.

Never ignore all JSON, all SQL or the whole docs folder: that hides source fixtures, migrations and developer instructions. Ignore rules do not remove already tracked files or scrub history. This audit is not a complete historical secret scan.

## Releases and historical documents

README and this guide are the entry points; operations runbooks describe specific data jobs. Older milestone/review reports preserve what was tested at the time, including superseded architecture. Check source and current STATUS before following old commands.

Approved releases go through dev to main. Only main triggers production deployment. GitHub Actions is temporarily disabled; follow README's manual validation and re-enable instructions. Record checks actually run, then verify the exact Cloudflare commit and live behavior. Do not interpret a missing CI run as success.
