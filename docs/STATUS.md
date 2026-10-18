## Standalone services layout — 18 October 2026

Ported only the reviewed local Find Services form layout: full content width, grouped label/control fields, three desktop columns (search spans two), two tablet columns and one mobile column. Existing card grid aligns at the top. Filtering, source text, data access and AI features are unchanged.

Local checks passed: lint, TypeScript, 121 unit tests, isolated database integration suite, documentation, zero-vulnerability audit and Linux OpenNext Worker build. Sixteen layout checks cover fi/en/sv/ru, desktop Chromium/mobile WebKit and light/dark themes; filter search/selection and submitted query parameters also passed. Reviewed screenshots. GitHub Actions remains disabled; release follows dev to main with live verification.

## Find Services navigation release — 18 October 2026

Isolated from the unmerged Brain branch: main navigation now orders Search, Find services, Statistics; services is removed from Explore Finland, and nested service/statistics pages retain the active main tab. Existing four-language labels are reused. No AI changes, dependencies, database/schema changes or service-data imports are included.

Local validation passed: lint, TypeScript, 121 unit tests, integration suite against a separate local database, documentation check, dependency audit (zero vulnerabilities), and Linux OpenNext Worker build. Browser checks passed for fi/en/sv/ru on desktop Chromium and mobile WebKit: order, links, active tab, no duplicate services entry and no horizontal overflow. GitHub Actions remains manually disabled; no hosted CI pass is claimed. Production verification follows the approved dev-to-main release.

## Homepage and origins clarity — approved release, 16 October 2026

Localized homepage identity, metadata/sharing previews and selected-year origins definitions are ready locally. 16 desktop/mobile browser checks, static checks and 121 unit tests passed. [Evidence](reviews/ORIGINS_COPY_CLARITY.md). Owner approved dev/main release; isolated Linux build passed. Production verification pending.

## Crime and road accidents — production verified, 16 October 2026

