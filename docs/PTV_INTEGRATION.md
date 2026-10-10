# PTV v12: implementation and expansion
Checked 10 October 2026. Owner review required before merge.

## What this increment actually implements
A bounded, read-only Helsinki pilot using the official v12 service search endpoint. The source filter is LimitedArea, municipality 091, English description. It excludes national-only, region-only, other-municipality and non-English-description records. It is not a complete inventory of services available to Helsinki residents.

Live verification imported 751 records to local Postgres on 10 October. The three-record CC0 fixture is a subset of the first response, with pagination adjusted to describe that sample. Fixture and live catalogues are separate. The public preview follows SOURCE_MODE and displays coverage and sample labels. No live public deployment, cloud scheduler, full national directory or AI retrieval is claimed.

The importer preserves service identity, responsible organization ID, English text, conditions, instructions, fee flags/details, service languages, municipality coverage, publication date and selected classification codes. It does not yet resolve organizations, channels, connections, general descriptions or service collections. Do not infer complete eligibility from this partial record.

## Current contract
Official [v12 documentation](https://kehittajille.suomi.fi/palvelut/palvelutietovaranto/ptv-tietojen-hyodyntaminen-ja-integraatiot/tekninen-dokumentaatio-integraation-toteuttajalle-versio-12) and [OpenAPI](https://docs.palvelutietovaranto.suomi.fi/api-documentation/v12/openapi.json) inspected.
Base: https://api-gw.palvelutietovaranto.suomi.fi/api/v12
Authentication: server-only PTV_API_KEY sent as x-api-key, never a query parameter. Only the fixed official host is permitted; redirects fail.
The current downloaded OpenAPI identifies itself as 0.1.0, OpenAPI 3.1.1, beta. Record a new contract capture before changing filters or expanding entities. Final OUT release is planned for November 2026; v11 retirement is April 2027, exact day pending. See [API lifecycle](API_LIFECYCLE.md).

### Available resources
These are contract-discovered capabilities, not all implemented:
- service: one content ID, filtered search, archived records.
- service-channel: online service, web page, telephone, physical service location, printable form.
- connection: service ID plus channel ID, search and archives. This is a many-to-many association with its own instructions, charges, hours and contacts.
- organization: records, search, hierarchy and archives; state, municipality, regional, nonprofit and company variants.
- general-description: shared descriptions referenced by services.
- service-collection: grouped service/channel IDs whose records must be resolved.
- classifications: target-groups, life-events, industrial-classes, ontology-terms, service-classes.
- code lists: language, country, municipality, region, wellbeing-services-county and postal codes.

The [official model guide](https://kehittajille.suomi.fi/palvelut/palvelutietovaranto/ptv-tietojen-hyodyntaminen-ja-integraatiot/tietomallin-yleiskuvaus-ptv-datan-hyodyntajalle) explains that connection-level details can override channel details and general descriptions can supplement a service. Our next adapter must resolve these rules before displaying contact/action recommendations.

## Storage and publication
ServiceCatalogue points to one immutable ServiceVersion. ServiceRecord has a composite version/content ID identity. DirectorySync records safe statuses; ProviderLease provides shared pacing/concurrency; JobRun fences stale workers.
Fetch all filtered pages, validate every record, check counts and duplicate IDs, then re-fetch the first page. Changed totals/first page abort. This reduces inconsistent captures but does not provide an upstream point-in-time snapshot guarantee.
Limits: 100 records/page, 10 pages, 1,000 records, 24 attempts, 2 MiB per response, 12 MiB successful bodies, 120 seconds/run, 150-second provider lease, at least three seconds between reserved calls. These are our conservative budgets, not a claimed provider quota.
Normalize, hash, write sequential batches in one transaction, then switch the current pointer. Identical content is a no-op. Previous versions remain. Failed runs cannot publish partial data. A drop exceeding 25% is quarantined for review; an empty response is also rejected. Legitimate large removals require a reviewed correction, not disabling validation casually.
Dry-run still writes operational sync status and makes requests in live mode; it does not publish records or switch the pointer.
No arbitrary URL fetching, raw HTML rendering, model SQL, email or write access to PTV.

## Run locally
Start the local database and apply committed migrations using the local-development guide.
- npm run ptv:import: three-service fixture.
- npm run ptv:import -- --live --dry-run: bounded real validation, using local secret.
- npm run ptv:import -- --live: publish to guarded local database.
- npm run jobs:work: process queued and due jobs while this runner remains active.
Admin job: ptv-helsinki-import. Fixture default, schedule disabled. Admin can queue fixture/live or select daily/weekly/30-day runs. No cloud scheduling is deployed.
Preview: /en/services; search is bounded, server-side and parameterized. The source link uses a validated UUID on Suomi.fi. A public PTV record is not automatically a government endorsement.

## Next stages
1. Capture and test code-list labels, all needed language versions, industrial classes, producer/responsible organization roles and general-description links.
2. Resolve organizations, channels and connections for the selected services; preserve declared coordinate reference system (EPSG:3067 where specified), accessibility text, hours exceptions, phone charges and online identification requirements.
3. Expand coverage explicitly: municipality-specific plus applicable region/wellbeing-county and national services. Deduplicate content IDs; never equate physical location with service eligibility area.
4. Separate per-entity watermarks. Use documented modified/migrated timestamp semantics with overlap and archive processing; advance only after successful publication. Reconcile periodically to detect missing updates/deletions. Pilot cursors must never advance a national sync.
5. Add durable paged staging/checkpoints when exceeding this pilot's budget; do not simply raise the limits inside a web request. Queue pages, fence publication, enforce maximum spend and retain a complete previous version.
6. Apply retention after restore tests. Current immutable history has no automatic pruning; storage is a launch gate.
7. Add bounded typed retrieval and evaluations described in [use cases](PTV_USE_CASES.md). Start with Postgres, avoiding an extra search cluster until measured need.

## Acceptance gates
Validate fixture and live source-to-DB samples, mode isolation, partial failure, duplicates, revisions, deletion quarantine, provider lease and stale job fencing. Test authenticated admin authorization, source selection, schedule revision, browser rendering, source URLs, mobile, keyboard and contrast. Public browser requests must never contact PTV directly.

## National expansion increment
The pilot description above remains its historical contract. The new [national directory](PTV_NATIONAL.md) uses separate durable staging and linked resources; do not expand the pilot by increasing its page limit.
