## Brain specialist audit validation — 19 October 2026

Research and checkpoint only; not a release. Compared the current working tree with the specialist report and primary sources. Confirmed orchestration fragmentation and shallow service matching, but corrected claims that SQL/web evidence can never combine or that vector storage is absent. Current catalogue has 28 tables / 226 fields. Recorded conflicts between the Notion report and owner-approved source/provider choices; no policy or model change applied. See [audit validation](reviews/BRAIN_AUDIT_VALIDATION.md).

TypeScript, documentation checks and 356 offline unit tests pass. Existing actual-answer failures remain open; no production-readiness claim, merge, deployment or paid-model call. The branch checkpoint is for backup and review.
## Search retrieval deadline — local correction, 18 October 2026

Reproduced the public-healthcare question timing out at 25.3 seconds: two Cloudflare Browser Rendering 422 responses consumed most of the request, and model work resumed at 24.3 seconds. Added a separate maximum 10-second web retrieval deadline inside the unchanged request limit; completed evidence survives that deadline, while parent cancellation still propagates. Interrupted official page links remain available when only secondary evidence was read. No longer force service-access guidance through an unrelated directory lookup merely because it mentions a facility.

Exact-question replay after the timing/routing change completed in 14.4 seconds, but returned insufficient sourced guidance: this is a timeout improvement, NOT an answer-quality acceptance. Four-language local routing now chooses web guidance and retains Jyväskylä; Finnish translation quality still varies (one Swedish query was not translated). 355 unit tests, TypeScript and targeted lint pass. No paid AI, production changes or Overpass enablement. Evidence: artifacts/brain-healthcare-timeout-review.json, artifacts/brain-healthcare-routing-review.json.

## Facility discovery versus counts — local correction, 18 October 2026

Separated model-planned facility discovery from exhaustive counts so existence/list requests no longer take the inventory-gap early exit. Directory-only evidence can now use the grounded writer; canonical municipality context is supplied to the planner. Finnish query fallback and candidate matching cover Finnish provider titles. Added verified hyvaks.fi provider identity in quote/link mode, without granting adaptation rights.

Local four-language intent tests distinguish discover -> count -> discover (12 decisions), but this is NOT a complete-answer pass: manual review found mistranslated locality/category follow-ups. The exact hospital existence request no longer returns the census warning, but still fails to produce a satisfactory grounded answer; the small model selected unrelated home care, and the larger model used an outdated secondary list. Neither is accepted as resolved. Overpass remains disabled and production unchanged. Evidence: artifacts/brain-facility-intent-review.json and artifacts/brain-facility-existence-*.log.

## Local Overpass map and narration review — 18 October 2026

Validated map coordinates, lazy map, place cards, outbound Google Maps links and four-language labels are implemented. Local admin-only saved-result preview: `/en/admin/brain/places` (also fi/sv/ru). 349 unit tests and TypeScript pass. Actual local-model Finnish narration still fails manual quality review; Swedish has a validation fallback. Overpass chat enablement is therefore held, not reported as passed. See [map review](reviews/BRAIN_PLACE_MAPS.md). No paid AI, cloud hosting, merge or production change.

## Brain broader service and conversation review — local Draft, 17 October 2026

