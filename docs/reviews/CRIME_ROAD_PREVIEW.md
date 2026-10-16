# Crime and road accidents — local review, 16 October 2026

Local prototype only, on codex/crime-road-preview. No merge, production import or refresh schedule enabled.

## Scope and source coverage

Optional comparison measures reuse the existing statistics importer, publication integrity, cache and CSV/copy tools. The directional note states that green means increase and red decrease, not good or bad. Finnish, Swedish and Russian translations included.

- Crime: Statistics Finland rpk/13h4, 2020–2025, 308 municipality codes. Theft, robbery, assault and property damage; official rates per 1,000 population plus recorded counts. Source revision 2026-05-27.
- Road: ton/12qh, 2020–2025, 307 municipality codes. Injury/death accidents, injured people and fatalities. 2025 is preliminary, 2024 final. Source revision 2026-09-30.
- Sottunga has no road row in this source selection; it remains unavailable, not zero. Years outside the imported snapshot remain unavailable.
- Crime uses its published area classification (alue_28_20210101); road uses alue_23_20260101. No invented remapping or population denominator. These are recorded incidents by place, not personal risk or a municipality safety ranking.
- Excluded partial 2026 periods and seriously-injured/electric-vehicle measures whose source footnotes describe unavailable preliminary values represented by zeros. Do not sum overlapping incident categories.

Sources: https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__rpk/13h4.px/ and https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__ton/12qh.px/ . Attribution: Statistics Finland, CC BY 4.0. Source notes, dimensions and revisions are retained with each published snapshot.

## Cost and integrity

20,310 local observations: 14,784 crime and 5,526 road cells. Measured observation row payload is 5,534,065 bytes (about 5.3 MiB), excluding indexes, metadata and retained versions. No paid services or production Neon usage. Visits read only selected measures, municipalities and year; no upstream requests, and no safety reads when no safety measures are selected. SQL LIMIT/overflow guards and version-specific caching apply.

Importer requires explicit local/live configuration, shared pacing/lease, bounded source responses, exact decimals, validated coordinates/units/status, atomic publication and last-good retention. Two new migrations extend measure/status constraints only for the reviewed metrics. Applied locally and rehearsed on an empty disposable database. Existing pending weather-schedule migration inserted a disabled schedule; no schedule was enabled.

## Validation

- Typecheck and lint passed.
- 121 unit tests passed.
- Full integration suite passed, including all 22 migrations on a disposable local database, importer failure preservation and SQL read budgets.
- Exact 44 captured source cells matched local published values/status. Helsinki 2025 theft: 37,196 and official rate 53.57; injury accidents: 258 (preliminary).
- Malformed import preserves the published version; selected reads are bounded; missing Sottunga exports null; production reader gate rejects. Crime repeat import was a no-op.
- Desktop Chromium, mobile Chromium and iPhone WebKit tests passed (3/3): values, preliminary/missing labels, optional selection, CSV, direction note and filter accessibility.
- iPhone test waits for searchable controls to hydrate before tapping, avoiding a test click against an obsolete fallback layout.

## Review and release gates

Review locally before merging. Production is deliberately gated off. A later approved release requires Linux Worker build, production schema/import review, release verification and a separately reviewed refresh policy. Do not treat these local results as production deployment verification. No safety year-over-year arrows are introduced in this prototype; existing comparison arrows retain their direction-only convention.

Review URL: http://127.0.0.1:18790/en/statistics/compare?areas=KU091%2CKU837%2CKU049&year=2025&measures=vaerak-vaesto%2Ccrime-theft%2Ccrime-assault%2Croad-accidents%2Croad-injured%2Croad-deaths&languages=#people-heading

## Count-first presentation follow-up

Recorded crime now displays the actual whole-number count prominently, with the official per-1,000 rate explicitly labelled underneath. No rounding of rates into counts. Repeated year/source disclosures are consolidated into each measure heading instead of every municipality cell. Typecheck, scoped lint and all three desktop/mobile/iPhone browser tests passed. Local only; not merged.

## Owner-approved release preparation — 16 October 2026

Owner approved dev/main release, production import and overnight refresh. Live comparison gates are enabled; fixture mode remains excluded. Two jobs reuse the existing durable runner, leases, pacing and publication gates. Disabled weekly schedule registrations applied to production through the protected Neon connector with exact Prisma checksums; no service data was deleted. Initial connector formatting errors rolled back before the corrected transaction succeeded.

Linux OpenNext Worker build, 121 unit tests, lint/typecheck, full disposable integration and actual local Worker rehearsal passed. Isolated live scheduler test completed both imports and repeat no-ops, rejected fixture jobs and deduplicated queue requests. Existing local queued jobs were left untouched. Prior desktop/mobile/iPhone comparison tests passed.

Refresh initially checks the reviewed 2020–2025 annual window for revisions weekly. Extending to a new reference year requires reviewing its completeness/source classification; it does not silently include partial 2026 data. Production first-run and deployment verification remain pending.

## Production verified — 16 October 2026

PR79 merged dev as 6e1e3b5525b6b8e33beeef899f29a2ffbb3dd1e2. PR80 merged main as c59ba15069ad9e0e74a482adaac5b23858b53a3c. Exact-main Cloudflare build 1dc825fb-1061-4927-800b-b6c35c38c06d succeeded; independent refresh Worker version 40e21410-b28c-4aa4-9a0f-cdac3d40688d deployed with existing cron unchanged.

Owner explicitly approved correcting three migration checksums after proving committed LF and local CRLF files had identical SQL. Protected Neon correction returned all three expected committed hashes.

Actual scheduled production imports succeeded and published 14,784 crime cells and 5,526 road cells. Hashes match the validated local source snapshots. Versions: crime 1728afa0-7d72-4796-a353-de429e5f0485; road 4340abf8-eaf8-4366-a2c3-49fdfbcf9e68. Production desktop/mobile/iPhone tests passed (3/3), covering values, units, preliminary/missing statuses, filters, CSV and accessibility.

Weekly schedules enabled only after successful imports: next crime 17 October 00:40 UTC, road 01:00 UTC (03:40/04:00 Helsinki summer, 02:40/03:00 winter). No extra cron or paid service. Clearing an idle hint was rejected by automatic approval review; no bypass used, and the existing cron completed both imports normally. Future weekly executions are configured, not yet observed.
