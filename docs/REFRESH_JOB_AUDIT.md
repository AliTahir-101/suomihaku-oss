# Refresh job audit — 3 November 2026

AI Hub 328, continuing 322/319 on the existing working branch. Local implementation, **not deployment verification**. Production evidence below is a read-only production read by Grok Bot 3 Nov 2026 20:20 Helsinki, supplied in Hub 328; Codex made no production connection. No grants were applied, configuration changed or deployment performed. Historical rollout claims in other documents remain dated
evidence, not proof of today's settings. All 18 `jobKeys` are present in the
runner's SQL queue allowlist. This is the assigned maintenance increment.

## Complete inventory

Endpoint abbreviations below are exact prefixes:

- **SF**: `https://pxdata.stat.fi/PxWeb/api/v1/en/StatFin/`; GET metadata and POST
  validated `json-stat2` selections. Crime/road statistics use StatFin, not a
  separate police incident API.
- **PTV**: `https://api-gw.palvelutietovaranto.suomi.fi/api/v12/`;
  `x-api-key` remains server-only. National capture uses search plus archived and
  published-since search for every listed resource.
- **FMI**: `https://opendata.fmi.fi/wfs`, WFS 2.0.0 GetFeature,
  `fmi::observations::weather::daily::multipointcoverage`, Finland bbox
  `19,59,32,71`, fields `tday,tmin,tmax,rrday,snow`, two sequential bounded ranges.
- **WEB**: exact registered roots `https://www.hel.fi`, `https://www.espoo.fi`,
  `https://www.vantaa.fi`, `https://infofinland.fi`, `https://www.kela.fi`,
  `https://official-search.example.test`, `https://www.suomi.fi`; `/robots.txt`, approved sitemaps,
  permitted guidance pages only. This job is rejected in the hosted Worker by
  `INGEST_LOCAL_ONLY`. Independent scraping scripts, Migri staging, weather cache
  Worker, Brain fetch Worker, interactive search and manual repair commands are
  not refresh job keys and are not activated here.

`C/S/P/N/W/B` refer to the exact access groups in the next section. All rows also
participate in common runner/health maintenance. **Every migration default is
disabled**. Actual enabled state, mode and cadence require the owner's DB read.
`R` means the bounded scheduled retry policy below; `H` means review-only errors
wait for the normal slot, with no added retry. Last-run columns include only the supplied evidence; other rows remain unverified.

