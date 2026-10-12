# Complete registered-mother-tongue rankings

Scope: table 11rm, all 169 published categories (164 named languages plus totals/other/unknown), all 309 areas including the national total, and the app's existing 2020–2025 window. Imported labels retain the official English source text; interface instructions are translated into English, Finnish, Swedish and Russian.

## Accuracy

Top 10 pie and top 15 table rank named languages by unrounded published counts for the selected municipality and year. They use that same table/version/area/year's total as denominator. No preferred languages are inserted. Aggregate categories, zeros, missing and withheld values are excluded. Ties use language code order. Fewer than 15 languages may be shown. Small confidential counts are never inferred from residual totals. The donut leaves the unrepresented share blank rather than renormalizing the displayed ten to 100%.

All 164 named languages remain searchable for history, including languages outside either ranking. Finnish is the initial history selection. Earlier curated fixture snapshots are never presented as complete rankings.

## Data and performance

The live importer reads every category from the source metadata and rechecks metadata/revision consistency. Year requests remain below the existing response/cell limits. Private idempotent 2,000-row inserts precede the original fenced publication transaction. Failed runs retain the published pointer; retries can complete a partial immutable version. Source pacing, deadline, expiry and job ownership checks remain enforced.

The map retains its bounded SQL-filtered overview. Language detail reads one municipality only, with an enforced SQL limit of 5,001 including overflow sentinel (maximum policy is 250 categories × 20 years). The initial selected area is server-rendered; changing municipality uses a public read-only endpoint, cancels obsolete requests, and never displays the previous area's detail as the new area's data. Year changes reuse the loaded history. Only validated municipality codes are accepted. Public endpoint caching is 60 seconds in browser / 300 seconds shared; errors are not cached.

## Verification so far

- Full local live publication: version 91047f1a-984a-40f3-a749-11812c35bd52; 313,326 observations.
- All 1,854 municipality/year rankings independently match SQL row-number rankings; all shares stay within 0–100 and integer counts are preserved.
- 55 unit tests, strict type checks and lint passed. Disposable-database integration checks passed; additional read-filter assertions are included in this release.
- Language-only transfer rehearsed in an isolated database with matching full-row checksum and rollback verification.
- Same verified rows staged in Neon; previous production pointer retained. No PTV, identity, job or unrelated statistics records copied.
- Local Linux/OpenNext build passed. Browser checks passed for Helsinki/Tampere, year switching, Urdu/Vietnamese search, top-10 rendering, top-15 table, both themes and 390px mobile layout. No browser errors. Detail response measured 26,645 bytes with exactly one area and 164 searchable named languages.
- Production release/publication verification remains pending.

## Release and recovery

`scripts/refresh-language-data.ts --rehearse` exercises the isolated transfer. `--production` stages only; `--production --publish` verifies then switches the pointer. Production credentials are entered through hidden terminal input and are never stored. Target is pinned to the existing Suomihaku production database. Keep the previous version c180312f-566e-4d0e-bfc8-ea42d079c649 for rollback. Deploy the SQL-filtered reader before publishing the larger snapshot: old code attempted to read the whole classification at once. Roll back the data pointer before reverting to that old reader.

`scripts/verify-language-rankings.ts` checks local published data and writes a non-secret audit under .git. Raw source evidence is Statistics Finland table 11rm, https://pxdata.stat.fi/PxWeb/api/v1/en/StatFin/vaerak/11rm.px .

Hosted check diagnosis: GitHub Actions could not start because account billing/spending is blocked. The automatic feature-preview build omitted generated Cloudflare binding types. The build:worker script now generates those types itself, so clean builds do not depend on an external preparation command. Production already ran that preparation explicitly.
