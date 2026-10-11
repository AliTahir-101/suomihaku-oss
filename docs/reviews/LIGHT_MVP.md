# Light MVP review

11 October 2026. Separate review increment stacked on PR #9; not merged or deployed.

## Changes
- Admin-only email requests, Auth.js sign-in callback and session checks enforce the configured allowlist. Existing non-admin sessions no longer authorize access.
- Business links and route removed from the public MVP. English only; FI/SV have hover and keyboard-focus availability hints.
- Stacked statistics cards and the named-language section have separation without adding gaps inside side-by-side grids.
- Small magnifying glass incorporated into the existing S/dot tile; wordmark retained. See [legal limits](../LOGO_REVIEW.md).
- [Live-data bootstrap](../LIGHT_MVP_LAUNCH.md) is documented only, not executed.

## Validation
- Lint, TypeScript and documentation checks pass; 41 unit tests pass.
- Local OpenNext/Worker browser run: 28 checks passed across foundation, statistics, themes and auth. Four admin-login checks encountered the existing local email rate budget (429), rather than bypassing that safeguard.
- All six desktop/mobile auth checks passed against a newly migrated isolated local test database with captured email: admin login, scanner-safe redemption, logout, one-use token, job controls, and non-admin rejection. This rerun used Next development runtime on port 18790, not Worker runtime; it does not replace CI's full Worker checks.
- React review: no new dependencies, data fetching, hooks, client secrets or unbounded reads. Server-side access is checked independently of hidden navigation; decorative logo SVG has an accessible parent link, language hints support keyboard focus.

## Limits
Production availability, data transfer and trademark clearance remain outstanding. National PTV publication/audit is still a separate PR #8 gate. PR #9 must merge only after #8. This increment needs its own owner review and CI.