| Job key | Source / endpoint | Migration interval, mode | Reads/writes | Failure/retry and audit findings | Last success | Last failure |
| --- | --- | --- | --- | --- | --- | --- |
| statfin-population-validate | Checked-in 11ra fixture only | 168 h, fixture | C only | VALIDATION_FAILED: H; no upstream request | needs production DB read (owner neon login) | needs production DB read (owner neon login) |
| statfin-population-import | SF `vaerak/11ra.px`, national | 168 h, fixture | C+S | R; dimension/period/unit gates: H | needs production DB read (owner neon login) | needs production DB read (owner neon login) |
| statfin-municipalities-import | SF `vaerak/11ra.px`, municipalities | 168 h, fixture | C+S | R; geography/period/unit gates: H | needs production DB read (owner neon login) | needs production DB read (owner neon login) |
| statfin-age-import | SF `vaerak/11ra.px`, age shares | 168 h, fixture | C+S | R; group totals/percentage units: H | needs production DB read (owner neon login) | needs production DB read (owner neon login) |
| statfin-language-import | SF `vaerak/11ra.px`, broad mother tongues | 168 h, fixture | C+S | R; totals/coordinate gates: H | needs production DB read (owner neon login) | needs production DB read (owner neon login) |
| statfin-languages-import | SF `vaerak/11rm.px`, yearly language slices | 168 h, fixture | C+S | R; streamed staging cleanup needs version DELETE; removed coordinates: H | needs production DB read (owner neon login) | needs production DB read (owner neon login) |
| statfin-origins-arrivals | SF `muutl/11a9.px`, 2020–2025 | 720 h, fixture | C+S | R; resumable nextYear; country/classification gates: H | needs production DB read (owner neon login) | needs production DB read (owner neon login) |
| statfin-origins-birth-regions | SF `vaerak/11rp.px`, 2020–2025 | 720 h, fixture | C+S | R; regional country/age dimensions: H | needs production DB read (owner neon login) | needs production DB read (owner neon login) |
| statfin-origins-birth-municipalities | SF `vaerak/11rq.px`, 2020–2025 | 720 h, fixture | C+S | R; municipality country dimensions: H | needs production DB read (owner neon login) | needs production DB read (owner neon login) |
| statfin-employment-import | SF `tyokay/115x.px` | 720 h, live | C+S | R; employment/unemployment units and labels: H | needs production DB read (owner neon login) | needs production DB read (owner neon login) |
| statfin-rents-import | SF `asvu/15fa.px` | 720 h, live | C+S | R; quarters, room counts, EUR/m²: H | needs production DB read (owner neon login) | needs production DB read (owner neon login) |
| statfin-rent-distribution-import | SF `asvu/15fc.px` | 720 h, live | C+S | R; quartiles/median and room definitions: H | needs production DB read (owner neon login) | needs production DB read (owner neon login) |
| statfin-crime-import | SF `rpk/13h4.px` | 168 h, live | C+S | R; counts versus per-1000 rate, geography: H; redirect registry gap below | needs production DB read (owner neon login) | needs production DB read (owner neon login) |
| statfin-road-accidents-import | SF `ton/12qh.px` | 168 h, live | C+S | R; preliminary 2025, no invented serious-injury metric: H; redirect registry gap below | needs production DB read (owner neon login) | needs production DB read (owner neon login) |
| ptv-helsinki-import | PTV `service/search`, Helsinki/en pilot | 168 h, fixture | C+P | R; obsolete pilot should remain disabled; removal/schema/auth: H | needs production DB read (owner neon login) | needs production DB read (owner neon login) |
| ptv-finland-import | PTV `{organization,general-description,service,service-channel,connection}/{search,archived}` | 168 h, fixture | C+N | R; one page/operation per tick, 14-day capture ceiling; bounded expired-claim requeue; removal/schema/reconciliation guards: H | Published build 11 Oct 2026 (success run timestamp not supplied) | 29 Oct: claimed 02:36:26, swept 02:42:19, LEASE_EXPIRED; service page 154, total 30,248 |
| fmi-weather-history | FMI daily multipointcoverage above | 24 h, live; 04:00 Europe/Helsinki | C+W | R; weather CRUD confirmed; set-based station writes and WEATHER_TX_TIMEOUT; initial/catch-up/coverage guards: H | 3 Nov 04:00 Helsinki, 17 s, changed 4,548 | 2 Nov IMPORT_FAILED; every 17 Oct-2 Nov run failed in 66-68 s |
| brain-source-ingestion | WEB roots above; optional metered browser rendering and local embeddings | 24 h, live | C+B locally; C only in hosted rejection | Hosted INGEST_LOCAL_ONLY: H; node failures have independent 1 h/24 h retries and policy holds; **verify grant locally**, no production Brain grants proposed | needs production DB read (owner neon login) | needs production DB read (owner neon login) |

Default evidence: migrations `202610100002_identity_jobs` (168 h/disabled),
`202610100003_statistics` (fixture mode/population), `202610100005_municipalities`,
`202610100006_demographics`, `202610100007_named_languages`,
`202610100008_ptv_directory`, `202610100009_national_ptv`,
`202610100010_origin_dimensions` (720 h, despite later weekly production policy),
`202610150001_economy`, `20261015220000_weather_history_schedule`,
`202610160012_safety_schedules`, `20261019190000_brain_ingestion`.
The weather migration sets next due to NOW()+1 day; queue/configuration code
anchors subsequent regular runs at 04:00 Helsinki. Admin edits support 24/168/720
hours; weather is constrained to 24/live. Recommended weekly cadences are not
migration defaults or current production settings.

## Exact database access and transaction boundaries

S = SELECT, I = INSERT, U = UPDATE, D = DELETE. Requirements include Prisma
RETURNING projections, raw SQL predicates, upserts and row locking. The central
hosted map is [refresh-permissions.ts](../src/lib/refresh-permissions.ts).
Table privileges below are needed only by the specified paths; no broad auth
UPDATE or User access is needed. Cascade child deletion requires no direct child
DELETE grant; it is performed by the database referential action.

