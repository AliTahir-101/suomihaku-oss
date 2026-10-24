# Follow-up scope, source selection and useful partial answers — 24 October 2026

## Scope and state

Owner authorized fixes without canned answers or weakened checks, four-language testing within the remaining USD 10 cap, public chat disabled and ingestion paused. During this work the owner also requested useful information instead of empty verification failures and no comparison tables for simple guidance. Changes are local and unmerged; no new production deployment or activation was performed. The previous topic-switch release remains live.

## Changes

- Named-place follow-ups explicitly replace nationwide selection scope. Planner and independent constraint audit retain the requested measure and period; unspecified periods remain latest available, rather than publication/fetch dates. A singleton ranking is rejected before execution and receives the existing bounded repair. A singleton cannot establish a national position; compare remains supported, and explicit unsupported rank questions must not be answered with a singleton winner.
- Named weather evidence no longer declares a leading municipality or supplies winner labels to narration. It describes only the selected places and retains station/year/coverage caveats. Nationwide ranking retains its existing semantics and data checks.
- Prepared hybrid passage retrieval now retains chunk-level lexical as well as semantic rank. Previously a page could be discovered lexically but its selected passages were chosen solely by vector distance. Cross-query fusion now round-robins passages so a later translated query's strongest section cannot be crowded out by the first query's three passages. Original snapshot identities, fingerprints, source-use checks, SQL bounds, source counts and per-source scope verification remain unchanged. Selection also receives bounded page context. No extra model stage or unbounded read was added.
- A confirmed numeric-format false rejection is corrected: the saved source said “three months” while drafts wrote “3 months”. Deterministic small written-time-quantity normalization supports EN/FI/SV/RU, with conservative rejection of compound, signed and decimal fragments. It is notation equivalence, not validation of the actor, condition, deadline applicability or factual correctness; all existing checks remain.
- Guidance-only answers no longer receive the comparison coverage table. Missing/failed guidance still gets plain-language status; mixed/statistical requests retain coverage tables.
- After answer verification fails, the failed model draft stays hidden. Exact passages already accepted by identity/policy/scope checks can be displayed as explicitly partial original-language excerpts. Stale, unchecked, changed or link-only content is not promoted. Citations, fetch dates and applicable attribution remain. Excerpts end at a sentence boundary, avoiding a clipped obligation such as “You must”. No generated facts are inserted into this fallback.

## Validation and limits

664 offline tests pass (644 server, 20 DOM), TypeScript and scoped lint pass. The production query was executed against transaction-local fixture tables: a matching lexical passage survived three nearer semantic distractors, with the existing three-passage bound. Temporary tables were rolled back; permanent data was unchanged. The initial fixture used the wrong tokenizer and failed; after matching the query/index's simple-language token contract, it passed. No application check was weakened to make the fixture pass.

The first frozen local saved-corpus Luna batch (`artifacts/luna-followup-v2`) completed eight executions: one weather follow-up and one spouse-guidance request in each language. All four selected the saved Tampere observation and all four found applicable saved InfoFinland guidance (English/Finnish/Russian spouse page; Swedish family-member page). These are repeated development scenarios, not an independent holdout or a production-Qwen test. Local corpus readers use the existing local embeddings; the prepared production path's SQL/fusion was tested separately with fixtures. The local database does not contain the prepared Qwen generation.

That batch exposed the written-number false rejection and incomplete excerpt tail. Those were corrected before freezing the second candidate. The second batch (`artifacts/luna-followup-v3`) completed four fresh planning checks and eight answer-writing replays from the first batch's preserved evidence:

| Language | Final follow-up plan | Weather narration replay | Spouse guidance replay |
| --- | --- | --- | --- |
| English | Pass: one Tampere comparison, latest | Model-verified prose plus exact table, but retained wording from the earlier replay context still discusses whether Tampere had the fewest days | Labelled source excerpt after two verifier rejections |
| Finnish | Pass: one Tampere comparison, latest | Model-verified prose plus exact table | Labelled source excerpt after two verifier rejections |
| Swedish | Pass: one Tampere comparison, latest | Deterministic checked table fallback; model narration still fails | Labelled source excerpt; draft adds fetch-date numbers as factual prose, correctly rejected by grounding |
| Russian | Pass: one Tampere comparison, latest | Deterministic checked table fallback; model omits required table references | Model-verified partial answer with citations, no guidance comparison table |

All returned weather tables retained the saved Tampere 2025 value and station provenance; values were not inserted into application code. All spouse outputs now contain useful source material rather than just a link, but three are original English excerpts rather than fluent translated answers. Native-speaker and immigration-law review are not certified. Model verification is not independent factual certification.

The final follow-up plans were not freshly executed end-to-end after the second candidate: narration replays deliberately use unchanged evidence and scoped messages from the first run. Do not present these as twelve new independent questions or complete production success. The former weather-to-student switch was covered by the existing regressions, not another paid full conversation in this round. Wider source-selection reliability remains unproven.

Later verifier failures remain important: English/Finnish critiques sometimes contradict the passage or claim complete candidate sentences are incomplete. Raw verdicts and drafts are preserved, not automatically overridden. The Russian answer passed, but this does not validate all four languages. No additional paid tuning is allowed under the remaining allocation. After the final frozen run, a stricter exclusion for hyphenated/signed written-number fragments was added and tested offline; this last restriction was not re-run against Luna. It does not relax any accepted number.

## Budget and controls

Starting conservative task reservation: USD 9.812213. First batch: USD 0.107405; final planning/narration batch: USD 0.077013. Cumulative conservative reservation: **USD 9.996631 / 10**, leaving USD 0.003369. These are worst-case reservations, not provider invoices; no unknown usage was refunded. The comparison suballocation was adjusted only to use the already-authorized remaining task allowance (prior allocation 8,870,000 + sublimit 1,130,000 = unchanged 10,000,000 microUSD). Existing consumed reservations and request counts were preserved. Every billable call reserved durably first; final batch additionally had a 78,000-microUSD ceiling.

No further paid calls were made. Anonymous production chat still returns HTTP 403 with draft status. Ingestion and persona automations remain PAUSED. Corpus, indexes, archives, checkpoints, source timestamps and production settings were preserved. Owner review before merging or deploying this candidate.

## Evidence

- Frozen model inputs, source evidence, outputs and hashes: `artifacts/luna-followup-v2/` and `artifacts/luna-followup-v3/`.
- Offline logs: `artifacts/followup-final-unit.log`, `artifacts/followup-final-types.log`, `artifacts/followup-final-lint.log`.
- SQL regression: `artifacts/validate-prepared-passages.mts`, `artifacts/followup-prepared-sql.log`.
- Previous production failures and release context: [topic-switch review](BRAIN_TOPIC_SWITCH_REVIEW.md).

## Owner-approved release validation — 24 October 2026

The owner explicitly requested merging this candidate to production. Full local lint passed (two pre-existing generated-file warnings), disposable-database integration passed, dependency audit reported zero vulnerabilities, and the Linux OpenNext Worker build passed. Existing 664 offline tests, TypeScript and prepared-query regression evidence remain applicable. Documentation checks passed for 170 files. GitHub Actions remains disabled due to its allowance; no absent run is counted as a pass.

Release proceeds through dev to main with public chat disabled, ingestion/persona automations paused and no additional paid model calls. Source corpus, Qwen generation, preparation, checkpoints and archives are unchanged. The language-quality limitations above remain; deployment is for private owner testing.
