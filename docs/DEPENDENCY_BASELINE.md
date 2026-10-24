# Verified dependency baseline

Updated 10 October 2026. The M1 root package.json/package-lock.json now define the product pins. Use the M1 additions below; the original experiment versions remain recorded separately. Preserve the scoped overrides below. This is the dependency baseline for the standard Next.js/OpenNext path, not permission to copy the experiment into the product.

## M1 product additions and tooling adjustment

The product uses TypeScript **6.0.3** because typescript-eslint 8.71.1 supports TypeScript below 6.1; the isolated compatibility experiment still records TypeScript 7.0.2. Next/React/OpenNext/Prisma/pg/Wrangler pins are unchanged. The new root lockfile was generated independently.

Added exact versions: Tailwind and @tailwindcss/postcss 4.3.3; @playwright/test 1.64.0; @axe-core/playwright 4.13.0; ESLint 10.12.0; typescript-eslint 8.71.1; eslint-plugin-react-hooks 7.1.1; tsx 4.23.15; prettier 3.9.10; @types/react-dom 19.3.0; server-only 0.0.1.

The initial eslint-config-next 16.3.8 trial introduced an unpatched braces advisory ([GHSA-vfj7-8cjw-p6xm](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm)). It was removed, not suppressed: the app uses maintained ESLint/TypeScript rules, React Hooks rules, no-floating-promises/no-misused-promises, Next compilation and browser axe checks. Next-specific lint rules are not currently installed; review Next conventions against the bundled documentation. No force/legacy-peer-deps install is used. Auth.js and Stripe are not installed in M1.

## Original compatibility experiment direct versions

| Package | Version |
| --- | --- |
| Node.js / npm | 22.23.3 / 10.9.9 |
| next | 16.3.8 |
| react / react-dom | 19.3.0 |
| @opennextjs/cloudflare | 1.20.10 |
| prisma / @prisma/client / @prisma/adapter-pg | 7.10.0 |
| pg | 8.23.1 |
| next-auth | 5.0.0-beta.32 |
| @auth/prisma-adapter | 2.11.3 |
| stripe | 23.0.0 |
| wrangler | 4.149.0 |
| typescript | 7.0.2 |
| @types/node | 26.6.5 |
| @types/pg | 8.23.1 |
| @types/react | 19.3.0 |

Install only packages required by the current milestone; auth and Stripe belong to later milestones. Keep the three Prisma packages aligned. The experiment tested Auth.js beta; it is not evidence of a stable Auth.js release or completed real login. Node type declarations do not expand the Node 22 runtime API; use generated Cloudflare binding types for Workers APIs.

For Tailwind, UI and test packages not exercised here, select compatible supported versions during M1, pin them, audit the complete product tree and record them. Do not claim those additions were covered by this experiment.

## Required npm overrides

Place this in the root product package.json alongside its dependencies. npm overrides belong in the root manifest; copying only direct version numbers will reintroduce advisories.

```json
{
  "overrides": {
    "@node-minify/core": { "glob": "10.5.0" },
    "@prisma/config": { "deepmerge-ts": "8.0.2" },
    "prisma": { "mysql2": "3.24.5" }
  }
}
```

| Finding in original tree | Resolution |
| --- | --- |
| glob command injection, GHSA-5j98-mcp5-4vw2 | Scope glob 10.5.0 to @node-minify/core; preserve its major API |
| deepmerge-ts recursive graph stack exhaustion, GHSA-ggr8-5vv4-36mx | Scope 8.0.2 to @prisma/config |
| mysql2 authentication downgrade / unbounded inflate, GHSA-3f6p-5ww8-9rcr and GHSA-rgwj-5xj2-c3m3 | Scope 3.24.5 to Prisma CLI |
| sharp/librsvg, GHSA-wq5f-xc86-pv6w | Upgrade Wrangler 4.148.0 → 4.149.0; resolved sharp 0.35.5 |

The original 11 high audit nodes included affected parent packages, not eleven independent vulnerabilities. No advisories were suppressed, omitted through dependency reclassification, or accepted as exceptions. Full and production-only audits report zero known vulnerabilities on the updated tree.

The deepmerge override crosses a major version because Prisma 7.10.0 pins 7.1.5. Prisma uses its exported deepmerge function as the config loader merger. Config loading, schema validation, client generation and migration SQL generation are checked explicitly alongside runtime tests. This is a project-tested override, not an upstream Prisma compatibility guarantee. Recheck/remove overrides when upstream dependencies incorporate fixes.