| Group | Tables and exact privileges | Purpose / raw SQL / locks |
| --- | --- | --- |
| C, all jobs | JobSchedule S,U; JobRun S,I,U; AuditEvent I,S (Prisma create RETURNING); ProviderLease S,I,U; AppMetadata S,I,U | Transaction locks schedule FOR UPDATE; creates run and queue audit atomically. Runner claim UPDATE/subquery FOR UPDATE SKIP LOCKED, fenced completion/failure; job/provider leases; retry state commits with failure. Expiry updates capped at 100 per tick. No User lookup for actor `scheduler`. |
| S, all statistics | StatisticDataset S,I,U; StatisticVersion S,I; StatisticObservation I; StatisticSync S,I,U; ProviderLease S,I,U; AppMetadata S,I,U | Upsert dataset and publish pointer in a transaction; lease and JobRun FOR UPDATE; previous observations require StatisticObservation S for existing-version comparison (all published scopes). Raw jsonb_to_recordset INSERT for named languages. |
| S, named languages additionally | StatisticVersion U,D; StatisticObservation S | Streamed capture updates hash/metadata; failed or duplicate private staging version deleted in finally; its observations cascade. Other statistics scopes do not directly UPDATE/DELETE versions or observations. Central map is the union. |
| P, Helsinki PTV | ServiceCatalogue S,I,U; ServiceVersion S,I; ServiceRecord I; DirectorySync S,I,U; ProviderLease S,I,U; AppMetadata S,I,U | Fenced transactional publication. Previous count comes from ServiceVersion, not a ServiceRecord SELECT. No pilot record deletion. |
| N, national PTV | PtvCatalogue S,I,U; PtvBuild S,I,U,D; PtvEntity S,I,U,D; PtvChange S,I,D; ProviderLease S,I,U; AppMetadata S,I,U | Short fenced capture/reconciliation transactions; upsert/delete exact entities; change inbox insert/read/delete; raw payload comparison; unchanged staging build DELETE cascades entities/change inbox. PtvChange is not updated. |
| W, weather | WeatherHistoryBuild S,U; WeatherHistoryStation S,I,U; WeatherHistoryDay S,I,U,D; AppMetadata S,U; JobRun S | Pointer/build reads; sequential network requests before transaction; advisory transaction lock 78224631; JSON-recordset day INSERT ON CONFLICT UPDATE, bounded date-window DELETE, one bulk station read, one station upsert per chunk and pointer update. Scheduled refresh does not INSERT builds. Grok Bot confirms effective S/I/U/D on all three weather tables; missing grants are not the observed weather issue. |
| Daily job history | JobRun S,D and U for row locking; AppMetadata S,I,U | 100-row max, FOR UPDATE SKIP LOCKED, 30-day/latest-five protections. `job-history-maintenance` gate. |
| Daily privacy retention | Session SELECT(id,expires),D; VerificationToken SELECT(expires),D; RateBucket SELECT(expires),D; AuditEvent S,D; AppMetadata S,I,U | No locks or UPDATE on cleanup tables. Session/AuditEvent: 101 candidate sentinel, 100 deletes and cutoff recheck. VerificationToken/RateBucket: expiry-only DELETE with 5 s statement timeout. Existing AuditEvent INSERT remains needed for queueing. Owner-only SQL NOT APPLIED. |
| Daily permission/alert/idle | AppMetadata S,I,U; JobSchedule S; JobRun S; ProviderLease S | Catalog privilege queries; daily permission snapshot, alert claim/outcome and heartbeat; bounded health LATERAL reads, idle hint. No data-row read of auth tables by self-check. |
| B, local-only ingestion | BrainIngestSource S (claim joins source; locks node only); BrainIngestNode S,I,U; BrainIngestDecision S,I,U; BrainWebSource S,I,U; BrainWebChunk S,I,D; BrainBrowserBudget S,U; BrainBrowserReservation S,I,U; RateBucket S,I,U | Node claims/publication fences; discovery/decisions upsert; page+vector replacement transaction; browser reservation before use, settlement; shared crawl pacing. Seed/setup's BrainIngestSource INSERT is outside runIngestionTick. **Verify grant** for Brain tables created 18–21 Oct; not proposed for the hosted refresh role. |

