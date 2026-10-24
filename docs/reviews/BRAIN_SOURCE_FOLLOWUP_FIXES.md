# Source scope and follow-up fixes — local review

23 October 2026. Owner authorized a new phase after the previous bounded cycle: fix source matching and follow-ups, keep checks, local models only, ingestion paused, review before merge.

## Confirmed causes and changes under evaluation

- Scope verification picked one supporting passage but returned the original page hit with **all** passages, including rejected/unreviewed sections. It also checked a 1,500-byte preview but handed off the full chunk. The reader now carries only the approved bounded passage into narration, preserving URL/fingerprint/fetch dates. This intentionally may produce a partial answer when other sections were not verified.
- Actor validation treated employee and unemployed instructions as the same broad individual audience. Scope instructions now explicitly consider circumstances. Narration receives bounded user context and a separate mandatory role-preservation verdict (actor, recipient and condition). This is still model-assisted validation, not specialist certification.
- Elliptical statistic changes inherited only the prior capability. General multilingual statistic qualifiers now resolve within an established catalogue family; bare qualifiers cannot invent a family. Swedish sunshine-hour terminology is included. Both planner and auditor receive the current measure candidates, with chronological replacement rules. No factual answer templates or query matching.

## Validation plan and evidence

40 focused regression tests, TypeScript and scoped lint pass. New serial development run: `source-followup-v1-development`, 32 localized executions using the former holdout as **seen development evidence**. Code/suite/scorer identity and actual output preserved in the run directory. No candidate edits during a live run.

Three fresh whole conversations (housing changes, temperature changes, employer/employee guidance), six semantic turns translated into four languages, reserve **24 new validation executions**. Do not tune from reserved results or describe intent as factual accuracy. Review real answers, source passages, coverage and actor fidelity before concluding.

Ingestion and evaluation automations remain PAUSED. This foreground evaluation uses only local Ollama and saved read-only paths. Corpus/index/archive data, source dates and existing chat settings are preserved. Criteria prototype flag remains unset. No criteria chaining, external fetching, paid models, merges or production changes.

## Development correction

V1 intentionally stopped after 10/32 saved turns (7 intent matches, three planning errors), not a completed run. Source-scope fix remains. Auditing still rejected correctly changed rent measures in EN/FI/RU. The next candidate requires the verifier to explicitly resolve the current task and unchanged inherited constraints **before** committing a verdict; all semantic fields remain audited. Named weather comparison also no longer demands a ranking preference: the existing reader receives a stable sort order, while genuine rankings still require direction. Original v1 candidate and results are preserved; use a new run ID.

## Final bounded development candidate

V2 intentionally stopped at 15 saved turns, with 14 intent matches and one planning error; this is incomplete, not a full-suite score. Its exact candidate and partial outputs remain archived. EN/SV/RU rent-switch follow-ups now match. The remaining FI rent case included overlapping per-place and aggregate criteria, then a misleading repair. V3 rejects such overlap structurally before semantic audit and supplies bounded repair feedback preserving the current measure. Scope-approved page versions now fail closed if their fingerprint changes; they cannot fall back to all page text.

V3 has 66 focused tests plus nine evidence-rendering tests passing; type checking and scoped lint pass. Running all 32 development turns before frozen validation. No further open-ended tuning; any remaining quality gaps will be reported explicitly. Reserved validation remains 24 unseen localized turns. No candidate/suite/scorer edits while running.

## Deterministic comparison normalization

V3 stopped at 13 saved turns (partial, not a completed evaluation). The new overlap check worked, but the model repeated the same rejected comparison. An additional bounded correction replaces that model-dependent cleanup with deterministic canonicalization: identical numerical comparison contracts merge their named places, preserving different measures/periods/details/orders and preventing changed global row limits. Strict raw validation, semantic audit and source checks still apply. This is a general execution-equivalence rule, never a question/persona match. V4 is archived and running 32 development turns; the reserved 24 turns remain untouched. 67 focused tests plus nine renderer tests, typecheck and scoped lint pass.

Local model metadata was inspected read-only: the displayed bare template is accompanied by native `RENDERER qwen3.5` / `PARSER qwen3.5`; no model-template defect was established and no runtime configuration was changed.

## Final context boundary and probe results

The attempts above are preserved incomplete experiments, not final scores. V4 stopped at 11 saved turns. Scope-widening comparison merging was **replaced**: canonicalization now removes only calls already covered by existing calls with identical execution options; it never creates a wider query. This preserves period selection, limits and coverage accounting.

The root follow-up problem persisted despite correct natural-language interpretation inside a single verifier call. Final design resolves current intent separately, without seeing the proposed plan, and requires exact earlier-user-message quotes for each retained constraint. The semantic verifier sees the original newest request and this anchored context, rather than conflicting obsolete requirements. It reports concrete mismatches; code requires an empty list. A code-computed coverage summary helps it understand multiple per-place reads without changing any read or source check. All semantic fields, source-use, numerical, fingerprint and scope checks remain mandatory.

