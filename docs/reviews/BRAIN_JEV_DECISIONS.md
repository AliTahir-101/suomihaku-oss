# Jev decision integration — private review, 24 October 2026

## Outcome
Implemented an opt-in dependency-injected Jev 1.14 decision adapter and three narrow LLM replacements. Default application behavior and public chat are unchanged. The owner funded Neon and authorized live testing. Both 32-case decision comparisons and the private 24-turn combined backend review are complete. The focused eight-turn employment follow-up regression is also complete; revised accounting works, while combined answer quality still fails the review gate. No accuracy or release claim follows from the small decision comparison.

## Selected uses
| Step | Implementation | Why this is bounded |
| --- | --- | --- |
| Select source pages | decision-selection.ts, preparedCorpus and savedSourceHits | Chooses one complete set of zero, one or two retrieved page IDs in a single request; never fetches a URL or approves evidence. Selecting pairs together avoids independent votes picking redundant translations. |
| Rank by count, absolute growth or percentage growth | analytical-options.ts, criteria planner and tool agent | Replaces the independent ordering classifier. Adding a percentage column does not silently change sort order. Follow-ups can retain the previous ordering. |
| Prefer higher/lower values | preference-order.ts and tool agent | Uses reviewed units and metric meaning; handles retain/clarify without choosing facts, places or SQL. |

Measure identification, whole-plan construction, request-context extraction, source-audience/scope verification and final answer checking still use their current paths. They combine free-text extraction or several dependent judgments; replacing them wholesale with a single choice would remove information or checks. The observed missing migration capability and mean-rent ambiguity still need separate catalogue/context fixes. Jev cannot choose an option that the catalogue omitted. Tool routing can be a later experiment after an evaluated typed action contract; it is not included here.

No hardcoded factual answers, persona matching or expected values were added to application code. Test snippets are synthetic and never enter the saved corpus.

## Boundaries and behavior
- Pinned model typesafeai-jev-1-14-0 on POST /typesafe/v1/systemone, native fetch; no added dependencies.
- Adapter requires APP_ENV=local and BRAIN_DECISION_PROVIDER=neon-jev plus a server-only Neon branch origin/token. Callers explicitly inject a DecisionModel; setting a variable alone does not activate public chat.
- PreparedProviders.decide threads the same adapter into preparedCorpus and planCriteria. answerWithTools accepts it for ranking/preference. savedSourceHits accepts it for page selection only.
- Each request has one choice question, 24,000-byte input limit, bounded response and an eight-second subdeadline within the caller deadline. No automatic Jev retry.
- Model identity, request-bound option IDs, finite probabilities, distribution, winner and token usage are checked.
- Conservative review thresholds: confidence and winning probability >=0.8, margin >=0.25. These are provisional routing settings, not calibrated guarantees. Low confidence, provider failure or malformed responses return to the existing LLM once. Parent cancellation and durable budget rejection propagate.
- Existing source-use, audience, passage identity, fingerprint, scope, query privacy, catalogue, numerical, SQL and semantic-audit checks remain enforced after selection.
- GLM remains planner/narrator; Qwen embeddings and all saved corpus, PTV, statistical preparation and archives are unchanged. No ingestion, migration, activation, merge or deployment.

## Initial billing/access verification (before owner funding)
Read-only Neon checks confirmed the existing organization is Launch, the production-branch Gateway is enabled, and the authenticated /typesafe/v1/models endpoint lists Jev 1.14 and OpenJev. A scoped ai_gateway:invoke-only review credential was created; no database/storage scope, no credential printed or written to the repository.

The first budget-reserved inference returned HTTP 403. The runner stopped before any baseline GLM inference. One separately reserved minimal diagnostic identified the exact response: unavailable_reason=credits_required, "AI Gateway credits required. Add credits to continue." No credits were purchased or plan upgraded. A paid database plan is not a prepaid inference balance.

