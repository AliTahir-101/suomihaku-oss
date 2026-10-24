> Archived pilot: implementation and executable review files are preserved on local branch `codex/finland-spatial-pilot` (checkpoint `1d35609`). They are removed from the current chat release. This document retains historical findings; its setup commands apply only on the pilot branch. The Docker volume and downloaded data are unchanged.

# Local Finland Overpass pilot

Status: Finland import and real map queries verified locally. Brain reader integrated behind a disabled local/admin flag. Narration review failed; do not activate or deploy.

Run `docker compose -f docker-compose.overpass.yml up -d`. The pinned container downloads Finland only, converts and imports it, builds municipal areas, then checks Geofabrik regional diffs every 24 hours while running. Initial indexing can take considerably longer than downloading. `docker logs --tail 20 suomihaku-overpass-finland` shows progress. Do not interpret a starting container as a usable index.

The API binds only to 127.0.0.1:18795, with a dedicated persistent volume, 4 GiB RAM (initial 3 GiB increased during way indexing; total memory+swap capped at 5 GiB) and two CPUs. Stop with `docker compose -f docker-compose.overpass.yml stop`; do not use `down -v`, which deletes the index. No production database or paid infrastructure is used. The initial PBF is retained for independent validation; runtime files stay outside Git in the Docker volume.

Enable `BRAIN_OVERPASS_ENABLED=true` in local configuration only after import verification. The reader additionally requires APP_ENV=local and an authenticated admin. It does not accept a model-supplied URL or Overpass query. Municipality codes and a controlled facility taxonomy compile into bounded queries (12 seconds, 32 MiB query memory, 501 object sentinel, 2 MB response cap). Successful results cache for one hour, maximum 64 selections. Missing or ambiguous boundaries fail closed, not to zero.

Initial categories: hospitals, clinics, schools, libraries, pharmacies, kindergartens, universities, fire stations, police and supermarkets. Unsupported categories retain existing web discovery. Counts are matching mapped objects, not certified unique facilities. Same OSM IDs are deduplicated; node/way/relation representations of one real place may remain. Public/private uses only explicit operator:type tags; all others remain unknown. No inference from names, brand or missing tags. Results include snapshot time, limited examples and explicit truncation. OSM is community context, not official authority. Existing evidence writer/source checks remain active and web evidence may supplement it.

Attribution: © OpenStreetMap contributors, ODbL, https://www.openstreetmap.org/copyright. Keep this dataset separate from official source claims. PBF: https://download.geofabrik.de/europe/finland.html. Container setup: https://github.com/wiktorn/Overpass-API.

## Review gates

- Five safety/source tests and final static/full regression checks pass; see completed review below.
- Local 4B model: 16 varied question/follow-up selections, including unknown-place rejection in en/fi/sv/ru. Early errors included Juva/Jyväskylä and stale place selection; explicit location-reference semantics added. Final results in artifacts/brain-osm-routing-review.json.
- Real import, boundary, query and resource checks completed. Narration remains a failing gate; local browser chat review is not yet ready.
- No merge, hosted deployment or production activation. Local configuration remains disabled until the narration checks pass.


## Completed local review

- Finland index completed on 18 October 2026 after approximately 41 minutes. Regional update synchronization applied through sequence 4943. API reports source base 2026-10-17T20:06:36Z. PBF header timestamp was 2026-10-17T20:20:51Z; these are different source metadata fields, not retrieval time.
- Data volume database: approximately 7.9 GiB, plus retained 737 MiB PBF. Initial import used about 3.4 GiB RAM; restarted idle service measured about 55 MiB resident working memory (filesystem cache excluded). Do not infer production RAM requirements solely from idle memory.
- Twelve actual municipality/category lookups passed: hospitals, libraries and schools in Jyväskylä, Tampere, Helsinki and Espoo. First run queries took 218–829 ms. Restart and repeat query checks passed without reimport.
- Jyväskylä hospital query returned 3 OSM objects, all with unknown operator classification. This is NOT evidence of 3 operating hospitals or of no public/private hospitals. Object examples include Kyllön terveysasema, an unnamed object and Keski-Suomen Sairaala Nova. OSM category tags need to be understood as mapped claims, not verified institutional classifications.
- Default local model routing: 16/16 selections passed in English, Finnish, Swedish and Russian, including typos, city/category changes and rejection of unknown places. One bounded repair is available for missing follow-up categories. The generic resolver uses canonical municipality names/codes and limited typo matching; it never accepts arbitrary QL or URLs.
- Five focused safety/source tests pass. Full suite: 342 passing. Lint and TypeScript checks pass.
- Narration does NOT pass. The 4B model produced a fourth-entry claim for three objects, incorrect Finnish wording and a Russian fallback. The installed 9B comparison still produced a Finnish fallback and slower responses. Neither model was enabled for this pilot; the app default was not changed. No paid AI calls.
- BRAIN_OVERPASS_ENABLED remains unset/off. The integration is present but cannot be called by public users or production. Review scripts and JSON/log evidence are in artifacts/brain-osm-*. No browser UI verification is claimed.