No SERIAL, identity or sequence-backed ID exists in the relevant migrations:
IDs are text generated by Prisma/application or source identifiers, so **no
sequence privileges** are required. Schema USAGE, database CONNECT and execution
of PostgreSQL built-ins are prerequisites. Weather uses
`pg_advisory_xact_lock(bigint)`; local Brain uses locks 747290 (crawl), 747291
(page storage), 747293 (browser budget), 747294 (frontier). Standard PostgreSQL
grants PUBLIC EXECUTE on these built-ins; verify if the owner hardened function
privileges. No elevated role, CREATE, RLS bypass, advisory-lock extension or auth
User privilege is needed. Job/provider fences still require their existing locking privileges. Privacy retention no longer uses FOR UPDATE and needs no UPDATE privilege on its cleanup tables.

AppMetadata keys: `refresh-runner`, `refresh-alert:YYYY-MM-DD` (Helsinki day),
`refresh-permission-check` (one durable latest-day result), `refresh-retry:<jobKey>`
(one record per scheduled key), `job-history-maintenance`,
`privacy-retention-maintenance`, `weather-history-local`, and
`provider-address:<sha256 of fixed source endpoint>`. Statistics pointers live in
StatisticDataset, PTV pointers in their catalogue tables. Local crawl pacing is
`RateBucket.key = brain-crawl:<approved origin>`, not AppMetadata. Browser and
ingestion checkpoints live in their dedicated tables. New permissions/retries
do not add unbounded daily metadata rows; the existing alert-per-day storage
policy remains unchanged.

## Privilege findings and proposed, NOT approved grants

Read-only production read by Grok Bot 3 Nov 2026 20:20 Helsinki:

- Session, VerificationToken and RateBucket: no effective privileges. AuditEvent: table SELECT/INSERT/UPDATE, no DELETE. No column grants. This identifies the 3 Nov 19:12 privacy-retention failure as permission denied.
- PtvBuild: SELECT/INSERT/UPDATE, missing DELETE needed by the unchanged-publication cleanup. All WeatherHistory tables have SELECT/INSERT/UPDATE/DELETE.
- Schema USAGE is present; refresh is neither superuser nor BYPASSRLS and has no role memberships. Other table ACLs were not supplied and remain unverified.
- Weather succeeded 16 Oct in 18-20 s; failed 17 Oct-2 Nov with IMPORT_FAILED in 66-68 s; succeeded 3 Nov 04:00 in 17 s (changed 4,548). Station update count 5,790 (~10.7 runs x ~540 station writes) despite three successes supports failures deep in the transaction. The supplied omission plan had 7,521 function rescans, 28.3 million rejected join pairs and 1.8 s execution with preparsed JSON. Combined with ~6 s FMI fetch + 60 s transaction limit, this strongly implicates transaction expiry; raw historical timeout diagnostics are unavailable.
- PTV's two failed runs: 22 Oct claimed 09:30:48, swept 09:36:43, connection nextPage 867 / expectedTotal 176,453; 29 Oct claimed 02:36:26, swept 02:42:19, service nextPage 154 / expectedTotal 30,248. The latter candidate remains staging. Worker termination mid-step is consistent with these leases; CPU/memory exhaustion is a hypothesis, not a measured limit breach. Published build remains 11 Oct.

The old table-wide SELECT and timestamp UPDATE retention SQL is **SUPERSEDED; do not apply it**. Its historical approval does not authorize executing the replacement here. The replacement [owner-only SQL](../scripts/sql/refresh-role-retention-grants.sql) is headed NOT APPLIED and includes only the specified column reads/DELETEs, AuditEvent UPDATE revoke and PtvBuild DELETE. Code search found AuditEvent create calls and retention DELETE, no refresh UPDATE. Direct DELETE remains table-wide; application cutoffs plus timeouts are not a database-enforced retention-only capability.

Everything below is a minimal hosted-path proposal for owner
comparison against actual ACLs, **NOT additional approval**. Grant only missing
privileges after review; do not blindly reapply a blanket table/database grant.