General public-service discovery, four-language follow-ups, explicit city changes, bounded intent planning, runtime-date context and publication-consistent contacts are implemented locally. 234 unit tests, integration, lint/typecheck, 60 mixed-topic turns and the final 48-turn population/weather rerun passed. Eight real local API requests passed. Additional varied/service/boundary/adversarial suites passed before the final narrowly scoped date/comparison correction; see [exact evidence and limitations](reviews/BRAIN_PUBLIC_CHAT.md#expanded-release-review).

Not production-ready yet: separate restricted hosted Brain access, edge admission controls, actual live-model/hosted verification and owner review are still required. Draft/local-only protection remains in place; no merge, deployment or paid model calls. Linux/Cloudflare release build passed; this verifies packaging, not hosted Brain access.

## Conversational search — local Draft review, 16 October 2026

Homepage chat, admin Draft/Live, configurable shared request allowances and Helsinki-calendar coffee-break messages implemented locally. Controlled population/weather tools remain underneath; no RAG or free-form SQL. Real Cloudflare Gemma routing checked in four languages; draft public denial and limits verified. See [review and limitations](reviews/BRAIN_SEARCH.md). No merge or production activation.

## Brain guided admin preview — local only, 16 October 2026

Compact opt-in admin screen for population/weather questions in fi/sv/en/ru, backed by a dedicated local read-only login. No model calls or production changes. See [review evidence](reviews/BRAIN_ADMIN.md) and [setup](BRAIN_FOUNDATION.md#compact-local-admin-screen). Awaiting owner review; do not merge.

## Brain guided answers — local review, 16 October 2026

Population/weather answer cards now support fi/sv/en/ru with deterministic calculations, explicit guided inputs and source/version/coverage details. Eight real local runs passed; 132 unit tests passed. No free-text AI routing, website endpoint, paid calls, merge or production change. [Review](reviews/BRAIN_GUIDED_ANSWERS.md).

## Brain foundation — local implementation, 16 October 2026

Two controlled tools for population and station weather comparisons, versioned context, local restricted-role rehearsal and 52 multilingual question specifications. No model calls, public endpoint, merge or production changes. [Scope and review](BRAIN_FOUNDATION.md).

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

## 16 October 2026 — local Brain retrieval foundation

Owner requested data descriptions, bounded context/SQL orchestration and later admin document sources. Implemented schema descriptions for all 26 models/210 fields with build/typecheck drift validation; explicit public tool-context allowlists; four-language reviewed population/weather definitions; maximum one router, one SQL read and one context retrieval with citation checks. Homepage attribution and visible AI accuracy notice updated in all languages. No document upload UI, semantic vector index or paid embeddings yet; see [scope and next stage](BRAIN_RETRIEVAL_FOUNDATION.md). Remains local Draft, unmerged.

## 16 October 2026 — local model providers

Ollama Qwen 3.5 4B and CPU EmbeddingGemma installed in ignored artifacts; local preview switched to Ollama. Cloudflare and opt-in OpenAI adapters preserve controlled tools and cloud call limits, with no automatic paid fallback. Native-language retrieval passed four smoke cases; Swedish-to-English retrieval failed and remains an explicit quality gate. See [setup and evidence](LOCAL_AI_MODELS.md). No merge or production changes.


## 16 October 2026 — generic local agent and security hardening

Local search now uses bounded planning, controlled tool execution and evidence review, including two-topic questions and explicit missing-data responses. Maximum three model decisions/four unique tools; each cloud call would require its existing shared reservation. Local Ollama evaluations passed 48 conversation turns and 16 capability checks across en/fi/sv/ru. The running API returned the correct Jyväskylä 2025 population for the reported question and follow-up.

Added validated history metadata, local request load shedding, slow-body cancellation and stricter source URLs. 190 unit tests and 12 multilingual local-model attack cases passed; restricted-role database denial/timeout rehearsal passed. See [security review and remaining public-launch gates](reviews/BRAIN_SECURITY.md). No merge, paid calls or production changes. Existing cross-language embedding retrieval gap remains separate and unresolved.


## 16 October 2026 — Jeffy local feasibility

Installed an isolated CPU-only Jeffy experiment with four multilingual MASSIVE heads. Twenty examples ran at 19.04 ms median warm inference, but pretrained labels do not match Brain topics or follow-up semantics. Kept outside answer routing; no public listener, paid calls or production changes. See [classifier evidence and safe loading](reviews/BRAIN_CLASSIFIER.md). A reviewed custom training corpus and held-out evaluation are needed before any routing shortcut.


## 16 October 2026 — local database catalogue admin controls

Local-only authenticated refresh/rebuild now inventories 26 models and 210 fields without duplicate entries. Reviewed public tool mappings remain separate from private/admin metadata. Unit, type and local HTTP checks pass, including four-language page rendering. Vector publication and general SQL-plan compilation remain outstanding; see [review and limits](reviews/BRAIN_DATABASE_CATALOGUE.md). Jeffy is dropped per owner clarification; existing provider adapters remain. No paid calls, merge or production changes.


## 16 October 2026 — local vector retrieval and validated population plans

Local CPU vector index now contains 8 reviewed multilingual population/weather documents and 25 chunks. Hybrid retrieval informs evidence review without overriding user intent. Population tools compile allowlisted plans into bounded parameterized SQL; weather retains its controlled aggregation. Tests: 197 unit, 16 retrieval + 16 held-out retrieval, 48 conversation turns, local HTTP recovery/auth boundaries, and restricted PostgreSQL EXPLAIN/execution pass. Typecheck/lint pass. No paid calls or merge. General SQL joins, admin vector-job controls and deployed indexing remain unimplemented; see [review](reviews/BRAIN_VECTOR_QUERY.md).


## 16 October 2026 — generic municipality overview fix

Added an explicit overview intent normalized to the validated population contract. Fresh broad municipality questions receive dated latest population facts instead of unnecessary topic/year clarification; explicit topics and follow-up selections retain precedence. Final checks: 198 unit tests, 32 overview cases, 48 long-conversation turns across all four languages, and actual local HTTP original/recovery requests pass. Typecheck/lint pass. Local review only; see [evidence](reviews/BRAIN_MUNICIPALITY_OVERVIEW.md).

## Local Brain answer formatting — 2026-10-16

- Deterministic Markdown highlights formatter-supplied figures and years, shows localized source data dates, leads with answers and retains explanatory notes afterwards. Weather metrics use a compact list; population remains narrated prose.
- Existing safe citation renderer and source details are reused. Raw source markup remains escaped. Heading contracts used by follow-up selection are unchanged.
- Validation: 200 unit tests passed, including four-language Markdown rendering, data dates, citation references, missing/zero/negative values, unsafe markup and conversation context. Typecheck and scoped ESLint passed. Local /en returned HTTP 200.
- No extra AI calls, paid services, merge or production deployment. Browser visual review remains with the owner. Previously saved answers retain their original formatting; ask a new question to review.

## 16 October 2026 — local public-data audit and access batches

Audited 26 models/210 fields and documented 28 published statistical datasets. Added restricted published statistics and PTV service/contact views, including owner-authorized public contact details. Bounded parameterized readers retain missingness, publication dates, language fallback and overflow. Local database verification matched all 28 dataset samples; 27 base tables denied and six views read-only. 204 unit tests, typecheck and scoped lint passed. No paid calls, merge or production changes. New chat routing/vector publication remains a separate next batch, not yet enabled: see [review evidence and remaining work](reviews/BRAIN_PUBLIC_DATA_ACCESS.md).

## 16 October 2026 — local unsupported-topic/error clarification

Owner's question was "how many people speak urdu in jyvaskyla". Local configuration is Ollama; current chat tool routing still supports population/weather only, so the unsupported response is expected until the new readers are wired. Direct restricted local language read verified 239 registered Urdu mother-tongue residents in Jyväskylä for 2025 (observed); this is not all Urdu speakers.

Fixed a client failure mode where an error during stream cleanup or a late event could append a generic failure beneath an already accepted answer. Terminal events now complete consumption once, cancellation failure does not overwrite success, incomplete/oversized streams still fail. Removed speculative quota/provider explanation from generic errors in en/fi/sv/ru; explicit limit handling remains. Three regression tests, typecheck and scoped lint passed. Exact cause of the owner's transport error is unconfirmed; no provider failure or quota exhaustion inferred. No AI calls, merges or deployment.


## Local public-data chat and compact context — owner review

Connected the municipality public-data readers and published PTV contacts to the local chat. Added bounded, local-model conversation summaries plus validated topic/place/year/detail selections, one evolving record per thread, and opt-in device persistence. Exact years, additive comparisons and explicit relative-place references are constrained; reviewed measure definitions avoid unnecessary clarification. Source timestamps, missingness and four-language wording remain explicit.

Validation: 218 unit tests, typecheck, full lint and documentation checks pass; 28 dataset/permission checks pass. Four-language public and population/weather conversation regressions had failures that were fixed and retested as recorded in [the local review report](reviews/BRAIN_PUBLIC_CHAT.md). Eight actual authenticated API turns and four localized page responses passed using local Ollama. No paid calls, merge or production changes. National/regional-only conversational routes, browser interaction review and release build remain separate from this local batch.

## Local Vero pilot — 17 October 2026

Admin-only local Vero source search added on the Brain branch. Original short quotations, explicit dates and four-language framing; Russian cites English originals. No persistent indexing, paid model calls or production changes. See [pilot review](reviews/BRAIN_VERO_PILOT.md) for scope and validation. Owner review required before merge.

Local Vero follow-up correction: owner-reported tax-card action and Kela topic-switch failures reproduced and corrected. Four-language HTTP regression now checks relevance and honest Kela coverage limits, not only the presence of citations. See the Vero pilot review.


## 17 October 2026 — local official web pilot

Connected owner-supplied Brave Search and Cloudflare Browser Rendering REST credentials, server-side only. Admin/local gates, approved official hosts, bounded request budgets and original sourced quotations. Four-language live tax-to-Kela topic-switch checks passed after correcting Swedish FPA-to-Kela retrieval. Authenticated local API and non-admin denial passed; 257 unit tests and TypeScript passed. No merge or deployment. See [pilot scope, limitations and evidence](reviews/BRAIN_OFFICIAL_WEB.md).


## 17 October 2026 - local Serper-first search

Serper replaces the unfinished Firecrawl adapter as primary search; Brave is one transient-failure fallback. Both share existing durable request limits. Local admin-only gate unchanged. Four-language fixture checks passed; real Serper verification awaits its key. No merge/deployment or budget increase. See docs/reviews/BRAIN_OFFICIAL_WEB.md.


## 17 October 2026 — service identity and attributed narration, local review

Shared multilingual service identity and follow-up handling now preserve eight reviewed service types across search and source selection. Narration uses supporting passages, paragraph citations, runtime checks and a bounded local-model verification/repair. Owner approved Kela/Suomi.fi attributed adaptation; local narration enabled, unreviewed sources remain quote-only. Dates stay in source details.

276 unit tests, TypeScript, scoped lint, 20 adversarial contract cases, 12 four-language follow-up cases and eight captured-real-page narration cases passed. Two final real provider questions returned relevant partial Kela/tax guidance. No paid AI, merge or production changes. Wider service coverage, multilingual phrasing and browser/release review remain open; see reviews/BRAIN_OFFICIAL_WEB.md for evidence and limits.


## 17 October 2026 — default-off research loop; reviewed journeys next

Bounded research loop implemented behind BRAIN_LOOP_ENABLED=false, not enabled or merged. 281 unit tests passed; local four-language routing/refinement evaluation passed 25/28 assertions with three remaining failures, not answer-accuracy certification. No paid model calls. Owner's journey-first proposal supersedes making the open loop the default: begin with a small licensed InfoFinland corpus and reviewed moving-to-Finland journey, preserve controlled database tools and bounded fallback. See BRAIN_OFFICIAL_WEB review for limits, evidence and verified source terms.


## 17 October 2026 — moving-to-Finland local journey

InfoFinland-attributed, four-language reviewed checklist added before AI routing for local admins only. Nordic, EU, other and unsure branches; online/documents follow-ups; source-review expiry. No AI calls for this journey. 287 unit tests, scoped lint and typecheck passed; all 16 source links reachable. Local HTTP 200; interactive browser review blocked by internal error-tab URL policy and remains pending. Not merged/deployed. See reviews/BRAIN_MOVING_JOURNEY.md.


## 17 October 2026 — general guidance routing, local review

Removed blanket personal-eligibility refusal; introduced grounded follow-up questions, multilingual language checks, mixed-source narration and evidence-preserving fallback. 290 unit tests, typecheck and scoped lint passed; final local routing 20/20. Narration fixtures tested in all four languages. Real YEL search reaches ETK but returns introductory quotation rather than a complete answer: retrieval remains incomplete. No merge, deployment or hosted-model spending. See reviews/BRAIN_GUIDANCE_ROUTING.md.

## 17 October 2026 — evidence-to-answer correction, local review

Official accordion/section extraction, fixed passage references, bounded narrated-answer correction, locale-aware numeric checks and explicit verification failure replace the misleading introductory-quote fallback. 294 unit tests and 20 adversarial checks pass. Real local-model multilingual quality does not: English/Finnish follow-ups and complex YEL answers remain blocked by incomplete generation and faulty model verification. No merge, deployment or hosted-model spending. See reviews/BRAIN_EVIDENCE_ANSWERS.md for honest evidence and remaining release gates.

## 17 October 2026 — source policy and failure messages

Quote-only sources now retain original excerpts and attribution without entering generation; mixed-source citations stay aligned. Missing evidence, passage extraction, policy, generation and validation outcomes have separate four-language messaging. 296 unit tests, 40 source-policy contract checks and 20 adversarial checks passed. Real local-model follow-ups: Swedish/Russian narrated; English/Finnish correctly show validation failure with sources, not a false no-source message. No merge/deploy or paid AI calls. See reviews/BRAIN_SOURCE_POLICY.md; broader model reliability remains unresolved.

## 17 October 2026 — secondary-source local pilot and follow-up checks

Added separately labelled secondary-source policy: Wikipedia background adaptation with CC BY-SA attribution; Yle/Red Cross link-only. Official requirements still use official evidence; existing bounded search/read budget remains. 298 unit tests and 76 contract/adversarial checks passed. Shorter model prompts improve the original four-language follow-up, but a varied Finnish paraphrase still fails validation and remains a release blocker. Not merged/deployed. See reviews/BRAIN_SECONDARY_SOURCES.md for exact limitations and source terms.


### ID-card retrieval diagnosis — 2026-10-17 (local only)
Exact question reproduced against local Ollama, Serper and Cloudflare. Police page reads fail WEB_ROBOTS; this does not establish whether robots explicitly disallows or its retrieval fails. Prior authority filter discarded Suomi.fi. Retrieval now allows that approved alternative on its second attempt, preserves one of three total reads for it, and keeps failed-page links with accurate localized access/passage messages. Real Suomi.fi page was fetched, but exposed shortened content and no qualifying application passage. A complete narrated ID-card checklist is therefore NOT verified/fixed yet. No bypass of access rules; no production change. All 300 unit tests pass; typecheck and scoped lint passed. Four-language fallback assertions cover access failures. Captured local trace: artifacts/brain-id-after.log. Further work: obtain complete permitted guidance and validate final answer, rather than turn incomplete evidence into instructions.


### Cloud crawl-delay/rendering — 2026-10-18
Implemented locally with shared request reservations and bounded same-origin script rendering. Hosted tests reach Police but receive a source 403 challenge; Kela and Suomi.fi load, latter still shortened. Eight real local-model turns in four languages produced two narrated responses and six validation fallbacks; not production ready. See [review](reviews/BRAIN_CLOUD_RENDERING.md). No merge or production changes.


### Saved public-source RAG — 2026-10-18
Local pgvector storage now holds extracted source text and embeddings, with one current copy per URL, on-demand refresh and last-good-copy preservation. Actual four-language planned queries retrieved the captured Kela page; direct Swedish alias remains a recall limitation. Local storage/failure checks and 306 unit tests passed. Existing narration and cloud-source access issues remain separate. See [review](reviews/BRAIN_SAVED_SOURCES.md). No merge or production changes.


### Dual-query saved-source retrieval — 2026-10-18
Original plus Finnish queries now retrieve and deduplicate actual vector-indexed passages, preserving source-version checks and bounded reads. Local checks: 312 unit tests, TypeScript, scoped lint, HTTP 200. Twelve local-model turns all retrieved saved evidence; nine narrated and three failed validation. Manual translation/meaning issues remain, so this is not merge-ready and not a factual-accuracy pass. No paid calls or merge. See [review](reviews/BRAIN_DUAL_QUERY_RETRIEVAL.md).


### Larger local model comparison — 2026-10-18
User-approved Qwen 9B Q4 download/test completed locally, without paid AI calls. Same saved-source set: 10/12 narrated versus latest 4B 11/12; manual translation errors still accepted by model validator. Keep 4B default, admin-only draft and unmerged. 317 units, types, scoped lint and safety contracts pass; answer-quality gate remains failed. See [comparison](reviews/BRAIN_LARGER_LOCAL_MODEL.md).


### Pipeline guards and follow-ups — 2026-10-18
Local-only improvements preserve recognized translation identifiers, prevent stale agency filters on topic changes and reject conflicting translated service queries. 323 unit tests; types/lint pass. Actual local-model routing/retrieval: 12/12 varied turns across four languages. Separate narration: 9/12 rendered, with three validation fallbacks and remaining wording/meaning limitations. Local review available; no merge or paid-model calls. See [review](reviews/BRAIN_PIPELINE_GUARDS.md).


### Generic narration repair — 2026-10-18
Language-neutral bounded draft repair and isolated translation recovery added without weakening source checks. Original failed scenarios have successful reruns; final alternate-wording set narrates 11/12, with one Swedish safe fallback. 323 unit tests, typecheck, lint and adversarial repair contracts pass. No paid calls or merge. Selected reply language remains separate from Finnish retrieval; automatic question-language switching is outstanding. See [review](reviews/BRAIN_NARRATION_REPAIR.md).


### Intent routing correction — 2026-10-18
Shared intent-based tool descriptions distinguish guidance/access to help from diagnosis and statistics. Unsupported web requests no longer fall through to the statistics agent. Eight urgent-care first-tool decisions and 24 varied multilingual routing checks passed locally; 323 unit tests, types and lint pass. No hardcoded answers, paid calls, merge or production change. Final answer accuracy remains separate. See [review](reviews/BRAIN_INTENT_ROUTING.md).


### Mixed-source narration — 18 October 2026
Local narrator now combines permitted official and non-official context with explicit labels, source-purpose checks and cited-only source counts. 327 units, types, scoped lint and adversarial contracts pass. Twelve local-model fixture turns expose remaining Finnish/Swedish wording and follow-up relevance issues; not a full accuracy pass or production-ready. No paid calls or merge. Database-plus-web single-answer synthesis remains outstanding. See [review](reviews/BRAIN_MIXED_SOURCES.md).


### Unified evidence answers and natural presentation — 18 October 2026
Shared database/web writer and structured prose/steps/tables implemented locally. Ordinary multilingual questions now exercise model-selected presentation without format hints. 331 units, TypeScript, scoped lint and source/budget contracts pass. Actual local-model review still exposes irrelevant follow-up content, literal wording and incorrect partial/fallback decisions; not merge-ready. See [review](reviews/BRAIN_UNIFIED_ANSWERS.md). No paid calls or production changes.

### Unified answer repair review — 18 October 2026
Candidate-only validation now checks support, relevance, wording and coverage separately. Twelve local 4B turns produced nine answers and three fallbacks; manual review still found unsupported availability claims and a Russian meaning reversal accepted by the model checker. Quality gate remains failed. Reasoning experiments exhausted bounded output and were removed; app/hosted models unchanged. No paid calls or merge. See [review](reviews/BRAIN_UNIFIED_ANSWERS.md).

### Main navigation — 18 October 2026
Local header now exposes Search, Find services and Statistics in that order, using existing translations in all four languages. Services removed from Explore Finland; statistics subpages retain the active Statistics tab. Mobile navigation can wrap with responsive gaps. 331 unit tests, TypeScript and scoped lint pass. Browser visual verification remains outstanding due to the previously reported local-URL tool restriction. No merge or deployment.


### Standalone services layout — 18 October 2026
National service filters now fill the shared content width with labelled field groups, three/two/one responsive columns and existing theme colours. Results retain bounded pagination and a responsive card grid. TypeScript and scoped lint pass; browser visual review remains outstanding. Local only; no merge.


### Remove free-text journey interception — 18 October 2026
Removed the keyword-triggered moving checklist from the search API before model routing. It incorrectly matched requests for migration rankings. Reviewed journey content remains in the repository but is not an automatic response to chat text. A regression guards the route against reintroducing this bypass. Nationwide top-country migration ranking is not yet supported by the current municipality/country read contract; this change does not claim that capability. Local only.



### 2026-10-18 — Local migration rankings and SQL examples
Nationwide rankings and four executable aliased query examples added for review. 334 unit tests, local SQL execution, and twelve four-language model turns passed. See docs/reviews/BRAIN_MIGRATION_SQL_EXAMPLES.md for scope and remaining limitations. Not merged/deployed; existing vector index refresh outstanding.


### 2026-10-18 — Vector refresh and context-use verification
Local catalogue index refreshed (12 documents / 45 unique chunks), admin metadata refreshed, context delivery and duplicate chunk issues fixed. Retrieval 32/32; unit tests 335 passed. Real local-model conversations 16/20 passed; English/Swedish migration follow-ups remain failing. Not ready to merge. See docs/reviews/BRAIN_VECTOR_REFRESH.md.

### 2026-10-18 — Progressive chat activity feed
Replaced the all-at-once horizontal progress checklist with a compact vertical feed driven by actual progress events. Future stages stay hidden; consecutive duplicate events are ignored; completed stages use muted checkmarks and the active stage has a spinner. Feed resets between requests and on completion/failure. Uses existing four-language labels and theme colors, with reduced-motion and screen-reader support. Local lint/type checks and stream tests passed. Visual browser verification remains outstanding; no merge/deployment.


### 2026-10-18 — Facility coverage and immediate chat submission
Facility counts now have explicit combined-research intent and non-exhaustive directory metadata. 12/12 routing cases used both sources, but category/place and narration failures remain: see docs/reviews/BRAIN_FACILITY_COUNTS.md. Not ready to merge.
Chat now immediately clears the composer and displays the submitted question while processing, with timestamp/copy actions; success replaces the pending bubble with the completed exchange, and failed questions remain visible. Local lint/type checks passed; visual browser verification outstanding. No merge/deployment.

### 2026-10-18 — Exact hospital request failure investigation
Retried `how many hospitals in jyvaskyla` through the local search pipeline with the server's 25-second deadline. The reported generic error did not reproduce: first run returned the inventory-coverage response in 18.9 seconds. Removed a redundant database/model round after web evidence is absent; repeat returned the same honest coverage result in 5.1 seconds (cache conditions may also affect timing). Added distinct timeout messages in all four languages; manual cancellation remains distinct. No claim that the original failure is conclusively diagnosed. Actual hospital inventory coverage is still unresolved. Local lint/type and targeted stream/facility-plan tests passed; no merge/deployment.

## Finland-only Overpass pilot — 18 October 2026

Owner authorized local import and Brain facility integration. Dedicated localhost-only, resource-capped container is importing Finland. Controlled municipality/category queries, community-source attribution, mapped-object counts and unknown ownership handling implemented. Local four-language routing and safety fixtures tested; real-data and narration validation still pending import. See [pilot review](reviews/BRAIN_OVERPASS_LOCAL.md). No production changes or merge.


### Overpass pilot validation outcome — 18 October 2026

Finland import complete; localhost API and 12 actual municipality/category queries pass, including after restart. Index ~7.9 GiB; bounded Brain reader and OSM attribution implemented. 16/16 four-language routing cases and 342 unit tests pass. Actual 4B/9B narration review still fails (incorrect wording/counts or fallback), so BRAIN_OVERPASS_ENABLED stays off. No merge, paid AI or production changes. See the updated [review](reviews/BRAIN_OVERPASS_LOCAL.md).


### Narration correction gate — 18 October 2026
Generic writer/context/validation fixes implemented; no hardcoded answers or paid calls. 344 unit and 20 writer contract checks pass, typecheck passes, lint has two generated-file warnings. Actual four-language local narration review still fails on semantic/wording issues, including Finnish and Swedish. Overpass chat enablement remains off. See reviews/BRAIN_OVERPASS_LOCAL.md; no merge or production change.


### Place-map research and narration follow-up — 18 October 2026
Documented sourced map/card architecture and no-key Google Maps links in reviews/BRAIN_PLACE_MAPS.md. No map UI, paid tiles, hosting or deployment enabled. Shortened mapped-data narration policy and added terminology/style guidance for four languages. Verification schema now separates valid and rejected outcomes structurally, while runtime citation/number/semantic checks remain. Eight saved-source narration cases (hospital counts, then municipality/category changes to libraries) were reviewed using local 9B. Outputs are faster and more concise but Finnish grammar and mapped-object versus facility wording still fail human review. Overpass enablement remains off. 344 unit tests and 20 writer contract cases pass; typecheck passed; lint has two generated-file warnings, no errors.

