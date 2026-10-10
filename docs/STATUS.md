# Current status

Updated 10 October 2026.

## Ready for you
M0 documentation and the requested Cloudflare compatibility experiment are complete.
Start **M1 only** with [the updated Composer prompt](COMPOSER_HANDOFF.md).
**Primary target: Cloudflare Workers via standard Next.js/OpenNext, using Linux/Docker builds.**
Vercel is a retained fallback. [Read the evidence and limitations](CLOUDFLARE_COMPATIBILITY.md).

There is no product application, package.json or schema at the repository root.
The separate experiments/cloudflare-compat folder contains reproducible test code, not M1.

## Verified
- Private GitHub repository: https://github.com/AliTahir-101/suomihaku-app
- Standard Node baseline: 11 grouped compatibility checks passed.
- Linux-built local Workers runtime: all 11 passed again with patched dependencies.
- Hosted Cloudflare Worker → Hyperdrive → isolated Neon branch: all 11 passed again with patched dependencies.
- Full and production-only dependency audits: zero known vulnerabilities on Windows and a clean Linux install; exact pins/overrides documented.
- Synthetic database users/sessions/verification tokens cleaned up; zero rows verified.
- Test Worker's public and preview URLs disabled after testing.
- Neon development database remains separate; Vercel development/preview variables retained.
- No paid-plan upgrade, real payment or AI call was performed.

## Remaining work
M1–M7 are planned. Real Google/email login, payment lifecycle, production data, caching, jobs,
source correctness, load and security gates remain unverified.
The dependency advisories have been resolved; see [verified pins and overrides](DEPENDENCY_BASELINE.md).
M1 must create its own root lockfile, audit additional packages and test the actual product.
A foundation-only hosted preview is required after M1 review; later milestones verify their own real flows.
No production app/database/domain exists. Vercel Git linkage is pending and optional under the new choice.
See [infrastructure](INFRASTRUCTURE.md) for actual resource state.

After each milestone record commit, commands/results, environment target and limitations in a
[review report](templates/REVIEW_REPORT.md). Never mark a milestone complete merely because files exist.