```sql
GRANT SELECT, INSERT, UPDATE ON "AppMetadata", "ProviderLease",
  "StatisticDataset", "StatisticSync", "ServiceCatalogue", "DirectorySync",
  "PtvCatalogue", "WeatherHistoryStation" TO suomihaku_refresh;
GRANT SELECT, UPDATE ON "JobSchedule", "WeatherHistoryBuild" TO suomihaku_refresh;
GRANT SELECT, INSERT, UPDATE, DELETE ON "JobRun", "StatisticVersion",
  "PtvBuild", "PtvEntity", "WeatherHistoryDay" TO suomihaku_refresh;
GRANT SELECT, INSERT ON "StatisticObservation", "ServiceVersion" TO suomihaku_refresh;
GRANT INSERT ON "ServiceRecord", "AuditEvent" TO suomihaku_refresh;
GRANT SELECT, INSERT, DELETE ON "PtvChange" TO suomihaku_refresh;
-- Prerequisite only if absent; verify existing schema/database access first:
GRANT USAGE ON SCHEMA public TO suomihaku_refresh;
-- Only if EXECUTE was revoked from PUBLIC and owner approves restoring it:
GRANT EXECUTE ON FUNCTION pg_catalog.pg_advisory_xact_lock(bigint) TO suomihaku_refresh;
```

AuditEvent SELECT already exists in the supplied effective ACL; INSERT above is existing queue functionality. No Brain, User, Account, database-wide,
default-privilege, sequence or all-table grants are proposed. The self-check
reports missing table/column privileges using the current runtime role. Missing
tables/columns are findings; it never creates them. CONNECT, schema USAGE and
function EXECUTE require owner verification separately. If AppMetadata itself
is inaccessible, the self-check cannot persist its daily gate; sanitized errors
remain in Worker logs and email delivery may also fail at its durable claim.

## Upstream API and schema drift

Official references reviewed for this audit:

