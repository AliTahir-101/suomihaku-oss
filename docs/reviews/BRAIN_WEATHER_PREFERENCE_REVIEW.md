# Weather preference comparisons — local review, 22 October 2026

## Problem and changes

The reported question asked where to move to avoid frost days. The web router treated moving as a procedure and returned an irrelevant Suomi.fi page. The database planner also lacked a nationwide weather ranking; its existing weather tool required named municipalities and an explicit year. Database-only answers bypassed the shared evidence narrator.

Added a validated `weather-ranking` tool for frost-day counts, mean temperature, annual minimum/maximum temperature and precipitation. AI selects the measured criterion, desired direction, requested scope and period. There are no stored city recommendations or question-specific answer templates. The SQL expressions, allowed measurements, scope and limits remain server-controlled; the model does not write SQL.

`latest` means the latest **complete calendar year** inside the saved publication. The current publication ends on 15 October 2026, so this comparison uses 2025. It requires every daily observation for the selected metric, unique days and stable station metadata. Incomplete and moved stations are excluded, and trace precipitation totals are not treated as exact. It selects one eligible station per municipality by stable station ID, not by favourable weather, and uses a deterministic tie order. Results are limited to 1–20 municipalities with an overflow sentinel, within the existing read-only transaction and query timeout.

This is a municipal station shortlist, not a nationwide census of cities, a residential-location assessment, a climate normal or a forecast. The 2025 frost comparison has complete comparable records for 111 of the 308 municipalities in the catalogue. Low station IDs can identify remote/coastal stations; no claim is made that these represent urban residential centres. No OpenStreetMap/Overpass code or data was re-enabled.

Further issues found during live review:

- A model could describe “fewest” correctly but select the wrong ordering. Tool vocabulary now uses lowest/highest, and a compact independent AI check receives the explicit meaning and unit of the selected measurement. This matters because frost days are a **count of days**, not a temperature.
- Explicit-year narrowing applied to enum-based contracts but missed pattern-based contracts. Both now respect a single explicitly requested year.
- Finnish inflections missing from the old alias list led to invented postal-style identifiers. A bounded AI resolver can identify an exact question span against the municipality catalogue; codes and spans are validated before use. Known catalogue candidates constrain the tool schema. No new question-specific aliases were added.
- The empty-call schema duplicated the entire tool catalogue, consuming context without adding constraints. That redundant schema was removed; the model byte/token limits were not increased.
- Narration could repeat numbers, mislabel coverage or name the wrong leading municipality despite a correct table. The prose writer receives descriptive labels, explicit computed leaders and method context. The server renders exact tables, dates and coverage captions. Full numeric evidence remains available to the unchanged numerical/source checks and independent verifier. Failed narration preserves the independently validated table instead of discarding it.
- Essential station representativeness and historical-period limitations are included in the trusted localized table caption, so narration cannot silently omit them. This is measurement metadata, not a stored city recommendation.
- Facility-specific rules were leaking into purely statistical prose. Those rules remain for directory/web evidence; database-only statistical narration does not receive provider-opening/clinical suitability instructions.

## Validation

- 54 deterministic comparison/evidence/model-contract tests and 5 server-only narration/preference/place-resolution tests pass.
- Three read-only PostgreSQL fixtures cover missing days, moved stations, missing metric values, station selection, opposite directions and precipitation trace exclusions.
- Independent source-day counts match the reported frost table in Finnish, Swedish, English and Russian. No data writes are used by these checks.
- Final normal catalogue/type checks and scoped lint pass (`artifacts/weather-typecheck.log`, `artifacts/weather-lint.log`).
- All 12 local-model question/follow-up cases pass across English, Finnish, Swedish and Russian: initial lowest-frost shortlist, changed year/row count, and a switch to Helsinki/Turku ordered by mean temperature. Initial answers also pass the explicit leading-place check. This run precedes the final removal of unrelated facility narration instructions; final prose is reviewed separately.
- Four additional precipitation questions pass, including an English typo. All four explicit future-weather guarantee questions route away from historical data. A brief bounded intent field preserves negation, time and certainty before routing; the four original preference questions still route to the database after this change. Results: `artifacts/weather-varied-review.json` (earlier future failures preserved), `artifacts/weather-future-review.json`, `artifacts/weather-routing-final.json`.
- Final narration is reviewed separately from tool correctness. Earlier Swedish drafts reversed fewest/most and were rejected. A repaired draft passed model checks but still used unnatural Swedish (for example "fåsta"), showing why self-verification alone is not language certification. Finnish wording also remains awkward. Do not infer a blanket multilingual quality pass from structural/table checks. Earlier failures are preserved in `artifacts/weather-recommendation-*-review.json` and `artifacts/weather-narration-*.json`.

Review scripts: `scripts/brain-weather-recommendation-review.ts`, `scripts/brain-weather-data-review.ts`, `scripts/brain-weather-varied-review.ts`, `scripts/brain-weather-narration-review.ts`. Models and queries are local. Main conversation scripts restrict network calls to the local Ollama endpoint. No scraping, embedding-index rebuild, hosted-model call or Cloudflare browser session was used.

## Final answer review

`artifacts/weather-narration-final.json` contains the four final actual answers. All four retain the exact table, computed leader, year, coverage and trusted limitations, and none falls back. These are structural/source checks, **not a polished-language pass**. Manual review still finds:

- English: correct conditional ranking, but repeats limitations and sounds mechanical.
- Finnish: awkward opening, "Lemland on kunnista, joissa...", and repeated limitations.
- Swedish: the repair corrects the initially inverted ranking; "fåsta" and "i detta datum" remain unnatural. The local model's naturalness verdict incorrectly passes this wording.
- Russian: too verbose and turns the qualified residential-representativeness caveat into a categorical statement in generated prose. The trusted caption retains the correct qualification, but this remains a narration-quality issue.

The routing, data capability and preservation of verified results are ready for owner testing; general narration quality is **not certified for production**. Do not weaken verification or replace these issues with memorized city answers. A stronger production model still requires evaluation, not an assumed pass. No authenticated browser end-to-end pass is claimed.

## Operational state

Ingestion remains paused by the owner. Corpus, checkpoints, portable exports and the spatial-pilot branch are preserved. Local owner chat remains enabled and the review page on port 18790 responds successfully. Disk availability has improved since the previous report, but that does not authorize resuming ingestion. No merge, deployment or production import. Authenticated browser end-to-end testing is not claimed.
