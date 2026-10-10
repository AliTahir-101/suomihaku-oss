# Living in Finland: evidence-led city comparisons

Research date: 10 October 2026. This is a proposed product/data roadmap, not implemented adapters or published statistics. Read alongside [national PTV](PTV_NATIONAL.md), [migration origins](MIGRATION_ORIGINS.md) and [API lifecycle](API_LIFECYCLE.md).

## User experience

Offer a city profile and comparison of two or three municipalities: **A year here**, **Community and help**, **Outdoors**, **Things to do**, and **Safety statistics**. Use a month-by-month climate strip, small trend charts, selectable map layers and readable place cards. Tooltips must also work with keyboard focus and touch; provide a data table, visible units, contrast-safe colours and reduced motion. Never rely on colour alone. Avoid an opaque overall “best city” score.

Every figure shows source, reference period, geographical definition, update date, unit, coverage and provisional status. Missing is not zero. Distinguish municipality boundaries from the built-up city; historical comparisons need compatible boundary versions. Warm illustrations and simple wording suit climate and leisure; fatalities and crime need restrained presentation.

## Verified sources and honest limits

| Need | Source / contract | Proposed presentation and limitations |
| --- | --- | --- |
| Religious membership | StatFin vaerak/11rx.px: 26 community categories, sex and six age categories, 1990–2025; no area dimension. vaerak/11ra.px has area and broad shares: Evangelical Lutheran, other religious groups, no affiliation. | Detailed national context and broad local registered affiliation only. Registration is not belief or practice. Do not infer Muslim, Jewish or other local populations from language or birthplace. The inspected sources do not support detailed faith-by-city counts. |
| Places of worship | Public OpenStreetMap places tagged amenity=place_of_worship, religion and denomination; supplement verified public provider listings. | Mosques, churches, synagogues and temples with source links and verification dates. Community-mapped coverage is incomplete; venue counts do not measure adherents. Deduplicate site/building/node representations; publish public venues, not private household locations. PTV is not assumed to be a complete worship inventory. |
| Recorded crime | StatFin rpk/13ex.px: year, area, offence categories and measures. Official recorded-offence documentation governs interpretation. | Category-specific trends and counts, optionally per resident with matching population year/boundaries. Police/customs/border-guard records are not all crime, convictions or personal risk. Reporting, enforcement, visitors and commuters affect comparisons. Do not label raw-count rankings “safest cities” or connect religion/origin to criminality. |
| Road safety | StatFin ton/12z7.px has area, road class, accident type, road user, measures and year. Geographic injury-crash data covers 2011–2024, next estimated update February 2027. | Separate crashes, injuries and fatalities. Police-known injury crashes with coordinates are not all accidents. Per-resident rates are not risk per journey; exposure-based rates require traffic data. Use pooled multi-year rates for sparse counts and distinguish provisional from final data. |
| Climate and snow | FMI open observations, climate statistics since 1961, and 1991–2020 normals. | Monthly temperature/rain/snow, typical snow season, hot/frost days and dated extremes. FMI distinguishes first snow cover (at least 1 cm at morning observation) and longest continuous snow-cover period. Show historical distributions rather than predicting a precise future snow date. Station or grid estimates must not masquerade as measurements everywhere in a municipality. |
| Nature and greenery | Syke downloadable spatial datasets, including Corine land cover 2024, published September 2026; protected areas and other layers have different cadences. | Forest/green land-cover share, protected nature and proximity where supported. Municipal forest share is not access to an urban park. Use land area as the stated denominator; keep water separate. A WMS image cannot supply numeric area calculations: use underlying vector/raster data. |
| Recreation | LIPAS public sports/recreation GIS, API v2. V1 remains compatible but is in feature freeze. | Swimming, sports facilities and recreational routes, by type/location. Counts describe facilities, not attendance or quality. Verify current v2 schema, licence and paging in an adapter spike before implementation. |
| Events / nightlife | City event feeds such as Helsinki Linked Events. | Upcoming evening events with opening times and feed-coverage labels. Listings do not measure attendance, nightlife participation or complete national activity. Sunshine is not a defensible substitute. Start with a clearly regional pilot. |

StatFin metadata was read directly on the research date. The API path is `https://pxdata.stat.fi/PxWeb/api/v1/en/StatFin/{database}/{table}.px`, for example `vaerak/11rx.px`; do not substitute the web viewer's longer filename. Metadata discovery is not validation of every selected observation. Inspect actual categories and valid periods before defining each import query.

## Source references