glob 10.5.0 still emits an upstream deprecation warning; the current audit reports no known vulnerability for this version. It is retained within node-minify's existing major rather than imposing an unverified major API change. Track its upstream replacement. Wrangler's resolved Miniflare is 5.20261006.1-alpha; this comes from Wrangler's published dependency tree, not an independently selected runtime.

## Verification and upgrade rule

See [the compatibility report](CLOUDFLARE_COMPATIBILITY.md) for runtime evidence and limitations. The experiment lockfile is reproducibility evidence, not the product lockfile. The root product lockfile now exists and was generated independently with these pins/overrides. Use npm ci; regenerate only for deliberate dependency changes.

For every dependency change:
1. Run npm ci from a clean install, npm audit and npm audit --omit=dev. Do not use audit fix --force.
2. Run Prisma validate, generate and migrate diff SQL generation, type checking and the standard Next build.
3. Build and preview OpenNext in the same Linux workspace; run the runtime suite against an isolated database.
4. Before platform changes are accepted for deployment, repeat the hosted compatibility checks and disable the temporary test URL afterward.
5. Record versions, lockfile hash, commands, test results and remaining limitations. A zero audit is a time-bound advisory check, not a complete security review.

Do not upgrade Next to 16.4 with OpenNext 1.20.10: the prior runtime check failed despite a successful build. Do not select Prisma 8 release candidates merely because npm latest points to one.

## Advisory sources

[glob](https://github.com/advisories/GHSA-5j98-mcp5-4vw2),
[deepmerge-ts](https://github.com/advisories/GHSA-ggr8-5vv4-36mx),
[mysql2 authentication](https://github.com/advisories/GHSA-3f6p-5ww8-9rcr),
[mysql2 inflate](https://github.com/advisories/GHSA-rgwj-5xj2-c3m3),
[sharp](https://github.com/advisories/GHSA-wq5f-xc86-pv6w).

Identity/admin increment adds next-auth 5.0.0-beta.32 and @auth/prisma-adapter 2.11.3, matching the earlier compatibility experiment; resolved @auth/core is 0.41.3. Auth.js is still prerelease. Root npm install reports zero advisories; product runtime verification belongs to the identity/admin PR, not the old experiment.

## Connected Finland network
Cytoscape.js **3.34.3**, exact root dependency pin, MIT, built-in TypeScript declarations. No React wrapper or layout extension dependency. Loaded dynamically inside the client network component; CoSE is built in. Install audit and `npm audit --omit=dev` report zero advisories on 11 October 2026. Runtime/build evidence is recorded in `reviews/CONNECTED_FINLAND.md`; no hosted deployment has been performed for this feature. Official documentation: https://js.cytoscape.org/.

## FMI local preview (15 October 2026)

Added exact `fast-xml-parser@5.11.2` for bounded FMI XML parsing. DTD/entities are rejected before parsing. Unit fixtures and isolated Linux/OpenNext build passed. No provider secrets or production refresh activation are introduced.

Local weather preview adds exact-pinned Apache ECharts 6.1.0 (Apache-2.0), lazy-loaded with only line/bar, grid, tooltip, ARIA and SVG renderer registered. npm audit reports zero vulnerabilities.

Shared population/language charts were released in PR62/63; this release retains those components and adds weather legend/data-zoom modules.


## Local Brain table renderer — 18 October 2026

Added exact `remark-gfm@4.0.1` for standard Markdown table parsing in the existing react-markdown renderer. Raw HTML remains disabled and links keep the existing source allowlist. npm installation audit: zero vulnerabilities. Unit SSR rendering, TypeScript and scoped lint are required; Linux Worker build remains a pre-merge gate for this unmerged Brain branch.

## Private Brain release security refresh — 24 October 2026

Updated exact pins to Next 16.4.3, OpenNext Cloudflare 1.20.13 and Wrangler 4.152.0. The new adapter explicitly supports Next >=16.4.1; the older 1.20.10 incompatibility above remains historical evidence. Added scoped same-major patch overrides: dotenvx Undici 6.29.1, Undici 7.29.1 to 7.30.1, ajv fast-uri 3.1.9 and React Hooks lint Zod 4.6.7. No audit suppression or forced major upgrade. Full audit now reports zero known advisories. Linux clean install/build and four-language authenticated control runtime tests passed; hosted verification remains pending.