PR79/80 merged dev/main, exact-main Cloudflare deployment succeeded, both scheduled first imports published and three live browser checks passed. Weekly overnight refresh enabled after publication. [Release evidence](reviews/CRIME_ROAD_PREVIEW.md#production-verified--16-october-2026).

## Crime and road accidents — local review, 16 October 2026

Optional measures with official rates/counts, clear preliminary/missing data and directional-colour note. Local 2020–2025 import and source-value checks passed, along with 121 unit tests, integration, lint/typecheck and three desktop/mobile browser checks. [Evidence](reviews/CRIME_ROAD_PREVIEW.md). Awaiting owner review; no merge or production changes.

## Rent benchmark clarity — local review, 16 October 2026

Nine official Q2 rates matched local data. Added transparent rate/area formulas and optional advertised-rent comparison, preserving missing data and excluding electricity. Lint/typecheck, 118 unit tests and three browser checks passed. [Evidence](reviews/RENT_BENCHMARK_CLARITY.md). Awaiting review; not merged or deployed.

## Service contacts and housing estimates — release validation, 16 October 2026

Owner approved dev and production release. Local lint, typecheck, 117 unit tests, docs and dependency audit passed. Contact actions and rent estimate presets/custom sizing passed desktop and iPhone browser checks. Integration/Linux build and production verification are release gates; no migrations, data imports or schedule changes required.

## Optional monthly rent estimate — local review, 16 October 2026

Housing is simplified with an optional floor-area estimate and clear missing values. Desktop/iPhone browser checks, lint and typecheck passed. [Evidence](reviews/HOUSING_RENT_ESTIMATE.md). Awaiting owner review; no merge or deployment.

## Service contact actions — local review, 16 October 2026

Provider links and safe tap-to-call actions are visible beside named contact channels, with clear missing-contact states and no extra database requests. Local validation passed. [Review evidence](reviews/SERVICE_CONTACT_ACTIONS.md). Awaiting owner review; not merged or deployed.

## Optional annual weather comparisons — local review, 16 October 2026

Weather measures now belong to the main comparison selector/table; the separate monthly section is removed. Local 2024 history enables 2025 comparisons with same-station, complete-period gates. Missing coverage is explicit, and copy/CSV includes selected weather. No production changes. [Review evidence](reviews/WEATHER_COMPARISON.md). Owner review required before merging.

## Site-wide mobile selector audit — 16 October 2026

All 25 public searchable selectors and 27 local admin selectors passed Safari-engine and mobile Chromium touch checks. The finalized public browser suite passed 12 tests, including actual form submission, language multi-selection and weather-hour selection. No further application defect found; the shared repair is already live. Added opt-in populated-data regression coverage; see [audit evidence](reviews/MOBILE_SELECTOR_AUDIT.md).

## Weather municipality request optimization — 16 October 2026

Measured an intermediate default-station history request while a new municipality forecast was pending. History now waits for the selected forecast before resolving its nearest station. Delayed-response regression passed on desktop/mobile; lint and typecheck passed. Local mobile switching showed no long tasks. This does not change provider caches, schedules, or add services.

## iPhone selector touch repair — 16 October 2026

Safari/WebKit reproduced ignored option taps in the production shared selector. Cancelling pointerdown suppressed its touch-generated click. The picker now prevents only mouse-down focus transfer, preserving touch activation and list scrolling. Local WebKit/mobile Chromium touch tests and desktop/mobile keyboard/accessibility checks pass; lint and typecheck pass. The new touch test fails against the old production version, as expected. Release verification pending.

## Weather live; location navigation correction — 16 October 2026

Weather was released through PRs #64/#65. Production history and the overnight 04:00 Helsinki schedule are verified. A reported browser geolocation issue was reproduced: client navigation retains the original document policy. A consistent self-only location policy and a real browser geolocation navigation test are being validated; permission remains opt-in.

## Weather release verification — 16 October 2026

Owner approved release. Local and actual hosted weather checks passed; production history staging is in progress. Website merge/deployment and enabled overnight job verification remain pending. See [release evidence](reviews/FMI_LOCAL_PREVIEW.md).

## Weather shared nearby fallback — local review

Nearby forecasts now have bounded persistent fallback using shared forecast points, with visible approximation and stale-data notices. Local unit/browser/cache checks passed; production weather remains disabled. The previous emulator restart test was corrected and strengthened. See [current weather evidence and launch gates](reviews/FMI_LOCAL_PREVIEW.md).

## Combined weather forecast — local review

Temperature and wind share a dual-axis panel; precipitation stays below. Added linked time windows and compact expandable data notes. Fourteen weather browser checks, typecheck and lint passed; owner review remains required. [Evidence](reviews/FMI_LOCAL_PREVIEW.md).

## Stacked hourly weather charts — local review

Local weather preview now uses aligned temperature, hourly precipitation and wind panels with one Helsinki timeline, shared tooltips and keyboard time selection. FMI fields verified; missing values remain gaps. Existing cache/request count retained. 108 unit and 14 weather browser checks passed. Still local-only; production cache/refresh/retention gates remain. [Evidence](reviews/FMI_LOCAL_PREVIEW.md).

## Shared population and language charts — local review

ECharts now renders population and language trends, compositions and named-language history through a shared lazy runtime. Map/network unchanged. No extra data requests; exact tables remain. Local desktop/mobile smoke and weather chart regression checks passed. Owner review required before merge. See [review evidence](reviews/FMI_LOCAL_PREVIEW.md).

## Weather chart local review

Apache ECharts monthly temperature, rainfall and snow views reuse loaded history, preserve missing/partial coverage, and support both themes. Local weather browser checks (12), typecheck and lint passed. Not merged or deployed. See [review evidence](reviews/FMI_LOCAL_PREVIEW.md).

## FMI location and national history — local review (2026-10-15)

Local preview at /en/weather-preview adds opt-in coordinate forecasts and searchable station history for 2025 and 2026 through October 14. Local capture: 270 stations, 164,398 station-day tuples; measured weather-table/index footprint 57.8 MB. Per-field missing days and partial months are visible. No production import, schedule, merge or deployment. [Implementation and limits](FMI_HISTORY_PLAN.md), [future AI catalogue](WEATHER_AI_CATALOGUE.md). Long station-label testing found and fixed an input-scroll event closing searchable selectors; page scrolling still closes them. [Final validation evidence](reviews/FMI_LOCAL_PREVIEW.md): local unit/integration/browser/parser checks and Linux build passed; non-local entrypoint guards verified.

## FMI daily history — feasibility only (2026-10-15)

Prepared [coverage, storage and AI-history plan](FMI_HISTORY_PLAN.md). Bounded public probes verified 2025 daily temperature/rain/snow availability for two stations and temperature-only coverage at the sampled Rovaniemi station. Older sample windows demonstrate station-specific gaps. Storage/compute figures are estimates pending an isolated local import; no production database access, imports or schedules were made. Owner review precedes production work.

## Comparison copy and CSV — production verified (2026-10-15)

PR60 merged into dev; PR61 merged into main as 1a70c2b849ff8747d332e991f8359ade64eb5d5f. Cloudflare build 8d57a3fe-58e4-49dc-a01d-2a13019da36d succeeded; version aa3624e4-b5f7-45d7-9d38-f0fcc13d7a4a serves 100%. Live browser verification covers actual clipboard access, matching CSV data, clipboard denial fallback, applied filters and accessibility on desktop/mobile. One initial network assertion counted unrelated Next link prefetches; trace headers confirmed next-router-prefetch=1. The test now excludes only explicitly marked prefetch traffic, not export or API requests. This verification/test-only follow-up does not change deployed application code.

## Comparison copy and CSV — release validation (2026-10-15)

Owner approved release through dev to main. Final UI has only Copy values and Download CSV icons in the table heading; saved-comparison UI/storage code was removed. Both reuse applied results, preserve dates/status/source, and require no additional API or database reads. Local checks passed: 99 unit tests, 14 desktop/mobile comparison checks including the real clipboard API, typecheck, lint, documentation validation, dependency audit (zero vulnerabilities) and isolated Linux/OpenNext build. The isolated disposable integration suite also passed, including publication integrity, read budgets and cache behavior. Production deployment verification follows after merge. See [export contract](SAVED_COMPARISONS.md). Earlier local-review entries describe superseded UI iterations.

## Saved comparisons and selected CSV — local review (2026-10-15)

Device-only saved selections and browser-generated comparison CSV are implemented, with no additional database reads or dependencies. Housing quarter, flat size and employment measure are included in saved/shareable selections. Missing values, source dates and boundary differences remain explicit. See [scope and validation](SAVED_COMPARISONS.md). All 100 unit tests, disposable local integration checks, 16 desktop/mobile browser tests, lint/typecheck/docs and isolated Linux/OpenNext build passed. Not merged or deployed; owner review required.

## Finnish redirects and header order — production verified (2026-10-15)

PR58 merged to dev and PR59 to main (039eddb0bee3a35a3b2d2e576728dad476de9de0). Cloudflare build a047f10b-cd95-4c1c-a644-9878656c1822 succeeded; version 19c45cf0-9211-41f1-8581-eef925585c53 serves 100%. Live tests verified all six public aliases redirect to Finnish with queries intact and no restrictive robots headers, FI-first header order, public destinations index/follow, sign-in noindex/nofollow and XML sitemap/robots availability. Earlier local-review entries below are historical.

## Finnish public aliases — local review (2026-10-15)

Root and the five known unprefixed public routes now use permanent 308 redirects to Finnish, preserving queries without noindex/nofollow redirect headers. Redirects are deterministic: cookie/browser-language negotiation no longer changes unprefixed destinations; explicit locale URLs and language switching remain. Unknown paths, API/assets and admin protections are unchanged. The sitemap retains 24 localized destination URLs. Local redirect, locale-switch and sitemap regression checks plus lint/typecheck and Linux/OpenNext build passed. Local Next was restarted after a config hot-reload error. Not deployed; Search Console revalidation awaits release. A redirect itself need not be indexed; its destination is the intended indexable URL. This fix is not proof of all reported Search Console causes.

## Service discovery — production verified (2026-10-15)

PR54 merged to dev; PR55 merged to main as f9bfeff6eca2d1d64268af9b6011083da7bfe201 with owner acceptance of the separate preview-deployment limitation. Both approved additive migrations were applied atomically via protected Neon connector with committed SQL checksums in Prisma history. Both indexes are valid (335,872 bytes combined). Cloudflare build 93c36801-db8f-4b8a-b978-ab6c2c3bb294 succeeded for that exact commit; version 0372b3a5-e1ff-4c1a-beb7-8c4a1ccb225e serves 100%. Live desktop/mobile category, municipality, language, paging, connection, no-result, invalid-input, theme and accessibility flows passed. A separate Python HTTP smoke request received 403; browser tests passed, and no firewall policy was weakened. Comparison explanations remain only on the unmerged review branch. Older entries below describe earlier states.

## Comparison explanations — local review (2026-10-15)

Employment and average-rent summaries reuse existing rows, handle partial/missing data and precision ties, and update with the controls. No extra database or AI requests. Unit/static and desktop/mobile checks passed. Unmerged review branch; see [comparison explanations](COMPARISON_EXPLANATIONS.md).

## Service discovery — merged to dev; production pending (2026-10-15)

PR54 merged to dev as b728b4bc39d88453f9c2d06f129010656292fcdd. PR55 prepares the production release. The owner explicitly approved the two production index migrations; both were applied atomically through the protected Neon connector, with committed-file checksums recorded in Prisma migration history. Both indexes are valid (335,872 bytes combined). No service records changed. Production merge is pending explicit acceptance of the failed separate preview-deployment check after automatic approval review held PR55. Cloudflare built the PR successfully; its unconfigured preview deploy failed. Older entries below record historical review states.

## Comparison navigation and independent housing quarter — local review

## Service discovery — ready for local review (2026-10-15)

Help categories and searchable declared service-language filters now complement existing municipality coverage on the services page. Existing PTV payloads are reused; no new ingestion or paid service. Filtered pagination, connections and publication-version cache keys are tested. Local migrations add small expression indexes. Lint, typecheck, 95 unit tests, full local integration suite, desktop/mobile browser checks (both themes and filter accessibility), docs checks and Linux OpenNext Worker build passed. Existing vendor Edge-runtime and middleware-deprecation warnings remain. Not merged or deployed; awaiting owner review. Details and limitations: [Service discovery](SERVICE_DISCOVERY.md).


15 October 2026: Removed the proposed municipality overviews after owner feedback. Comparison pages retain the new section navigation and existing multi-municipality housing charts, flat-size and quarter selectors. Housing defaults to its own latest available quarter (currently 2026Q2), explicitly separate from the population reference year. Historical housing quarters remain selectable. No new data, schedules or paid services. Not merged or deployed. Employment/housing were previously released through PRs #50/#51; older entries below describe their state at the time.

## Employment and housing comparisons ready for local review

15 October 2026: Added separate employment rate/trend, rent-per-square-metre and median/interquartile rent visualizations, with independent dates and honest municipality coverage. Imported 5,960 official observations into the local database only. Three low-frequency refresh jobs are registered disabled pending review. Admin sign-out now uses the existing protected Auth.js flow. 93 unit tests, static checks, disposable database integration, targeted desktop/mobile browser and accessibility checks, and the Linux/OpenNext build passed. The full fixture browser suite is not claimed against live data; see [coverage, verification and rollout gates](EMPLOYMENT_HOUSING.md). Not merged or deployed.

## Automatic refresh live; admin address review in progress

15 October 2026: Production live population refresh succeeded with a correct unchanged-data no-op. Daily bounded history cleanup succeeded (zero eligible rows). Nine weekly live schedules are enabled at overnight Helsinki times; their first complete weekly cycle is still ahead. See [production evidence](PRODUCTION_REFRESH.md). Compact admin address management is implemented on a separate, unmerged review branch; see [scope and safety](ADMIN_ADDRESS_REVIEW.md).

## Hosted refresh verified — production activation pending

15 October 2026: The isolated scheduled rehearsal passed restricted-role checks, scheduled execution, idle skip, the 313,326-row import, repeat no-op and interruption preserving publication. Test cron removed and disabled deployment verified. Production refresh remains disabled. Schedule inventory and local-only history retention passed 87 unit tests, full disposable-database integration, static checks and an isolated Linux/OpenNext build; ready for owner review. Earlier entries describe their status at the time. See [operations](REFRESH_OPERATIONS.md) and [schedule register](SCHEDULE_REGISTRY.md).

## Idle-aware refresh — local validation passed; hosted scheduling blocked

14 October 2026: Bounded KV idle hints prevent unnecessary database connections while preserving active-job continuation and database publication/lease authority. Admin guidance in all four locales discloses the approximately 17-minute idle pickup limit. 74 unit tests, full database integration, local Workers idle/full-size language rehearsals, static checks and an isolated Linux/OpenNext build passed. The restricted-role, single-attempt hosted rehearsal was deployed to a separate test database, but its cron never recorded an execution. Cloudflare reports an active Cron Trigger Activation Issues incident. The test trigger has been disabled; hosted verification and production activation remain pending. No new paid subscription or production deployment. See [operations and cost model](REFRESH_OPERATIONS.md#idle-aware-scheduling--implementation-14-october-2026).

## Automatic refresh readiness — local checks passed, hosted activation pending

13 October 2026: The owner approved starting the next reliability priority without an additional paid monitoring subscription. Both the default scheduled-Worker rehearsal and the 313,326-row language-import rehearsal passed in disposable local databases. Cloudflare inventory confirms that only the website Worker is deployed. A permanent two-minute idle database poll could prevent Neon from suspending, so production activation remains gated on idle-aware scheduling, hosted permissions/runtime rehearsal and incremental cost evidence. Existing Enginemailer alerts require no separate Cloudflare email subscription. See [readiness and cost gates](REFRESH_OPERATIONS.md#refresh-readiness-and-cost-gate--13-october-2026).

## Related-service and statistics caching — local review

14 October 2026: Added bounded 24-hour versioned public-data caching and an update notice that reuses existing data responses, with no background requests. Local database, runtime and desktop/mobile checks passed. Awaiting owner review; not merged or deployed. See [cache behavior and validation](PUBLIC_DIRECTORY_CACHE.md). PR33 remains separately blocked by the Cloudflare scheduling incident.

## Public directory measurements — local review

14 October 2026: Initial production baseline collected using existing analytics. Added privacy-safe sampled cache outcomes for review; no new service or cache-policy expansion. See [measurement limits and validation](CACHE_MEASUREMENT_BASELINE.md). Not deployed; PR33 remains separate.

## Public directory efficiency — local review

14 October 2026: PR34 storage audit merged into dev. The next change adds bounded public directory JSON caching, cleaner pagination URLs and training-crawler directives, preserving search access and fresh publication pointers. Not deployed. See [behavior and evidence](PUBLIC_DIRECTORY_CACHE.md). PR33 hosted scheduling verification remains independent.

## Snapshot storage audit — local review

14 October 2026: Independent read-only local storage/snapshot audit implemented while PR33 waits for hosted scheduling recovery. Reports measured relation sizes and protects current publications, rollback history and incomplete/recoverable captures. No deletion or production access. See [policy and validation](SNAPSHOT_STORAGE_AUDIT.md).
## Municipality comparison and precision — deployed

13 October 2026: PR #29 merged to dev and PR #30 to main. Cloudflare build succeeded for commit 639aa330b8b0784f71f9fbae4a2607c7a780d89b. Production comparison routes in all four locales, applied language filters, statistics, services and the XML sitemap were verified. The precision migration was rehearsed in an isolated Neon branch, then applied to production while preserving 1,403,916 observations and their exact sum. See [implementation and validation](reviews/MUNICIPALITY_COMPARISON.md).

Older entries below describe their status at the time; they are not current release instructions.

## Refresh reliability and complete language maps — approved release

12 October 2026: A separate disabled-by-default scheduled Worker, shared runner lease, heartbeat/admin failure reporting, deduplicated Enginemailer alerts and one-year-at-a-time language imports are implemented. All published languages are selectable on the map through bounded on-demand reads. See [operations and activation gates](REFRESH_OPERATIONS.md). Owner approved release through dev and main on 12 October 2026. Application deployment verification is pending; production automatic refresh remains disabled pending its hosted rehearsal.

## Complete language rankings — release validation

All 164 published named languages are imported for 309 areas and 2020–2025. All 1,854 rankings match independent SQL checks. Top 10/top 15 use actual shares; history remains searchable across all languages. Local browser and database tests passed; production deployment and full language publication were verified on 12 October 2026. See [review and rollback procedure](reviews/COMPLETE_LANGUAGE_RANKINGS.md).

## Statistics interaction improvements — local review

Shareable municipality/year/measure filters, reduced selector render/scroll work, reused statistics lookup/formatting data and a tiny-municipality locator are implemented for owner review. See [validation and caching decision](reviews/STATISTICS_INTERACTIONS.md). Production caching is unchanged; this patch is not deployed.

## Production runtime verified — 11 October 2026

Workers Paid was enabled by the owner. Requests still reported exceededCpu immediately afterward; setting an explicit 5,000 ms per-request CPU limit resolved the observed failures. The precise provider-side propagation/default cause is not confirmed. All 24 HTTP route/security checks and 24 additional bounded concurrent requests passed, with no errors in the latter run (three simultaneous requests, maximum 3.28 seconds). This is a smoke check, not a capacity guarantee. Real data is published in Neon; scheduled source refresh remains a follow-up. Production deploys only from main after Cloudflare build checks; GitHub Actions remains billing-blocked.

## Production release in verification — 11 October 2026

Production data is verified in the dedicated Neon database. The restricted Hyperdrive connection and runtime secrets are configured; the Worker is deployed. `dev` exists on GitHub; Cloudflare Builds watches only main and runs checks before production deployment. Compact copyright/attribution footer and hosted indexing-header correction are in this release. Domain cutover and automatic-deployment evidence are pending final verification. No automatic source-refresh runner is deployed.

# Production data transfer verified

The owner completed the production bootstrap on 11 October at 21:58 Helsinki. Six table checksums matched before commit; independent Neon counts and PTV relationship checks passed. Production contains 23 datasets, 1,090,590 observations and 281,665 PTV records, approximately 1.28 GB. Accounts/sessions/captured mail/jobs were not copied. Restricted web-role grants are applied; credential entry and Hyperdrive creation require the owner's direct input. The website is not deployed yet. See [current next steps](PRODUCTION_SETUP.md). Earlier status below is historical.

# Production release preparation

Owner approved localization merge, security review against Barakah Stories and deployment. Security hardening and the explicit AI-disabled production configuration are implemented. A dedicated empty Neon production project is created; deployment and data transfer remain pending a credential-sensitive owner action. See [exact setup steps](PRODUCTION_SETUP.md) and [security review](reviews/PRODUCTION_SECURITY.md). No production site is live yet. Final checks: 51 unit tests, lint/typecheck, disposable-database integration suite, both dependency audits, 18 desktop/mobile localization/security checks, and final footer review across 16 language/theme/viewport combinations passed. Two captured-mail tests were intentionally skipped in live-mail mode. GitHub Actions run 38165165169 never started because of account billing/spending limits; owner previously authorized local verification in this situation. PR #14 contains the reviewed release. Earlier status sections below are historical.

# Latest interface localization

English, Finnish, Swedish and Russian interfaces are implemented for local owner review, including saved language choice, translated charts/controls, account/admin pages and public metadata. Imported source data is unchanged. All 48 unit tests, static checks and 16 desktop/mobile locale tests passed; the same 16 browser tests also passed in the final Linux-built local Cloudflare Worker. Captured-mail fi/sv/ru admin sign-in passed separately. See the [localization review](reviews/LOCALIZATION.md). No production deployment has occurred. See [localization maintenance](LOCALIZATION.md).

# Latest hosted rehearsal

The isolated Neon real-data transfer, national integrity/read-budget audit, bounded reader benchmark and full-checksum snapshot restore passed on 11 October 2026. A source idle-timeout issue was fixed after a safe rollback. Production is unchanged. Provider billing counters have not yet settled; costs remain estimates. See [hosted evidence](NEON_REHEARSAL.md). Earlier infrastructure/plan statements below are historical.

# Latest local data-transfer rehearsal

The published-data bootstrap has been implemented and rehearsed in an isolated local database: 1.30 GB including indexes, complete row checksums and successful national PTV integrity/read-budget audit. See [transfer evidence and Appwrite/Neon cost comparison](DATA_TRANSFER_REHEARSAL.md). Production is unchanged; cloud transfer is deliberately disabled pending hosted compatibility and budget review. Earlier milestone notes below are historical.

# Current status

Updated 11 October 2026.

## Current verification state
Latest evidence (11 October, 13:13 UTC): PR #8 and PR #9 are merged after successful exact-head CI. The preserved national PTV capture published with all 175,961 connections and passed the full live integrity/read-budget audit. PR #10 is updated on these prerequisites and awaits fresh CI before its authorized merge. Earlier pending and staging statements below are historical. No production deployment or data transfer has occurred.

PRs #6 and #7 are merged. PR #8 includes origin dashboards and the national PTV importer; the owner has authorized its merge only after full national verification and CI pass. The current capture is still private staging. Read-budget safeguards now enforce SQL limits and per-service channel expansion; see [large-data safeguards](LARGE_DATA_READS.md). Earlier review/approval statements below are historical.

PR #9 adds the owner-requested Obsidian-style [Connected Finland network](CONNECTED_FINLAND.md), with actual municipality/region/source relationships and selected-area charts/service details. The owner approved its merge on 11 October 2026, subject to the slower zoom adjustment, exact-head CI and the prerequisite PR #8 verification/merge. It remains unmerged until those gates pass. Its [review report](reviews/CONNECTED_FINLAND.md) distinguishes superseded tree checks from the new renderer. No production deployment or hosted capacity claim is made.

## Light MVP review
The separate `codex/light-mvp-access` branch hides business navigation/routes, restricts sign-in to the configured admin allowlist, disables FI/SV with accessible availability hints, fixes stacked statistics spacing and adds an S/lens logo. See [launch scope and data-bootstrap plan](LIGHT_MVP_LAUNCH.md), [logo legal-risk review](LOGO_REVIEW.md), and [validation](reviews/LIGHT_MVP.md). These changes need owner review; no production transfer or deployment has occurred.

## Merged foundations
PRs #1, #2, #3, #4 and #5 are merged (the stacked identity/importer changes reached main through PR #2). The app has the website shell, light/dark themes, business magic-link sign-in, verified admin access, durable local job controls, the national StatFin importer and branded Enginemailer templates. The owner confirmed one authorized test email arrived and sign-in worked. Local email still defaults to capture mode.

See [local startup](LOCAL_DEVELOPMENT.md), [identity review](reviews/IDENTITY_ADMIN.md), [importer/email review](reviews/STATFIN_EMAIL.md) and [theme review](reviews/THEMES.md). Historical review reports describe the state when each increment was prepared.

## Current review increment
The population municipality explorer (PR #5) is merged. The next increment adds age groups and registered mother-tongue demographics for all 308 municipalities: seven map layers, profiles/trends, exact tables, and two admin-controlled imports. See [source contract and runbook](DEMOGRAPHICS.md) and [review evidence](reviews/DEMOGRAPHICS.md). This new increment requires owner review before merge.

## Infrastructure
- Private repository: https://github.com/AliTahir-101/suomihaku-app
- Primary target: Cloudflare Workers + Next.js/OpenNext + Neon; Linux/Docker builds.
- Local Docker Postgres/pgvector and Worker preview.
- Existing Neon development resources and Vercel fallback retained.
- No product production deployment, cloud scheduler, paid upgrade, real payment or AI call.
- Compatibility experiment remains distinct from product launch verification; see [compatibility](CLOUDFLARE_COMPATIBILITY.md).

## Next gates
Complete owner review of the age/language increment. Add future indicators incrementally; do not ingest every discovered table automatically. Shared edge read caching, hosted execution, isolated cloud verification, load testing, monitoring and recovery remain outstanding. Search, business listings and billing are still later milestones.

Use [release discipline](RELEASE_FOUNDATION.md) and separate production resources. Do not rerun the historical Composer scaffolding prompt against this implemented application.

## Named languages and PTV review increment
Branch codex/statistics-discovery-ptv builds on unmerged PR #6. It adds fifteen named mother tongues, interactive composition charts, immediate map tooltips, and the bounded Helsinki PTV service importer with protected admin jobs and a public sample preview. See [language contract](NAMED_LANGUAGES.md), [PTV runbook](PTV_INTEGRATION.md), [audience use cases and future AI design](PTV_USE_CASES.md), and [API lifecycle audit](API_LIFECYCLE.md).
Live imports to local Postgres succeeded (31,518 language observations and 751 pilot services). Fixture/live storage remains separate. No national PTV mirror, hosted runner, production release or AI retrieval is implemented by this increment. Owner review is required before either PR is merged.

## National directory increment after approved merges
PRs #6 and #7 merged on 10 October 2026, main aa50af32ac0927bfe6aa71279cae104d183e38e7. Earlier review-gate statements above are historical.
Branch codex/finland-services-migration adds resumable all-Finland PTV resource imports, linked organisation/channel cards and admin progress. See [national contract](PTV_NATIONAL.md). It is not yet owner-approved or deployed. The complete live capture was attempted and rejected at the last channel page because source pagination returned previously captured IDs. No national live snapshot was published; the local default preview remains a linked sample. See [failure evidence](reviews/NATIONAL_PTV.md).
The owner requested both recent-arrival origins and residents' countries of birth. Exact source dimensions and a top-ten/age dashboard contract are documented in [migration discovery](MIGRATION_ORIGINS.md); those charts are not yet implemented.

## Relocation dashboard discovery
Community, climate, nature, events and safety sources are assessed in [living in Finland data](LIVING_IN_FINLAND_DATA.md). These are planned adapters, not implemented features; the build order preserves the national PTV and origin work first.

## Origin views implementation
Both origin views and annual admin imports are implemented and locally exercised. See [origin contract](MIGRATION_ORIGINS.md) and [review evidence](reviews/ORIGINS.md). All 34 local Cloudflare browser tests passed and CI d33a7b3 passed. Follow-up PTV comparison fixes and scope-specific migration units have regression coverage; consult the [current PR checks](https://github.com/AliTahir-101/suomihaku-app/pull/8/checks) for the latest head result. Owner review and the national pagination blocker remain; nothing has been merged or deployed by this increment.

## Local service experience consolidation — 11 October 2026
Find services now contains the optional service connections graph; the old explorer route redirects and is absent from navigation and sitemap. Shared searchable selectors replace all dropdown call sites. Twenty focused desktop/mobile checks and the national live integrity/read-budget audit passed locally. Awaiting owner review; not merged or deployed. See reviews/SEARCHABLE_SERVICES.md.