- [Religious membership metadata](https://pxdata.stat.fi/PxWeb/api/v1/en/StatFin/vaerak/11rx.px), [municipal key figures](https://pxdata.stat.fi/PxWeb/api/v1/en/StatFin/vaerak/11ra.px).
- [Recorded offences documentation](https://stat.fi/en/documentation/documentation-of-statistics/rpk), [offence metadata](https://pxdata.stat.fi/PxWeb/api/v1/en/StatFin/rpk/13ex.px).
- [Road-accident geographic data and publication lag](https://stat.fi/en/services/statistical-data-services/geographic-data/road-traffic-accidents), [road safety metadata](https://pxdata.stat.fi/PxWeb/api/v1/en/StatFin/ton/12z7.px).
- [FMI open data](https://en.ilmatieteenlaitos.fi/open-data), [access guide](https://en.ilmatieteenlaitos.fi/open-data-manual-accessing-data), [historical climate](https://www.ilmatieteenlaitos.fi/tilastoja-vuodesta-1961), [snow definitions](https://en.ilmatieteenlaitos.fi/snow-statistics).
- [Syke spatial downloads and release dates](https://www.syke.fi/fi/ymparistotieto/ladattavat-paikkatietoaineistot).
- [LIPAS v2 documentation](https://api.lipas.fi/v2/swagger-ui/index.html), [v1 lifecycle notice](https://github.com/lipas-liikuntapaikat/lipas-api).
- [Helsinki tourism and event data](https://www.hel.fi/en/business-and-work/helsinki-tourism-and-event-data).
- [OpenStreetMap worship tags](https://wiki.openstreetmap.org/wiki/Place_of_Worship), [attribution and licence](https://www.openstreetmap.org/copyright).

## Pipeline and storage contract

Reuse protected admin jobs and bounded imports: fixed provider URLs, schema checks, request/byte/time limits, retry/backoff, leases, transactional checkpoints and resumable runs. Stage each dataset version, validate it, then atomically replace the published pointer. Keep the last good version on upstream failure. Record provider updates and deletions explicitly; absence in a partial page is not deletion.

Maintain separate records for (1) numerical observations, (2) public places/organisations, (3) events, and (4) source snapshots. Observation identity includes source, dataset, measure, geography code/type/version, period and dimensions. Retain units, missing/suppressed/provisional flags, definition version, source release, retrieval time and licence. Never merge different denominators or geographic vintages silently. Raw snapshots should be compressed with bounded retention; object storage is a future configured resource, not already provisioned by this plan.

Weather starts with selected daily series or approved municipality grid summaries, aggregated to monthly/yearly metrics. Do not ingest all minute-level Finnish observations. Validate quality flags, station changes, units, missing days and winter periods crossing calendar years. “Percentage of hot days” requires a stated threshold and valid-day denominator. Astronomical daylight is distinct from observed sunshine.

Precompute spatial intersections in a bounded local/Linux job with an appropriate projected CRS, then serve small summaries and map bundles. Do not run national raster processing during a browser request. Source licensing/attribution is retained per layer; OSM data must not be relabelled as official CC0 PTV data. Check the chosen dataset's current terms before publishing derived datasets.

Refresh according to source releases: annual population/crime snapshots, daily or bounded weather updates, and appropriately short event refreshes. Admin controls expose last success, source freshness, counts, checkpoint, errors and disable/run actions. Capture schema versions and lifecycle notices; maintain fixture tests when APIs change. No provider is promised permanent availability.

Numeric calculations run in deterministic code/SQL, not an LLM. Future AI receives validated read-only tools for comparisons and citations; narrative retrieval supplements facts, not arbitrary SQL or unrestricted URL fetching.

## Build order and acceptance gates

1. Finish review of the national PTV increment, validate full-capture storage/performance/retention, then build the two origin views already specified. Do not confuse the current linked sample with nationwide live publication.
2. Pilot **A year here** using FMI and **Outdoors** using LIPAS for three deliberately different municipalities. Confirm coverage and reproducible calculations before national expansion.
3. Add Syke greenery summaries and public community places; add a regional events pilot. Religion membership remains limited to the dimensions actually published.
4. Add crime and road-safety cards after defining categories, denominators, geography harmonisation and low-count handling. Expand coverage rather than manufacturing missing city comparisons.

Each adapter must pass recorded fixtures, a bounded live sample, idempotent re-import, corrected-history replacement, missing/suppressed values, checkpoint recovery and last-good retention tests. Reconcile sample totals with source tables. Validate map and chart values agree; test keyboard/touch, screen-reader tables and mobile layouts. Review a preview before merging.

Free source access does not guarantee zero hosting cost. Measure compressed snapshots, database size, query latency and monthly request volume before enabling a national schedule. Put quotas and retention limits around each provider; avoid per-visitor upstream requests and AI calls. The EUR 50/month target is a constraint to measure against, not a confirmed cost for all proposed feeds.