The review runner reserves against the existing durable production-review ledger, sharing its advisory lock and USD 3 ceiling within the USD 10 task allocation; no independent spending bucket. Jev reservation uses the published USD 0.042/million input-token price, a byte-based upper bound plus overhead/margin. The original runner also had a USD 0.40 run ceiling and 64 total provider calls, including comparison calls; the later owner direction separates Jev from the generative-call allowance while preserving dollar controls. Reservations are not invoices.
- Two diagnostic reservations: USD 0.000257 total.
- Shared review reserved: USD 0.763723.
- Bulk reserved: USD 2.935221.
- Combined reserved: USD 3.698944 (USD 4.698944 including existing USD 1 prior-work allowance).
- Neon requires a minimum USD 5 credit top-up, separately from plan subscription. Funding has not been changed.

## Verification
- 76 focused tests pass: adapter contracts, cancellation, shared-budget refusal before HTTP, bounded fallback, ranking/preference retention, source-set bounds, unchanged audience rejection, catalogue/semantic constraints, saved-source integrity and prepared context.
- Includes 32 localized input/fallback contract cases (8 semantic cases translated into EN/FI/SV/RU). These use injected decisions and **do not** measure live model accuracy.
- TypeScript without emit and scoped ESLint pass.
- Full public-app end-to-end behavior, Jev latency/cost savings, confidence calibration, answer accuracy and native fluency are not verified.

## Review artifacts and continuation
artifacts/jev-review-v1 contains the original frozen hashes, en-0.attempt and blocked.json. No completed model-comparison cases exist; no failed network request is scored as a wrong semantic answer. The diagnostic access receipt is saved beside it.

The funded historical runner used a NEW artifacts/jev-review-v2 directory; the final documentation-based revision defaults to artifacts/jev-review-v3. Do not overwrite/restart v1 or call its hashes the revised candidate. The runner takes the scoped credential through hidden input, holds the shared model-job advisory lock, checks five-GiB disk reserve, writes an attempt marker and per-case result, and freezes suite/code hashes before calls. Interrupted cases require review, never automatic replay. It does not fetch external source pages or write corpus/index data.

The funded run is preserved as artifacts/jev-review-v2. Review actual choices, confident errors, ambiguity/follow-up handling, fallback rate, median/p95 effective latency including fallback and total cost. A returned answer or model confidence is not factual certification. Use a separately reserved unseen multilingual set and real saved-corpus candidate traces before promoting any replacement. No automatic public activation.

