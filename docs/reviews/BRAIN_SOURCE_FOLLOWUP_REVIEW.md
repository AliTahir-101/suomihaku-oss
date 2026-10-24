# Source matching and follow-ups: local review

23 October 2026. Branch `codex/brain-foundation`, HEAD `2fe4de7`; changes remain local and uncommitted. **The bounded test cycle is complete; I recommend holding the merge.** The passage-leak defect is fixed and repeated follow-up planning improved, but source perspective, narration and retrieval reliability are not resolved fully.

## Implemented changes

- A page approved for one supporting passage previously carried all retrieved passages into narration, including unapproved sections. Only the approved bounded passage now travels forward. The exact preview checked is the text supplied to narration; unchecked tails are not restored.
- A selected saved-page version must still match its fingerprint when read. A mismatch fails closed rather than falling back to the whole page. Original fetch dates and last-good snapshot availability remain intact.
- Follow-up context is resolved separately, with exact quotes anchoring retained constraints to prior user messages. The newest question remains authoritative. A second extraction describes each requested need before its typed constraints; code compares executable fields against the proposed plan. The verifier does not see that draft. This is still the same local model, not independent factual certification.
- Catalogue-based qualifiers resolve within an established measure family. The output schema no longer offers an invalid `NONE` municipality, and housing details use the existing reader codes. Unsupported requests must not be approximated. Redundant identical comparisons can be removed without widening a read or changing its period/limit.
- Narration receives relevant question context and must pass an additional actor/recipient/condition check. Live testing shows that this model check remains fallible.

No factual answer templates, persona/question matching or expected figures were added to application code. Typed SQL contracts, source-use, relevance, scope, numerical, fingerprint, privacy and deadline checks remain enforced. No deadline was increased to get a pass.

## Geographic scope

No location in the question **or relevant conversation** generally means Finland-wide guidance or a supported nationwide data operation. An earlier city carries into a follow-up unless replaced. A measure available only for named municipalities should request a place; it must not choose one or invent a national aggregate. An unresolved/ambiguous location must not be assumed to mean nationwide. The empty-list schema correction supports valid national requests; comprehensive ambiguous-place reliability is not established by this small test suite.

## Validation and its limits

83 focused regression tests pass (74 source/planning tests plus nine rendering tests), TypeScript passes and scoped lint passes. Local model: `qwen3.5:9b-q4_K_M`, with local embeddings and saved read-only sources. No external fetching or hosted inference.

The final candidate ran 16 selected development executions and 24 reserved executions, across Finnish, Swedish, English and Russian. These are **10 semantic turns in five conversations translated into four languages**, not 40 independent questions. Earlier partial experiments and planning probes remain archived and are not presented as complete suite runs. The final development selection covered all benefit-context and rent-switch cases; the other 16 development weather executions were not rerun on this final candidate. Reserved validation included a new weather conversation.

| Language | Development expected-field matches | Reserved expected-field matches |
| --- | ---: | ---: |
| English | 4/4 | 5/6 |
| Finnish | 4/4 | 4/6 |
| Swedish | 2/4 | 4/6 |
| Russian | 4/4 | 5/6 |
| Total | 14/16 | 18/24 |

On the same 16 previously seen questions, the earlier candidate matched 7/16 fields and 0/8 follow-ups; this candidate matched 14/16 and 7/8. Reserved follow-up field matches were 9/12. Development median latency was 41.2 seconds; reserved median 30.9 seconds. These are limited regression measures, **not answer accuracy**.

By conversation: development benefit-context 6/8, rent-switch 8/8; reserved housing 7/8, weather 4/8, parental allowance 7/8. The scorer has a known blind spot: it does not include operation among its expected fields. It marked the Finnish reserved housing follow-up as matching even though both interpretations incorrectly chose `rank`, which the compiler rejected as unsupported. Scores above preserve the frozen scorer; they are not retroactively adjusted to look better.

Only 10 of 24 reserved turns produced responses with cited sources, including withheld-narration fallbacks and deterministic tables. The presence of a citation is not a successful or complete answer. Specialist factual review and native-speaker fluency review remain outstanding.

## Actual failures and examples

- **Role/perspective failure:** the reserved English employer question selected an employee-addressed parental-allowance passage, then told the employer to check with “your employer”. Source and narration model checks accepted it. The passage carries some relevant facts about employer applications, but the response does not preserve who the user is. See `reserved-parent-conversation-en-0`.
- **Conditions and action targets:** development English/Russian sickness guidance generalized employer submission beyond the selected passage. Russian wording also drifted from paid benefit days toward time since payment began. In reserved Finnish employer guidance, calculator-entry instructions were presented as application instructions and a payment condition was shortened. These are grounding concerns, not certified factual answers.
- **Query validation:** both Swedish development guidance turns failed `WEB_QUERY`; Swedish prose, including colon syntax, was emitted in the Finnish rewrite. Reserved Swedish weather cases also produced invalid guidance queries. Checks were not relaxed to accept them.
- **Context and operation:** the Russian reserved housing follow-up failed exact context anchoring. The Finnish housing follow-up selected an unsupported ranking operation for a simple lookup. The Finnish parental follow-up failed planning.
- **Measure selection:** explicit highest-temperature questions in English/Finnish unnecessarily asked which temperature measure was intended. Successful minimum-temperature plans returned no matching evidence for 2022. That does not establish that official historical data is unavailable; it describes this saved reader result.
- **Retrieval reliability:** three reserved parental turns had timeout-classified reads (English follow-up and both Swedish turns). The executor record does not retain the precise failing stage, so this review does not claim a proven database/model-stage diagnosis or universal reliability.
- **Coverage and narration:** rent follow-ups changed measure, room code, place and year correctly in several languages, but the repeated Espoo/Vantaa request returned evidence only for Vantaa and the available room group was 3+. The new Helsinki/Lahti request returned 2025Q4 figures, explicitly labelled as a quarter. Narration often fell back to the underlying table or source links. Coverage rows still omit place names and can look duplicated. These are not complete answers to every request.

The source-passage leak is closed structurally. **Source matching as a whole is not yet reliable**, because an automated scope/role judgement can still be wrong. Preserving that failure in held-out evidence is preferable to tuning on it and claiming independent validation afterward.

## Frozen evidence and preserved state

- Exact candidate, manifest and review diff: `artifacts/persona-review/source-followup-bounded-development/` (`candidate`, `candidate-snapshot.json`, `phase-changes.patch`, `freeze.json`).
- Reserved outputs: `artifacts/persona-review/source-followup-frozen-holdout/` (`manifest.json`, `summary.json`, `results.jsonl`, `review-metrics.json`).
- Code and suite digests match their pre-holdout freeze. No application, suite or scorer changes were made from reserved outcomes.
- Read-only integrity check at 11:20 UTC: 19,604 saved web pages and 150,288 chunks; retrieval index valid and ready. Corpus/index/archive data and source dates preserved. No new export was needed because ingestion stayed paused.
- Both ingestion and evaluation automations remain PAUSED. No evaluator/importer remains active. Existing chat settings are unchanged; the criteria prototype flag remains unset. This was direct local planner/reader/narrator validation, not a claim that the opt-in prototype was enabled in the app UI.
- No production import, merge, deployment, paid model, new domain, scraping or browser allowance consumption. The eight-hour browser cap and five-GiB disk reserve remain unchanged; about 13.0 GiB free at handoff.

Stop here for owner review. Further work should address the recorded role/perspective failures, query-language validation, anchor/operation selection and precise retrieval diagnostics, with new unseen validation conversations. The reserved set above is now seen evidence and must not be reused as independent proof after further tuning.
