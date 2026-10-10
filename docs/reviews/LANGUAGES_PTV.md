# Named languages and PTV review
Date: 10 October 2026. Branch: codex/statistics-discovery-ptv, stacked on PR #6. Do not merge without owner review.

## Delivered scope
Fifteen named-language map layers and exact values, selectable trends, interactive SVG composition charts, immediate dismissible tooltips, language-aware observation identity, and protected named-language/PTV job controls.
PTV is a bounded Helsinki/English-description service pilot with immutable snapshots and public sample directory. Relationships and national coverage are next stages, not implemented completeness.
Free native rendering and bundled maps; no added dependency, paid API or paid-plan change.

## Evidence
- Typecheck and lint pass.
- 25 unit tests pass.
- All eight migrations apply to a fresh disposable local database; integration suite passes, including atomic failure preservation, no-op/revisions, PTV deletion quarantine/stale claim and both new job dispatches.
- 30 Next browser tests pass on desktop/mobile, including light/dark accessibility, no-JavaScript tables, named-language suppression, keyboard donut interaction, Escape tooltip dismissal, directory search and admin controls.
- Production and full dependency audits: zero advisories.
- Live imports to guarded local Postgres: PTV 751 services; language 31,518 observations with fixture-matching semantic hash.
- Documentation links/basic credential-pattern check passes.
- Linux/Docker OpenNext build and all 30 local Worker browser tests passed. Visual review found and corrected a directory search-field styling issue; the final cosmetic revision is covered by the subsequent CI run and focused Worker rerun.
- GitHub CI is recorded on PR #7; owner approval requires its final revision to pass.
- Visual evidence: chart composition and named-language trends were inspected in the local preview. The browser review tabs remain available to the owner.

## Material limits
No production deployment or hosted scheduler; runner must be active locally. PTV v12 is beta. Pilot excludes national-only/region-only services and unresolved related entities. Raw directory counts do not establish availability, demand or quality. Public preview uses explicitly labelled fixtures by default.
Data retention, shared read cache, hosted load/recovery tests and credential-expiry alerts remain launch gates. Language suppression is retained, not inferred. New migrations are additive; they have only been applied locally.
