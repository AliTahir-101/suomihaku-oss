# API lifecycle and access audit
Checked 10 October 2026. Official notices and current repository endpoints reviewed. This is a dated audit, not an assurance against future changes.

| Provider | Confirmed finding | Suomihaku action |
|---|---|---|
| PTV | v11 OUT/IN retire April 2027; exact date pending. v12 OUT final release planned November 2026; currently beta. | Build the new adapter against v12. Recheck the final contract before launch; do not reuse old routes blindly. |
| PTV authentication | v12 uses environment/integration-specific x-api-key. Keys last one year and can be extended. | Keep key server-only, record its actual expiry and renew in self-service. Current key expiry is not verified. Successful access does not prove renewal is configured. |
| StatFin / PxWeb | PX structure and query codes changed 8 June 2026. Current public access remains documented. A new PxAPI is in beta; no legacy cutoff was established in the reviewed notices. | Current 11ra/11rm adapters use new filenames/codes. Evaluate beta separately; do not assume it is a drop-in replacement or mandatory migration today. |
| PRH | Old open-data connections ended after 31 January 2025. | Future business-register integration must use current avoindata.prh.fi documentation. No PRH adapter is implemented here. |
| Finlex | Current REST/XML data remains available. Changes include list limit 10, renamed dateInForceEnd, nil values/XML errors and latest/isInForce options. | Build against the current opendata.finlex.fi contract later; preserve legal versions and effective dates. No shutdown established. |
| Maanmittauslaitos | 29 September 2026 terms clarify free APIs are for uses where performance is not critical; higher capacity is available by contract. | No paid map API needed for current bundled StatFin municipality geometry. Reassess only if introducing their hosted tiles/geocoding. |
| Kela / Sotkanet | Current official pages still document public statistical data. No blanket closure established. | Check each chosen dataset, permissions and interface before implementing. Public statistics do not include private benefit records. |
| CKAN catalogue | Previous research recorded a 403; this is not evidence of announced retirement. | Revalidate the exact endpoint and access policy when used; do not bypass access controls. |
| Vero | Transactional taxpayer APIs are separate from public statistics/guidance. | Outside this MVP; no certificate onboarding needed for the present dashboard. |

## Direct verification
10 October: unauthenticated GETs to current StatFin 11ra.px and 11rm.px metadata both returned 200 with expected 2026 area codes; neither returned Deprecation or Sunset headers. Absence of headers is not a support guarantee.
Bounded local imports succeeded for PTV v12 service search (751 pilot services) and StatFin 11rm (31,518 observations). No claims of full endpoint coverage or production deployment.

## Operating requirements
Before launch, give each active provider an owner, exact endpoint/version, checked date, contract/fixture hash, source policy, release-calendar link, support link and key expiry where relevant.
Admin should show last successful refresh, source publication date, safe error and stale-data status. Current jobs expose runs/checks; expiry alerts and automatic notice checks are not implemented.
Recommended review gates: PTV final OUT contract in November 2026; complete migration checks well before April 2027; key renewal reminders 30 and 7 days before its verified expiry. No background automation has been created by this audit.
On 401/403 stop rather than repeatedly retrying; on throttling respect Retry-After and run budgets; on schema drift reject publication and retain the prior version. A persistent outage must visibly mark stale information. Historical statistics may remain useful with their date; current eligibility/service instructions must not be represented as fresh indefinitely.
When migrating, run old/new adapters into separate candidate snapshots, compare semantics and known values, review changed fields/classifications, atomically promote and retain rollback evidence. Do not merge incompatible geographies or infer withheld values.

## Official references
- [PTV roadmap, updated 2 October](https://kehittajille.suomi.fi/palvelut/palvelutietovaranto/rajapinta-ja-arkkitehtuuriuudistus)
- [PTV key instructions](https://kehittajille.suomi.fi/palvelut/palvelutietovaranto/ptv-tietojen-hyodyntaminen-ja-integraatiot/tekninen-dokumentaatio-integraation-toteuttajalle-versio-12/api-avaimen-kayttoohje-ptv-rajapintaversio-12)
- [StatFin interface notice](https://stat.fi/fi/palvelut/tilastodatapalvelut/avoin-data-ja-rajapinnat/tietokantojen-rajapintakaytto)
- [PxAPI beta](https://stat.fi/fi/palvelut/tilastodatapalvelut/avoin-data-ja-rajapinnat/tietokantojen-rajapintakaytto/pxapi-beta)
- [PRH retirement notice](https://www.prh.fi/fi/tietoa_prhsta/uutislistaus/tiedotteet/2025/u4vE83NMi.html)
- [Finlex changelog](https://www.finlex.fi/fi/avoin-data)
- [MML terms clarification](https://www.maanmittauslaitos.fi/palvelutiedotteet/muutoksia-maanmittauslaitoksen-avoimen-rajapinnan-kayttoehtoihin)
- [Kela public statistics](https://www.kela.fi/research-and-statistics)
- [Sotkanet public interface](https://sotkanet.fi/sotkanet/fi/ohje/74)
