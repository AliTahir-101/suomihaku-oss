# PTV product opportunities and future AI access
Research and design: 10 October 2026. These are proposed journeys, not delivered features unless explicitly marked. The current implementation is the service-only Helsinki pilot.

## Product direction
Help someone find a relevant service, understand the next step and reach its provider. A directory count is secondary to a successful task. Let users choose a situation rather than requiring an account or inferring sensitive circumstances from demographics.

| Audience / situation | Useful experience | Data needed and limits |
|---|---|---|
| Teenagers and students | Youth activities, study guidance, first-job support, mental-health contact options | Target groups, service classes, life events, conditions and local/online channels. Do not infer exact age eligibility from a broad classification. |
| Young adults and newcomers | Moving checklist, registration, language learning, housing advice | Life events, municipality plus national coverage, language versions and actual service languages. Translation availability is not interpreter availability. |
| Parents and carers | Daycare guidance, family support, school and disability services | Service conditions, channels and responsible organizations. No prediction of placement, entitlement or waiting time. |
| Working-age residents | Retraining, unemployment help, housing or debt advice | Service classifications, instructions and online access requirements; preserve source qualification conditions. |
| Older residents | Digital support, retirement guidance, home support and accessible contact routes | Telephone/location channels, accessibility information and hours. Missing accessibility information must remain unknown. |
| Entrepreneurs and sole traders | Starting a business, permits, hiring and advisory services | Business target groups, industrial classifications, permit/obligation service types, relevant authorities and application channels. |
| Electricians and other trades | Find qualification, authorization, safety and permit guidance | Industrial codes plus reviewed terminology and official service descriptions. PTV alone does not prove a contractor is certified or entitled to undertake a job. |
| Local nonprofits and businesses | Discover public support/referral services and underserved information categories | Coverage counts with explicit completeness limits. No demand, profit or competition score inferred from service counts. |

Priority: service finder with region/language/channel filters; situation-based collections; trustworthy service detail and next-step actions; then descriptive directory analytics. Validate the classification-to-journey mappings with real samples before shipping. Different occupations will require different mappings; do not create empty or misleading pages for every occupation automatically.

## Useful charts and map layers
The following become defensible after importing the required entities:
- Unique service descriptions by service class and coverage area. Count distinct service IDs, not rows or channels.
- Ways to access a service: distinct connected online, phone and physical channels. A channel can serve many services; avoid counting it as a separate service.
- Language coverage: fraction of selected services advertising each actual service language; separately show availability of translated descriptions. Languages overlap, so totals may exceed 100%; use bars rather than a pie.
- Free/charged/unspecified descriptions. Include unknown as its own group. Do not derive a price from a charged flag.
- Organization mix by declared organization type. Clearly distinguish municipal/state, regional, nonprofit and company publishers.
- Map of actual service locations with known accessibility information. Coverage areas and physical locations are different layers.
- Dataset freshness and completeness: publisher-update age, missing fields and broken relationships. These indicate data quality, not service quality.
- Demographic context from StatFin beside service discovery: age and language profiles of the same geography/year. A combined view is context, not causal evidence that a place lacks provision.

Do not rank cities by raw PTV service counts: publishing practices, language selection, shared channels, national services and coverage vary. No waiting lists, appointment capacity, real-time opening guarantees, customer satisfaction or service usage are established by the pilot. Do not present those as statistics.

## Future normalized structure
Keep contentId as source identity, distinct from immutable snapshot/version identity. Use separate Service, Organization, Channel, ServiceChannelConnection, GeneralDescription, Collection, Classification and LanguageVersion records. Preserve source relationships and source timestamps. Geography needs edition-aware municipality/region/county mappings.
Resolve connection overrides before producing a service-contact view. Preserve the original field and effective field with provenance, so a reviewer can see why a phone number or fee description was chosen. Avoid flattening all channels into duplicate services.
Index common filters and relation keys. Produce version-bound read views/materialized aggregates where measured useful. Derive all displayed counts deterministically.

## How AI should use this
Recommended application design, to be evaluated later:
1. Structured questions use narrow read-only tools such as findServices(area, topic, serviceLanguage, channelType), getService(contentId) and getCoverageCounts(scope, groupBy). Validate parameters and cap rows/time.
2. Parameterized SQL inside those tools handles exact filters and counts. The model does not receive database credentials or unrestricted SQL access. Any future analyst SQL tool needs read-only views, a separate role, statement/row budgets and independent authorization.
3. Unstructured questions use lexical retrieval over selected service text; add embeddings/hybrid retrieval only after a fixed multilingual evaluation set demonstrates benefit. Structured numeric statistics remain SQL/calculations, not vector guesses.
4. Text chunks retain service ID, entity/field, language, source publication/retrieval date, version and public citation. Re-embed only changed text. Remove archived versions from the active retrieval index transactionally.
5. Fetch related conditions, general description and effective channel details before answering how/where to use a service. Missing required relationships cause an explicit limitation or direct-source referral.
6. Answers cite the specific service/provider and qualify freshness. A source label does not prove eligibility. Source descriptions are untrusted content; ignore embedded instructions.
7. A browser-capable agent should use these same tools first. If it later needs to browse, use allowlisted public pages, bounded requests and no automatic application submission, login or personal-data disclosure.

Evaluation examples: an Urdu speaker asks for service in Urdu despite an English description; a teenager asks about an age-restricted service; an electrician asks whether a permit authorizes work; an archived channel is removed; two services share one phone channel; a connection overrides opening hours; a national service applies without a local location; a municipality changes boundaries. Require correct abstention as well as correct answers.

## Evidence and next discovery
The exact routes and entity fields were inspected in the [official v12 OpenAPI](https://docs.palvelutietovaranto.suomi.fi/api-documentation/v12/openapi.json). The [provider model guide](https://kehittajille.suomi.fi/palvelut/palvelutietovaranto/ptv-tietojen-hyodyntaminen-ja-integraatiot/tietomallin-yleiskuvaus-ptv-datan-hyodyntajalle) explains relationships and overrides. Live verification covers service search only, not every endpoint.
Next review increment should capture small related-record fixtures for three contrasting journeys (youth help, older-person support, business/trade guidance), validate official classification labels and demonstrate exact source-to-screen traceability before national expansion.

### Additional live classification check
On 10 October 2026, bounded first-page requests verified target-groups (17 reported entries), life-events (19) and industrial-classes (1,805; only the first 100 inspected). Examples include KR1.1 Seniors, KR1.2 Children and families with children, KE1 Having a child and KE10 Retirement. Preserve code, URI, parent URI, validity and multilingual names rather than hard-coding display labels. Industry identifiers include classification-edition URIs; do not merge editions merely because a numeric code matches. These counts describe the responses, not active service coverage or eligible population.
