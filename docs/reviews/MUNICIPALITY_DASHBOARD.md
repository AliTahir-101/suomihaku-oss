# Municipality dashboard review
Owner review required before merging this new increment. Approvals for PRs 2 and 4 do not apply to this PR.

Implemented: all 308 municipality boundaries, national plus municipality population series, stored-source selection, map count/growth layers, interactive year/area filters, population trend, exact tables, source dates/formulas and local admin import controls.

## Validation on 10 October 2026
- Lint, TypeScript and documentation checks pass.
- 15 unit tests pass, including all-year national reconciliation and growth/missing/zero-denominator cases.
- Disposable-database integration passes: empty database migrations, exact stored values, publication/no-op, historical revisions, fencing/concurrency, source-mode isolation and queued municipality execution.
- Explicit live local import: 1,854 cells, same content hash as captured fixture. No production database touched.
- Linux/Docker OpenNext build passes; all 24 desktop/mobile browser checks pass on local Cloudflare workerd. Includes identity/admin regression, map selection, filters, light/dark accessibility, reduced motion, exact tables without JavaScript and horizontal overflow.
- Full and production npm audits: zero advisories; no new package dependency.
- Visual review of the running Cloudflare dashboard completed. Map data is 108,069 UTF-8 bytes / 36,176 gzip bytes (geometry asset only, not total page JavaScript).
- Fixed discovered badge contrast regression by scoping styles; fixed the preview banner landmark; removed the shared streaming loading boundary so async data remains available without JavaScript. Small coastal polygon centres can fall outside the actual municipality; the map test now clicks a genuine interior area rather than forcing a click through another polygon.

## Review and limitations
Open http://localhost:18788/en/statistics. The local preview uses a labelled captured official snapshot; live imports are stored separately. Review population counts and growth, municipality/year controls and the exact tables.

[Dashboard contract and next layers](../STATISTICS_DASHBOARD.md). Population only: age/language/housing/employment layers remain future increments. The first SVG implementation does not provide geographic zoom, multivariate comparison or forecasts. Shared edge caching and hosted scheduling remain launch gates; no claim of high-concurrency production readiness. No cloud production deployment, paid upgrade or historical snapshot deletion. Independent GitHub CI must pass before this PR merges.