## Setup corrections verified

The container image initially denied its nginx/CGI reader traversal of /db. A startup hook grants traversal only (711), without granting web-user writes. Its Linux LF endings are preserved by .gitattributes. Health now checks for valid Overpass JSON rather than HTTP 200, because Overpass may return error HTML with status 200.

Only municipality areas are generated, via infra/overpass/areas.osm3s. This reduces needless area processing. Future imports preserve Geofabrik's PBF replication sequence before initial synchronization, avoiding the observed redundant full-file scan. This optimization is configured but has not been verified by repeating the expensive full import.

## Remaining before chat review/production

The source-to-answer layer must stop changing missing classification into factual claims and must consistently preserve counts and names in all four languages. Keep the feature disabled until that review passes. Production also needs a hosting/storage decision, operational backup/refresh monitoring, independent unique-site validation if complete counts are desired, and owner approval. Full Overpass is optional: a smaller facility-only spatial store remains a cost alternative.


## Narration correction review — 18 October 2026

Implemented generic changes, with no question-specific answers:
- Removed the unconditional second-language copyedit call: it could change facts after drafting.
- Kept resolved evidence in the writer and removed unrelated historical questions; routing still uses conversation context.
- Removed source URLs/technical object IDs from generation context while preserving citations and metadata for validation/rendering.
- Semantic review sees source-attached statements, not rendered internal citation links (which previously triggered false rejections).
- A nonempty validation issues list rejects a draft even if the model also emits passing flags; retries remain bounded at two.
- Consecutive community-source paragraphs share an authority label, restoring it after official content. Redundant model bold markup no longer renders as escaped asterisks.

Validation: 344 unit tests pass; 20 injected-provider contract checks cover four languages, invalid citations, invented numbers, semantic rejection, contradictory verdicts and call bounds. Typecheck passes. Lint has no errors and two existing generated-file warnings.

Actual local 4B and 9B model trials include hospital counts with unknown ownership, then a city/category change to Tampere libraries with mixed operator tags. Saved-source replay avoids paid AI and search calls. See artifacts/brain-narration-saved-replay.json and the Overpass narration artifacts. The model's own passing verdict is NOT treated as the review outcome.

Quality gate FAILED: Finnish has malformed wording and sometimes equates map entries with hospitals. Swedish can invent that many hospitals are missing from the map, which is stronger than the evidence's unknown coverage. Some larger-model trials fall back or are too slow; a larger model alone did not establish readiness. Numeric/citation checks remain intact, but semantic self-review is not sufficient. No pilot enablement, merge or production change. BRAIN_OVERPASS_ENABLED remains off; existing app settings are unchanged. Browser interaction review remains outstanding.

Next required work: stronger claim-to-evidence validation and a repeatable passing narration evaluation, including unknown versus zero, map entries versus physical sites, and uncertainty versus asserted missing coverage. Do not replace this gate with model self-reported success or weaken source policy.


### Follow-up: concise narration and map architecture
The mapped-data writer now uses a shorter scope policy, localized terminology and language-specific writing guidance. The validation schema has explicit pass/reject alternatives, preventing contradictory flags/issues in conforming structured output. No source restrictions were relaxed. Final eight-case saved-source replay runs in all four languages with local 9B, with model calls recorded for diagnosis. Finnish count wording/grammar still fails independent review; do not infer success from the model verdict. Local Overpass stays disabled. Map integration research is in BRAIN_PLACE_MAPS.md; no paid hosting or map UI has been added.