Focused local planning probes: FI/SV/RU rent changes succeeded after context separation; EN succeeded after explicit semantic coverage was added. These are **seen regression probes**, not independent validation or factual accuracy. Full development is next, with benefit-context cases first; the reserved 24 turns remain untouched. No source data, model settings or chat flags changed.

## Typed semantic agreement candidate

The context development experiment stopped at nine completed turns (5 intent matches, 4 planning errors); it is not a full suite. Free-form critique still invented contradictions, including for public guidance. The replacement independently extracts typed constraints without seeing the proposed plan. Code compares executable measure/place/year/detail/operation/order/temporal fields; separate and combined per-place reads agree only when coverage matches. Multiple guidance requirements retain their count. Original source relevance, numerical and narration checks remain separate and mandatory. This same-model independent extraction is not independent factual certification.

A four-language planning probe rejected all four rent follow-ups because the independent parser omitted retained room counts. The final candidate supplies original bounded user history to that parser, alongside exact anchored context, and describes the room-count field explicitly. No expected figures, user-question patterns or factual answers are added. The final full development run will measure remaining failures without further tuning. 82 focused tests, typecheck and lint passed before this final context-input correction; rerun affected tests before starting.

## Corrected empty-place schema

The agreement run stopped after all eight guidance turns failed before retrieval. A separate serial diagnostic captured the exact model output: the schema offered NONE as a municipality even when no municipality was mentioned; the independent parser selected that invalid code. This is a structured-output contract defect, not evidence that sources are unavailable. The schema now permits only an empty list when there are no municipality candidates, with uniqueness and candidate-count bounds otherwise. Strict municipality validation remains. The full candidate is archived as source-followup-schema-final-development; 83 focused regressions including the new schema regression pass, with typecheck.

Owner clarified that omitted municipality generally means Finland-wide. Empty areas are valid for national guidance and supported nationwide capabilities; named-only measures continue to request a place rather than fabricate a national aggregate. No arbitrary city selection or synthetic totals were introduced.

## Requirement-first format and final validation scope

The schema development run stopped at 16 saved turns: the eight guidance turns reached 6 intent matches but all eight rent turns failed independent extraction of the room count. It remains an incomplete experiment, with its exact candidate preserved. Typed extraction now describes each requested need before encoding the fields. A four-language planning probe accepted EN/SV/RU and rejected FI; EN still emitted a prose room label that the compiler could not execute. The generated detail field is now restricted to the existing reader codes (empty, 1, 2, 3), with unsupported requests explicitly unmapped rather than approximated. No answers or expected source figures are encoded.

Final validation is focused on both changed behaviors: 16 development executions (the full benefit-context and rent-switch conversations in all four languages), followed by the already reserved 24 executions including new housing, weather and parental-allowance conversations. The other 16 development weather executions are not claimed as rerun on the final candidate; new temperature validation remains reserved. Original full-suite and partial experiments stay available. This is targeted regression plus held-out validation, not hundreds of new independent questions. Remaining quality failures will be reported for owner review.

## Completed development / frozen validation

source-followup-bounded-development completed all 16 unique selected turns: 14 intent matches (EN/FI/RU 4/4, SV 2/4), seven of eight follow-ups matching. The identical 16 prior questions yielded seven intent matches and zero matching follow-ups. This is seen regression evidence, not factual accuracy. Both remaining planning failures are WEB_QUERY: Swedish output was placed in finnishQuery and retained colon syntax after repair. Checks were not relaxed to accept it. Median turn time 41.2 seconds, range 18.0–86.8 seconds.

Actual source review still found an unsupported “typically” qualifier for employer application, an analogous Russian generalization and timing/terminology drift, irrelevant self-employed benefit details, and withheld narration. The passage leak is structurally fixed; model entailment and fluency remain fallible. Rent tables retained missing-reader coverage and 3+ room labels. These limitations prevent a blanket answer-quality or release-readiness claim.

Frozen exact source/suite and candidate files verified in source-followup-bounded-development/freeze.json before source-followup-frozen-holdout starts 24 reserved turns. No changes from these reserved outcomes. Read-only integrity check at 11:20 UTC: 19,604 pages and 150,288 chunks, HNSW index valid/ready. Ingestion and its automation remain paused.

## Final review

The focused final development and reserved validation are complete. See BRAIN_SOURCE_FOLLOWUP_REVIEW.md for the consolidated outcome and limitations. Raw reserved result: 18/24 expected-field matches, 9/12 follow-ups, four planning errors, three read timeouts. Actual perspective/grounding defects remain; no merge recommended. No tuning from reserved results. Automations remain paused and local work stops for owner review.
