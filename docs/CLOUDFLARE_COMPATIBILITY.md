# Cloudflare compatibility decision — 10 October 2026

## Decision
Use **Cloudflare Workers as the primary deployment target**, keeping standard Next.js/React/TypeScript and Neon. Build and preview the Worker in Linux (Docker locally, Linux CI). Vercel remains a fallback; its existing project and development environment settings are retained.

This choice prioritizes the owner's EUR 50 budget after demonstrating the critical runtime paths on a real Worker. It does not certify the whole application or promise a fixed bill. Cloudflare Workers Paid starts at USD 5/month; Vercel Pro starts at USD 20/month for one deploying seat with included usage credit. Database, models, mail, storage, tax and overages remain separate. No plan was upgraded for this experiment.

Cloudflare now recommends vinext for new Next.js-style projects. This experiment instead tested **standard Next.js with OpenNext**, because preserving the Barakah/Next.js build and a practical Vercel fallback is a project requirement. vinext was not tested and is not interchangeable with a passing standard Next.js test. Do not silently replace the framework in M1.

## What actually ran
Source: [isolated experiment](../experiments/cloudflare-compat/README.md).
No product code was created at the repository root.

| Check | Standard Node baseline | Linux-built local Workers runtime | Hosted Cloudflare Worker |
| --- | --- | --- | --- |
| Rendered Next.js page | Pass | Pass | Pass |
| Unauthorized database probe denied | Pass | Pass | Pass |
| Prisma query, Auth adapter user/session CRUD, token single-use, rollback | Pass | Pass | Pass |
| Progressive NDJSON chunks | Pass | Pass | Pass |
| Client stream cancellation and subsequent request | Pass | Pass | Pass |
| Valid Stripe SDK signature | Pass | Pass | Pass |
| Altered Stripe payload rejected | Pass | Pass | Pass |
| Expired Stripe signature rejected | Pass | Pass | Pass |
| Auth.js valid database session | Pass | Pass | Pass |
| Auth.js invalid session | Pass | Pass | Pass |
| Auth.js expired session | Pass | Pass | Pass |

Each column passed 11 grouped checks with exit code 0. This is a small compatibility suite, not a load test.
Recorded successful runs: Node 14:24:19 UTC; local Workers 14:24:42 UTC; hosted Workers 14:26:16 UTC (17:26 Helsinki).
The hosted database path was Worker → Hyperdrive → isolated Neon branch, not a connector-only query.
Streaming used three synthetic stages with delays; no billable model invocation.
Stripe used locally generated test signatures and the actual Stripe SDK; no Checkout or Stripe API request.
Auth.js core used Prisma database sessions with synthetic fixtures. Google OAuth, sending/clicking email links, account linking, and the full NextAuth login/logout route flow were not exercised.
Cancellation proves client abort and a subsequent healthy request; it does not prove cancellation of a real billable AI provider.

## Versions and platform evidence
- Node 22.23.3; npm 10.9.9.
- Next.js 16.3.8; React/React DOM 19.3.0.
- OpenNext Cloudflare 1.20.10; transitive OpenNext AWS 4.1.9.
- Prisma/client/adapter-pg 7.10.0; pg 8.23.1.
- Auth.js via next-auth 5.0.0-beta.32; Prisma adapter 2.11.3.
- Stripe 23.0.0; Wrangler 4.149.0 (security retest); TypeScript 7.0.2.
- Required scoped overrides: glob 10.5.0, deepmerge-ts 8.0.2, mysql2 3.24.5. See [dependency baseline](DEPENDENCY_BASELINE.md).
- Worker compatibility date 2026-10-10; nodejs_compat.
- Updated bundle: 9,401.13 KiB raw / 2,360.53 KiB gzip; reported startup 16 ms.
- Updated hosted version tested: 355bf133-31dd-4fb8-808f-b47f6f1549b7.
- Original pre-remediation version: b0cea2a5-bc23-4a9e-b44c-4e871628364e.
- Docker image: node:22-bookworm-slim, digest sha256:c3de60bf2f9dd0ac6370e6117950ff62d6e339527e7472301c9c78a017978392.

