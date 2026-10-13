# Repository cleanup audit — 13 October 2026

## Findings and changes

- High: README still described an unlaunched M1 shell; STATUS said the already deployed comparison awaited review. Corrected against verified PR #29/#30 and Cloudflare deployment evidence.
- Medium: tracked `next-env.d.ts` flips between dev/build imports and dirties normal checkouts. Removed from the index only, ignored it, and made typecheck generate it using Next's documented `typegen` command. The local file remains.
- Medium: CI's `verify-connected.ts` checks a reader that no current route uses. Removed that pipeline step; labelled both old reader verification scripts historical. Current service graph/browser and database-budget tests remain.
- Low: `npm audit && npm audit --omit=dev` repeats production auditing. Kept the complete audit once.
- Medium: ownership, local versus compiled preview, test selection and historical evidence were scattered. Added the developer guide and linked it from README.
- Low: added explicit ignored scratch/export directories and backup files. Kept migrations, fixtures and published assets tracked.

## Deliberately retained

Full Node and Worker browser suites cover different runtimes; do not remove either without measuring and replacing runtime-specific coverage. Public origins fixtures include multiple years/areas, suppression cases and checksums; deleting them breaks offline reproduction. Historical screenshots and the isolated compatibility experiment remain evidence, not product dependencies. PTV recovery and live audit tools remain operationally relevant even after the original recovery finished.

## Follow-up priorities

1. Remove the unreferenced standalone reader and obsolete verification scripts in a separate change after preserving any useful assertions against current PTV readers. Shared graph types/components/tests are still active.
2. Add an automated browser scenario for the new municipality comparison (currently pure/database tests and manual browser release evidence exist).
3. Measure CI stage times before narrowing the duplicate-runtime browser matrix. Keep Worker execution as the deployment-target gate.
4. Curate smaller origin fixtures with explicit retained edge cases if repository/CI size becomes material. Do not replace deterministic fixtures with live API calls.
5. Consolidate older milestone runbooks incrementally. Do not treat this pass as exhaustive dead-code or historical-secret analysis.

No production configuration, published data, schema, public UI or paid plan is changed by this cleanup. GitHub Actions remains disabled until explicitly re-enabled. Validate the edited commands locally before merging.

## Validation

Updated Next type generation and TypeScript check passed; lint and all 69 unit tests passed. Documentation checks passed across 73 Markdown files. Ignore checks confirmed generated declarations and scratch exports are ignored while Prisma migration SQL stays visible. Full database/browser suites and hosted CI were not rerun for this tooling/documentation-only change. Production has not been changed.

## Approved follow-up release

Removed the unused standalone `read-connected.ts` and both historical verification scripts; shared graph models, components and regression tests remain. Historical reports are explicitly marked as historical. Added comparison browser checks for compact exact population values, default languages, searched language replacement, five-language limit, explicit Apply, URL/reload persistence, mobile overflow and both-theme accessibility. Fixed test setup to scroll a picker into view before opening it; updated the no-JavaScript service test to use the current directory and its plain-view link.

Validation: lint/typecheck, 69 unit tests, full disposable PostgreSQL integration/read-budget suite, 12 desktop/mobile comparison and service-graph browser tests, docs check and isolated Linux Worker build passed. Dependency audit found zero vulnerabilities. Browser tests used the local live-data app; no production mutations or migrations are part of this release. The initial targeted invocation unexpectedly scheduled the whole desktop dependency project; it was interrupted after exposing the obsolete no-JavaScript test. Both that test and the mobile picker setup were corrected, and the focused suite passed. Hosted GitHub Actions remains disabled; Cloudflare deployment verification follows the authorized dev-to-main release.
