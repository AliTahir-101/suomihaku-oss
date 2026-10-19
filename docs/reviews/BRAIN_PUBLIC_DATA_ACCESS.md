# Brain public-data access — local review, 16 October 2026

## Implemented batches

1. Audited all 26 Prisma models / 210 fields. `public-data-audit.json` explicitly identifies permitted projections and exclusions; catalogue validation fails on schema drift. New tables/columns do not receive automatic access.
2. Reviewed dataset descriptions for 28 currently imported statistical datasets: national/municipal population, age, broad/detailed mother tongues, employment, average rents, rent distributions, recorded crime, road accidents, and six annual publications for each of the three origins views. Descriptions distinguish denominators, overlapping totals, years/quarters and country-of-birth versus previous-residence meanings.
3. Added `brain.statistics`, `brain.service_directory` and `brain.service_content` views. Only current live publications are exposed. Existing population/weather views remain. No base-table SELECT or writes are granted. Local role creation now grants an explicit list of six views.
4. Public service contact details are included following the owner's clarification: provider phone numbers, emails, addresses, links, hours, descriptions and service-specific contact overrides. Full PTV JSON is not exposed. Accounts, credentials, captured sign-in mail, audit records and internal state remain inaccessible. Legacy service tables are excluded to avoid duplicating national PTV.
5. Bounded readers compile fixed SQL from explicit validated dimensions. Statistics return at most 128 rows with overflow disclosure. Contact expansion supports four services, five channels per service plus a sentinel; oversized content fails closed. Missing values stay null. Channel and association hours are separate; no invented combined opening schedule.

## Validation

- 204 unit tests passed; typecheck and scoped lint passed.
- Local Docker migration applied. No production migration.
- Restricted-role SELECT compared with source rows for all 28 datasets: values/statuses match.
- All 27 public-schema base tables inaccessible; six Brain views have no write privileges. Explicit account-email read denied by PostgreSQL.
- Contact reads tested for two published services / eight visible channels in en, fi, sv and ru; deterministic fixtures cover email fallback, phones, address, separate hours and overflow.
- Four-language dataset-context notices tested for all 28 entries. Source descriptions remain reviewed English metadata, not claimed native-language translations.
- Evidence: ignored `artifacts/brain-public-audit-review.json`; repeat with `npx tsx scripts/brain-public-review.ts` (local-only, reasserts explicit SELECT grants).
- No model/provider calls, embedding rebuild, paid service, merge or deployment.

## What this does not yet claim

These are database/catalogue access batches, not a completed expansion of conversational answers. The existing chat router still supports population/weather. New public metadata is not inserted into the active vector corpus until the matching answer tools, citation allowlist and four-language conversation evaluations are complete. `readyForChat: false` makes this explicit. Admin catalogue refresh picks up descriptions and read-view mappings but does not automatically publish tools or change permissions.

Next batch: controlled mother-tongue and origins answer tools with exact category labels and dates, followed by economy/safety and PTV service discovery/contact answers. Service details must preserve fallback language and missing contact information; do not interpret an empty list as no available service. Source-unit/classification metadata can be absent in older imports and must be resolved with reviewed adapters before comparisons. No arbitrary SQL generation or raw payload instructions are authorized.


## Explicit access expansion — local review, 16 October 2026

The owner confirmed that all public data families, including published service contact details and legacy services, should be accessible. Access is explicit and read-only through seven `brain` views, rather than raw tables or a blanket grant to future tables.

| Public source tables | Readable content |
| --- | --- |
| StatisticDataset, StatisticVersion, StatisticObservation | 28 approved published datasets: population, languages, ages, employment, rents, crime, road accidents and origins, with periods and provenance |
| PtvCatalogue, PtvBuild, PtvEntity | Current published services and projected public channel/contact data, including phones, email, addresses and hours |
| ServiceCatalogue, ServiceVersion, ServiceRecord | Published legacy services through `brain.legacy_services`, kept distinct from preferred national PTV records |
| WeatherHistoryBuild, WeatherHistoryStation, WeatherHistoryDay | Published recorded weather and station coverage through existing reviewed views |

Excluded tables: AppMetadata, User, Account, Session, VerificationToken, RateBucket, CapturedEmail, JobSchedule, JobRun, AuditEvent, StatisticSync, ProviderLease, DirectorySync and PtvChange. Operational columns and unpublished imports are not exposed merely because their table also contains public data. Future schema changes require an explicit audit decision.

Local validation: 26 model / 210 field audit; all 28 dataset sample reads matched source records; contacts checked in English, Finnish, Swedish and Russian; underlying public-schema tables denied, seven views read-only. Unit suite: 207 passed. Typecheck passed.

Chat integration is not release-ready: the 24-turn local-model conversation check passed 20 cases and failed four follow-ups (Finnish topic retention and Finnish/Russian clarification handling). Database permission tests do not establish chat routing accuracy. No merge, production grants or paid AI calls were made.