These are recorded experimental versions, not an instruction to ignore later security updates. An actual product with more routes/dependencies can exceed bundle/runtime limits even though this experiment fits.

## Problems found and resolutions
1. **Next.js 16.4 + OpenNext 1.20.10**: build passed, runtime failed with Unexpected loadManifest(/.next/server/preview-props.json). Pinning 16.3.8 fixed this. A matching [upstream fix](https://github.com/opennextjs/opennextjs-cloudflare/pull/1356) was identified. No vendor source was patched.
2. **Windows Workers startup**: initial default port attempt failed with OS error 10013. Explicit localhost ports 18787 / inspector 19239 started successfully.
3. **Windows preview locks**: rebuilding with a running preview caused EBUSY on .open-next/assets. Stop preview before rebuild.
4. **Prisma packaging**: the default custom-output generator failed with WebAssembly.Module code generation disallowed. Followed OpenNext's prisma-client-js generator, engineType=client and serverExternalPackages configuration. The native Windows build still selected the wrong runtime; the Linux build and Linux preview passed.
5. **Build artifact portability**: a Linux-built artifact contained absolute WASM paths. Running its preview from Windows failed. Keep build, preview and deploy in the same Linux workspace; do not transport .open-next between operating systems.
6. **Test fixture timestamps**: direct pg insertion of JavaScript Date into timezone-less timestamp columns shifted the expiry on Windows. Test runner now sends explicit UTC ISO strings. This was a fixture bug, not evidence of broken Auth.js expiry.
7. **Deploy configuration**: OpenNext initializes a local platform proxy during deployment. The local Hyperdrive override must be available even for its deployment command. Secret values stay in ignored files and are never CLI arguments.
8. **Dependency audit — resolved**: the original tree reported 11 high affected dependency nodes. Wrangler 4.149.0 and scoped overrides for glob 10.5.0, deepmerge-ts 8.0.2 and mysql2 3.24.5 remove the findings. Both full and production-only npm audits now report zero known vulnerabilities on Windows and on a clean Linux install. No audit suppression or vulnerability exception was used. See [exact pins, rationale and maintenance caveats](DEPENDENCY_BASELINE.md). Do not run npm audit fix --force or copy the experiment lockfile as the product lockfile.

## Security remediation retest

On 10 October 2026, the updated dependencies passed:
- Windows Prisma schema validation, client generation and TypeScript checking.
- Clean Linux npm ci; full npm audit and npm audit --omit=dev: zero known vulnerabilities.
- Linux binding type generation, Prisma generation/validation, migration SQL generation from the schema, and TypeScript checking.
- Standard Next.js production build and OpenNext Worker bundle build.
- Local Linux Workers suite: 11/11 at 14:39:54 UTC.
- Hosted Worker → Hyperdrive → isolated Neon suite: 11/11 at 14:41:12 UTC.

The original Node baseline in the table predates this dependency remediation; it was not rerun as a Node HTTP server. The updated set was verified in both requested Workers environments.

The first hosted run at 14:40:58 UTC, immediately after URL activation, returned four intermittent 404s. The unchanged deployed version passed the entire suite on the next run. Activation propagation is the likely cause, not proven by a trace. Tests were not weakened and no failed checks were skipped.

Tested package-lock.json SHA-256: 0e59e4b9cf1013b3a320aeaa675bfa5eddd6459276a2db037e408e73a5d49f34.
The Worker URL was disabled again; User, Session and VerificationToken counts were each zero; the local Docker container was stopped.

Additional commands used after the Linux build:
```sh
npx prisma validate
npx prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script > /tmp/compat-schema.sql
npm run typecheck
npm audit
npm audit --omit=dev
```

Migration SQL generation passed; this is not a claim that a product migration was applied. The slim Linux image warned about missing OpenSSL detection; generation/validation/diff succeeded, but the product Docker image should include OpenSSL before database migration tests. pg warned about future SSL alias changes: preserve certificate verification with explicit sslmode=verify-full for future connection configuration. glob's deprecation and the Prisma major override are recorded in the baseline. Real login, image processing, MySQL behavior and production load remain outside these checks.

## What changes in the plan
M1 uses standard Next.js for development plus a reproducible Linux/Docker OpenNext build/preview check. Prisma remains the only migration owner. Use a request-scoped database client on Workers and close it; Hyperdrive handles origin pooling. Disable Hyperdrive SQL caching for auth/private writes so session revocation and entitlements are not stale.
M2–M5 feature order and data contracts are unchanged.
Add a hosted preview gate after the foundation is reviewed, before significant feature expansion. Repeat hosted auth and billing flows at M4/M5; M6 still owns launch readiness.
No switch to D1, Vectorize, Redis, Python Workers or a VPS is implied.
Do not make platform-specific queue/cache bindings mandatory in domain code.

## Reproduction commands
From experiments/cloudflare-compat with privately prepared ignored test env files and an isolated schema:

- npm ci
- npx wrangler types --env-interface CloudflareEnv cloudflare-env.d.ts
- node --env-file=.env.test node_modules/prisma/build/index.js generate
- node --env-file=.env.test node_modules/prisma/build/index.js db push (isolated test DB only)
- node --env-file=.env.test scripts/prepare-local.mjs

In a **single Linux workspace**, install the Linux dependencies, generate Prisma, then npm run build:worker.
Preview: node --env-file=.env.test node_modules/wrangler/bin/wrangler.js dev --ip 0.0.0.0 --port 18787 --inspector-port 19239.
Publish the Docker port only on host 127.0.0.1.
Runner: set TEST_BASE_URL then node --env-file=.env.test scripts/smoke.mjs.
Dry run: npx wrangler deploy --dry-run.
Explicit test deployment: node --env-file=.env.test node_modules/wrangler/bin/wrangler.js deploy, then npx wrangler secret bulk .secrets-upload.json.
Deployment requires a scoped login and explicit test-host setup; M1 must not deploy automatically.
scripts/linux-build.sh captures the Linux build sequence. compose.compat.yml is a convenience wrapper, configuration-validated but not itself used for the recorded runs. Use docker compose -f compose.compat.yml run --rm worker sh scripts/linux-build.sh, then docker compose -f compose.compat.yml up worker. Do not load production credentials. The checked-in Worker config disables public/preview URLs after the test; re-enabling a test URL must be deliberate.

## Resources and cleanup
- Worker: suomihaku-compat-20261010, account YOUR_CLOUDFLARE_ACCOUNT_ID.
- Tested URL: https://suomihaku-compat-20261010.alitahir231.workers.dev
- After successful verification, workers.dev and preview URLs were disabled. It is not a public demo or the product.
- Hyperdrive: 2c34261259aa4dc0a2c8470273d1986b; caching disabled; origin connection limit 5.
- Neon branch: compat-cloudflare-20261010 / br-blue-field-b9fr8g55, project example-project.
- Synthetic users, sessions and verification tokens were confirmed to be zero after testing.
- Test branch and Hyperdrive configuration are retained for repeatability; no jobs or AI bindings are configured. Remove them in a deliberate cleanup when the comparison is no longer needed.
- Local Docker/runtime processes are stopped after testing. Cloud credentials remain only in ignored local files/provider secret storage.
- The production app and production database remain uncreated.

## Sources
[OpenNext setup](https://opennext.js.org/cloudflare/get-started),
[OpenNext database packaging](https://opennext.js.org/cloudflare/howtos/db),
[Cloudflare current Next.js recommendation](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/),
[Hyperdrive Postgres](https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/),
[Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/),
[Vercel Pro pricing](https://vercel.com/docs/plans/pro-plan).