## Primary sources checked 24 October 2026
- [Neon Decisions API](https://neon.com/docs/ai-gateway/decisions)
- [Neon Gateway availability and funding requirement](https://neon.com/docs/ai-gateway/overview)
- [Neon live model catalogue](https://neon.com/models.json)
- [TypeSafe System One contract](https://docs.typesafe.ai/api/system-one)


## Funded decision comparison — 24 October 2026

Owner confirmed credits were added. Completed all 32 localized cases (eight semantic cases translated into EN/FI/SV/RU), 64 reserved provider calls. Exact source and suite hashes plus source copies are preserved in artifacts/jev-review-v2/freeze.json and frozen-candidate/.

Both the paired GLM baseline and the effective Jev-with-fallback result matched 32/32 expected choices. Jev directly accepted 13 choices, all matching expectations; 19 fell back. This is narrow decision behavior on a small diagnostic fixture, not answer accuracy, confidence calibration or an independent deployment holdout. Rejected raw choices/probabilities were not retained, so those cases cannot be called Jev wrong answers.

| Purpose | Direct Jev choices / cases | GLM baseline reservation | Simulated effective reservation |
| --- | ---: | ---: | ---: |
| Ranking order | 9/16 | USD 0.015150 | USD 0.008926 |
| Higher/lower preference | 0/8 | USD 0.007635 | USD 0.008804 |
| Synthetic source selection | 4/8 | USD 0.008716 | USD 0.006242 |
| Total | 13/32 | USD 0.031501 | USD 0.023972 |

Per-language effective matches: EN/FI/SV/RU 8/8 each; fallbacks 5/4/5/5. The paired comparison actually reserved USD 0.036845 because it also runs GLM for accepted Jev cases. Effective reservations above simulate using GLM only after abstention; they are conservative budget accounting, not billed cost. Estimated reduction is 23.9% overall on this fixture, 41.1% for ranking, 28.4% for synthetic source selection. Preference adds 15.3% and has no demonstrated benefit.

Median baseline/effective latency: 1,375/1,071 ms; p95: 22,120/12,103 ms. Effective latency includes the measured Jev attempt plus the paired GLM call on fallback. Calls run sequentially with Jev first, with no randomized repetitions; provider variance and ordering can affect these small-sample numbers. Source selection total latency actually increased (20,450 to 21,523 ms); preference also increased. Do not advertise universal speed or accuracy gains.

## Full backend review — completed, candidate not ready

scripts/brain-jev-combined-review.ts executes the existing six semantic question/follow-up turns in four languages (24 localized executions), covering production statistics, saved web/PTV hybrid retrieval, source scope and checked narration. This suite was already used in the earlier GLM review: it is a repeated diagnostic, not an unseen validation set or a causal A/B result.

The new output directory is artifacts/qwen-bulk/production-qwen-v2-20261023/combined-jev-review-v1/. Frozen source/suite copies and hashes are preserved before review. A private injected Jev provider uses real GLM fallback; no application settings are changed. The production session is explicitly read-only. The shared durable review ledger, model-job lock, USD 0.60 run ceiling, 12-attempt/180-second turn limits and five-GiB disk reserve remain enforced. Attempts are immutable; interruption does not silently rebill a turn. Existing corpus generations, preparation, indexes, archives and dates remain unchanged.

Public app/browser end-to-end validation remains outside this private runner: the combined production reader and Jev are not activated in the public HTTP route. Ingestion/persona automations were rechecked PAUSED; production configuration remains AI_MODE=disabled.


## Additional owner direction and official documentation review

During the full backend run, the owner explicitly asked that Jev not consume the existing generative-model call allowance, and asked us to apply official best practices. The old run must remain a frozen historical result; new accounting is evaluated under a new run ID. Jev has no separate count cap in the revised per-turn accounting. It still reserves every request against the durable shared dollar budget and obeys cancellation, input/response bounds and deadlines. Cloudflare chat/query calls keep their existing allowance.

The official sources below were checked on 24 October. General platform guidance is not evidence that a pattern is accurate on our corpus:

- [Choice](https://docs.typesafe.ai/primitives/choice): option names and descriptions must distinguish alternatives; retain an explicit uncertain/no-match outcome. The implemented and tested correction asks for the resolved ordering and merges unchanged preference into that ordering, eliminating overlap between “retain” and an already-selected direction. GLM fallback still uses its existing contract.
- [Confidence](https://docs.typesafe.ai/confidence): confidence is derived from the returned distribution, not a guarantee of correctness. Keep the conservative thresholds unchanged and record validated option probabilities for both accepted and abstained choices, so future calibration can use evidence instead of guesses.
- [State](https://docs.typesafe.ai/concepts/state): use named fields and separate input content from instructions. Preserve the original-language request and reviewed metric meaning; do not add a paid translation pass solely for Jev. The docs warn that non-English quality needs separate evaluation.
- [Parallel questions](https://docs.typesafe.ai/patterns/fan-out): related independent questions can share a request. Our current ordering and source steps receive different state at different times, so batching them together would not remove a dependency. Do not pretend questions can see one another's answers.
- [RAG passage classification](https://docs.typesafe.ai/cookbooks/classifying_rag_passages) and [Noul](https://docs.typesafe.ai/primitives/noul): the most relevant next source experiment is per-passage relevance/evidence/conflict classification, batched for the same query/passage context, with deterministic selection after scoring. That is a separately testable replacement for the current combinatorial page-set Choice, not permission to remove the independent scope, source-use or final grounding checks. It is not implemented or promoted in this bounded correction.
- [Known model limitations](https://docs.typesafe.ai/model-jaggedness/jev-1.13): the document specifically concerns 1.13, so it does not establish 1.14 failure rates. Its design advice—precise conditions, focused state, option-order testing and arithmetic in code—is relevant evaluation guidance. SQL, calculations, dates, permissions and corpus integrity remain deterministic.

The repeated decision fixture is a development regression, not independent calibration. No lowering of acceptance thresholds, source checks or evidence requirements is authorized or necessary. The public route remains disabled.


## Actual full backend outcomes

All 24 executions completed on the original frozen candidate, with USD 0.387124 reserved. Three answers were narrated and still require factual/fluency review; seven used checked fallback, eleven errored, one unnecessarily clarified and two found no usable evidence/capability. Twelve plans passed validation; nine retrieved both statistical and textual evidence. These are outcomes, not accuracy scores.

| Language | Narrated, needs review | Fallback | Error | Clarify | No evidence |
| --- | ---: | ---: | ---: | ---: | ---: |
| English | 1 | 2 | 3 | 0 | 0 |
| Finnish | 1 | 2 | 2 | 1 | 0 |
| Swedish | 1 | 1 | 3 | 0 | 1 |
| Russian | 0 | 2 | 3 | 0 | 1 |

Real-corpus Jev selection ran nine times: one accepted, seven uncertain and one HTTP 502 with bounded GLM fallback. The accepted Finnish Helsinki employment-service page passed the separate scope check, but narration still fell back. Median turn duration was 29.6 seconds, maximum 93.7 seconds. This repeated diagnostic is not a causal A/B benchmark.

Actual answer review found:
- Initial EN/FI/SV rent answers combined verified Helsinki two-room rent (20.37 EUR/m²/month, 2026 Q2) with saved Espoo housing guidance. Missing Espoo statistics were disclosed in prose, but a partial=false coverage field understated that caveat. Numeral emphasis also split period/provider names; Finnish phrasing needs native review.
- English rent follow-up selected duplicate-language pages; generated extra provider claims outside its selected passage, which the unchanged checker rejected. The fallback also hid available statistical evidence. Finnish unnecessarily asked mean versus median; Swedish/Russian follow-ups failed context anchoring.
- Employment planning lost place scope or used a statistical operation for a guidance need. Two turns hit the old shared call limit before narration. Their revised accounting is tested separately.
- All eight migration turns failed to deliver the requested table. Catalogue shortlisting omitted the available migration capability. Jev cannot repair a missing candidate.

Six errors were CRITERIA_PLAN, three REQUEST_CONTEXT_ANCHOR, one INCOMPLETE_OUTPUT and one REVIEW_ERROR_DETAILS_WITHHELD. Preserve raw artifacts for diagnosis; do not convert refusals into successful answers or label these all retrieval/database errors.

## Documentation-based decision regression v3

Exact tested sources and suite are archived under artifacts/jev-review-v3/frozen-candidate with freeze.json. All 32 localized cases completed: eight semantic cases in four languages, on an already seen development fixture. Effective expected-choice matches remained 32/32; direct Jev matches increased from 13 to 24, with eight checked GLM fallbacks. No accepted wrong choice occurred in this small fixture; that is not calibrated production accuracy.

| Purpose | Direct / total | Baseline reservation | Simulated effective reservation |
| --- | ---: | ---: | ---: |
| Ranking | 15/16 | USD 0.015150 | USD 0.003451 |
| Higher/lower preference | 4/8 | USD 0.007635 | USD 0.005149 |
| Synthetic source selection | 5/8 | USD 0.008716 | USD 0.005153 |
| Total | 24/32 | USD 0.031501 | USD 0.013753 |

EN/FI/SV/RU each matched 8/8 after fallback; fallback counts were 2/2/1/3. Source selection code did not change, so its variation is not attributable to the ordering fix. The comparison itself reserved USD 0.037221 for both providers. The simulated effective reservation is 56.3% below the paired GLM baseline, not an invoice or demonstrated whole-chat saving. Median baseline/effective latency was 1,394/369 ms and p95 20,446/3,187 ms; sequential order, reused baseline fallback and no randomized repetitions limit interpretation.

Sixty focused tests, TypeScript and scoped lint pass after the correction. Tests cover unchanged source checks, validated probability diagnostics, resolved ordering, cancellation and separate call accounting: 100 decision attempts do not consume twelve allowed chat/query calls, while the thirteenth chat/query attempt is rejected. Every actual Jev request still requires durable monetary reservation. No confidence threshold was reduced.


## Focused revised accounting: completed, 8/8 executions

Artifacts: artifacts/qwen-bulk/production-qwen-v2-20261023/combined-jev-review-v2-employment-guidance. Two semantic employment turns (question and city-changing follow-up), translated into EN/FI/SV/RU, repeat seen diagnostic cases; these are not eight independent questions. All 22 source/suite files match their pre-run hashes and archived copies. No mid-run edits or duplicate jobs occurred.

| Language | Outcomes |
| --- | --- |
| English | Two checked fallbacks |
| Finnish | Two CRITERIA_PLAN errors |
| Swedish | One fallback; one partial narrated answer needing review |
| Russian | One fallback; one REVIEW_ERROR_DETAILS_WITHHELD |

There were 76 total attempts: 71 chat/query plus five Jev calls. All five Jev choices abstained and invoked the existing fallback. English and Russian initial turns each made twelve counted calls plus a separate Jev request without the previous shared-limit rejection. No numeric Jev call allowance was imposed; dollar reservations, cancellation and deadlines remain mandatory. USD 0.197846 was reserved for this run.

The English initial answer reached the final checker, which rejected an additional service-language assertion absent from its selected passage. Finnish first-turn audit dropped the requested guidance; its follow-up generated a guidance query rejected by the unchanged WEB_QUERY contract. The Swedish follow-up retained Helsinki and the 2024 rates but lacked usable guidance after the scope checker rejected employer-focused material; its partial answer included the English word “evidence” and needs fluency review. Russian initial narration fell back; its follow-up failed after an inconsistent audit and a withheld error. Do not assign a precise provider/network cause absent diagnostics. These are not solved by changing a count allowance, and no fallback is scored as a successful answer.

## Final state and recommendation

Read-only final-state-verification.json at 2026-10-24T01:53:36Z confirms the Qwen generation remains indexed and inactive: 150,288 web chunk vectors, 94,934 PTV chunk vectors and 45 method vectors (245,267 total); 19,604 web pages and 40,702 PTV descriptions. Catalogue, source decisions, entities and provenance are retained. No activation or ingestion resume occurred. Both ingestion/persona automations remain PAUSED; public production configuration remains AI_MODE=disabled. Five-GiB reserve is preserved (approximately 11.04 GB free at final checks).

Durable reservations are USD 1.422759 review plus USD 2.935221 bulk = USD 4.357980; including the existing USD 1 prior-work allowance gives USD 5.357980, below USD 10. These are conservative reservations, not billed provider totals. Existing tighter run/sub-budget ceilings remain. Documentation checks cover 161 Markdown files and pass; 60 focused tests, TypeScript and scoped lint pass. Existing previous archives are untouched.

Recommend retaining this opt-in private candidate for review: ranking is the strongest demonstrated Jev use; directional preference is promising but still frequently falls back. Real corpus source selection has not demonstrated a saving (five of five uncertain in the focused replay). Before promoting that use, evaluate the official per-passage Noul pattern on a new frozen, independently reviewed multilingual fixture, including redundancy, actor/scope mismatch, contradictions and prompt injection. Preserve the separate source and final-answer checks. Catalogue omissions, follow-up planning and narration remain separate blockers. Do not merge, deploy or enable public chat based on narrow decision scores. No further paid run is left active.