- FMI [WFS/time-series manual](https://en.ilmatieteenlaitos.fi/open-data-manual-time-series-data)
  and [open-data service entry point](https://www.ilmatieteenlaitos.fi/avoin-data).
  XML namespaces are stripped; extra unrelated metadata is tolerated. The exact
  five measurement fields/order, tuple widths, station identity/coordinates,
  complete feature counts, bounds and unique dates are checked. Added measurement
  fields, renamed required elements or different tuple/encoding formats fail
  closed. The 95% overlap guard is unchanged and is not an outage workaround.
- PTV [v12 API documentation](https://docs.palvelutietovaranto.suomi.fi/api-documentation/v12/)
  and [official v12 changelog](https://kehittajille.suomi.fi/palvelut/palvelutietovaranto/rajapinta-ja-arkkitehtuuriuudistus/asiakastestiympariston-v12-rajapinnan-muutosloki).
  All five search and archive resources share strict pagination. Required IDs,
  connection pairs, languageVersions object and service coverage enum changes
  are rejected. Additional fields are retained; top-level migratedAt alone is
  ignored for content stability. Missing optional title/text fields can become
  explicit fallback/empty values, so passing normalization does not guarantee
  semantically unchanged content. The Helsinki pilot validates its narrower
  English text/coverage contract more strictly. Renamed optional fields can
  therefore pass the national parser; field-diff monitoring flags this risk.
- All ten StatFin tables use the same
  [PxWeb API specification](https://statfin.stat.fi/api1.html) and
  [official interface/change notices](https://stat.fi/fi/palvelut/tilastodatapalvelut/avoin-data-ja-rajapinnat/tietokantojen-rajapintakaytto),
  with JSON-stat2 structure and exact decimal token preservation. Extra top-level
  metadata is generally tolerated; dimensions/counts/classification IDs,
  expected category membership, units, statuses, periods and malformed values
  fail their parser gates. Origins/economy compare captured labels and members;
  annual origin windows remain 2020–2025. Crime has its own 2021 geography and
  per-1000 unit checks; road accidents retain preliminary flags. New reference
  years/classifications require review rather than widening checks. Syntax or
  novel guard errors can still be wrapped as IMPORT_FAILED; original sanitized
  error class survives, but arbitrary source messages are deliberately omitted.
- Local web ingestion has no versioned publisher API contract. Source/use
  policies live in `brain/ingestion/policy.ts`, `municipal-sources.ts` and
  `brain/web-cache-policy.ts`. [Robots specification](https://www.rfc-editor.org/rfc/rfc9309)
  and [sitemap protocol](https://www.sitemaps.org/protocol.html) describe transport
  formats, not permission to reuse every official page. XML root/namespace,
  depth, bytes, host/path, robots and extraction checks reject unsafe changes;
  redesigned HTML may lose semantic content despite syntactically valid markup.
  Browser fallback remains separately metered and local-only. No web scraping is
  performed by the live contract diagnostic beyond fixed robots reads.

`refresh-contracts.test.ts` exercises actual parsers and pinned field sets;
sanitized synthetic PTV examples include all search/archive resources and the
November pair change. Existing captured FMI/StatFin fixtures are reused with
provenance intact. Safety metadata examples are explicitly synthetic; captured
safety response cubes remain unchanged. See [fixture provenance and limits](../tests/fixtures/refresh-contracts/README.md).
`npm run contracts:live` is an optional, read-only, bounded diagnostic, not CI
or an automatic job. It skips PTV without its key, never loads `.env`, and prints
only known missing field names/counts of added fields. It was **not run** in this
task. Optional fields and empty tiny pages need human interpretation. Contract
fixtures prevent parser regressions; they cannot predict all future changes.

Remaining upstream gap: `sourceAddresses` currently contains eight StatFin
endpoints but omits crime/road. Their transport still rejects redirects, but
does not create an address-review proposal for them. `listAddresses` also takes
15 records although the registry contains 18 endpoints, so older approved
overrides can be omitted if all endpoints acquire records. This audit records
the limitation; no endpoint/version or redirect-following policy is changed.

## Swallowed errors and diagnostics

| Path / catch | Before this round / remaining behavior |
| --- | --- |
| jobs.ts handler catch | All 18 claimed job keys use safe per-job code/diagnostics. Failed status and retry scheduling now commit together. Lease expiry logs each actual changed row. Queue/claim errors happen before a run exists: Worker logs `refresh-tick-failed`; no invented run success. |
| ptv/national-import.ts failure-record catch | Previously `.catch(() => undefined)` hid recording failures. Now emits `ptv-failure-record-failed` with safe reason and retains original thrown cause. |
| ptv/transport.ts network catch | Previously intermediate network failures vanished, final error was only PTV_NETWORK. Now sanitized event per failed attempt, final cause retained. HTTP statuses still map to stable fixed error codes. |
| statistics/transport.ts network catch | Now shared sanitizer instead of unrestricted Error.name; final SOURCE_NETWORK preserves cause. Three transport attempts/pacing unchanged. |
| statistics/import.ts and ptv/import.ts catch/finally | A failed sync outcome write or lease release can replace the propagated original exception. Original sanitized exception is now logged at catch entry before the write; release failure still reaches the runner. |
| job-history.ts catch | Previously only generic maintenance-failed event. Now original safe reason logged before outcome update. An outcome-write or claim error can still fail the tick; Worker attempts its alert before rethrowing. |
| refresh-wake.ts KV read/write catch | Existing fail-open warning now includes sanitized reason; no indefinite blocking on KV error. Invalid JSON idle hints still silently return null by design. |
| privacy-retention.ts | #319 already isolates claim/cleanup/record failures and logs original reason first. No new silent cleanup path. |
| refresh-health.ts | Mail delivery failure logs safe reason; no blind same-day resend. Health query failure now yields a diagnostic alert when its claim is possible, rather than hiding permission findings. |
| provider-addresses.ts safeTarget/proposal | Invalid URLs intentionally return false/fixed reason; no raw redirect URL or exception is logged. Invalid persisted JSON can fail an import; it is not silently swallowed. |
| ptv/national-contract.ts safeWebUrl/archivedIdentity | Invalid display links become null; malformed archive pairs become PTV_SCHEMA. No exception details logged for rejected untrusted values. |
| brain/ingestion/runner.ts | Local node errors remain a processed-node result with a node-specific retry/hold, not necessarily failed JobRun. Now logs node error code and safe reason, plus failed node-outcome writes. URL/robots filtering catches still drop individual candidates without exception text; discovery reports excluded counts. Municipal-link robots filtering has no per-link reason count. |
| brain/ingestion/store.ts and municipal-links.ts | Policy/invalid candidate URLs are filtered without per-URL reasons; no secrets/URLs logged. Sitemap/fetch wrappers replace low-level encoding/redirect errors with fixed policy codes. |
| refresh-retry.ts / refresh-permissions.ts | Malformed persisted retry/report JSON is rejected without raw text: no retry for bad state, failed permission-report indicator. This is defensive input handling, not a successful check. |

`ptv/public-cache.ts`, `statistics/public-cache.ts`, PTV discovery UI, and
interactive saved-source read fallbacks are outside the scheduled call graph.
No free-form exception message/SQL/provider body is added to logs or email.
The audit deliberately leaves privacy-preserving per-link filtering unchanged.

## Bounded retry policy and staleness

Previously queueing immediately advanced nextRunAt, so a failed daily/weekly/
30-day job waited the entire interval. Transport retries (up to three inside
StatFin/PTV request budgets) did not change this. Weather had no request retry.
National PTV pending captures and multi-year origins already continued on later
ticks; pending is not failure. Local ingestion nodes retain their own retry/hold
policy (1 h operational, 24 h source-content failures; policy holds blocked).

New scheduled-run state uses one `refresh-retry:<jobKey>` AppMetadata row:
runId, schedule revision, original periodEnd, retries and optional retryAt.
Failure/expiry and retry scheduling are transactional. A failed scheduled run
gets 1 h, then 4 h, then 8 h after failure, at most three retries and only before
the next regular slot. The schedule row lock, run identity, revision, due-time
and enabled-state checks prevent stale/manual/disabled runs changing schedules.
Each retry restores the original next regular slot before running. A delayed
retry crossing a period boundary coalesces from the original slot, not its
backoff time. New periods reset the retry count. A fresh JobRun is created per
retry; existing published data is preserved. Origin retries can safely recheck
earlier years; national PTV uses its existing staging/capture rules.

Only allowlisted operational errors retry (`IMPORT_FAILED`, `PTV_IMPORT_FAILED`, `WEATHER_TX_TIMEOUT`,
lease/busy/network/HTTP/deferred/run-budget codes and weather lease/publication
races). Unknown, schema, auth/key, quarantine, removal review, initial-import,
catch-up, coverage regression and policy codes get no added retry. They still
reach their next ordinary enabled schedule; this change does not disable jobs
automatically. Existing runs queued before rollout have no scheduled retry-state ownership. Round three additionally requeues a dead national PTV claim up to three times per JobRun when a compatible staging build is within the 14-day bound, even for a pre-rollout run. The durable recovery counter survives successful pending ticks; exhausted/non-resumable runs retain the ordinary bounded scheduled retry policy. Configuration edits invalidate old retry state.

Weather keeps its next regular 04:00 Helsinki slot across DST. There is no hard
execution window in the existing implementation: a delayed cron already runs
outside overnight, and FMI captures completed UTC days. Retries can therefore
run at approximately 05:00, 09:00 and 17:00 after an immediate 04:00 failure.
No partial UTC day, coverage relaxation or extra per-run FMI range is introduced.
This is a daytime retry policy for owner review, not a new production cron.

Daily alerts now use Helsinki calendar days. Enabled schedules with no successful
run in their current sourceMode within 2× intervalHours are stale; weather uses
48 hours. Never-run jobs are immediately stale. Queued/running status does not
suppress staleness; successful fixture runs cannot clear live staleness. Last
success is shown explicitly in Helsinki time. LATERAL queries limit to one
success/latest run per schedule and at most 20 reported jobs (18 supported).
The latest-failure behavior remains alongside this new signal. Permission
findings use the same durable alert claim; mail failure still consumes that
day's attempt. The permission check runs once per Helsinki day on an awake
Worker tick and does not block imports on failure. KV hints can delay it about
17 minutes; disabled/missing cron cannot execute it at all. Independent uptime
monitoring is still a separate operational gate.

## Evidence and owner next steps

See [round-three review](reviews/REFRESH_GUARDS_ROUND3.md) for current results and files; preserve [round-two evidence](reviews/REFRESH_GUARDS_ROUND2.md) as historical. Fill remaining production inventory gaps separately; compare actual ACLs with the central map before the owner reviews/runs replacement SQL.
Run disposable PostgreSQL integration and the Linux Node 22/OpenNext build in
an authorized environment, review retry timing and audit findings, then obtain
owner review. No merge, grant execution or deployment is authorized by local
test counts.
