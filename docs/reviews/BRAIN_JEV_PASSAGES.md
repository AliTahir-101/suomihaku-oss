# Jev batched passage review — 24 October 2026

## Scope

Owner authorized batched Jev passage relevance, all four languages, unchanged source checks, paused ingestion and the existing USD 10 task cap. This is an opt-in private review implementation; no public route, deployment, corpus rewrite or model change. GLM remains the planner, fallback selector and narrator; Qwen remains the embedding model. Public enablement requires owner review.

## Implementation

Each request carries one original query/passage pair and four independent Noul questions: relevance to the requested actor/place/action, substantive evidence, contradiction of an explicit query premise, and instruction injection. Named context preserves the newest question and relevant prior questions. Four questions share the same request; evidence from another passage cannot fill a gap in this one.

The adapter pins Jev 1.14, checks the exact answer keys, response types, finite probabilities, model identity and usage. Each call requires a durable reservation before HTTP, shares the existing review ledger, respects parent cancellation, a 24,000-byte request bound, bounded response and eight-second subdeadline, and never retries automatically. Jev does not consume the chat/query call allowance. Network/malformed responses abstain; money rejection propagates.

The selection stage scans at most two passages per page from the existing maximum twelve retrieved candidates, sequentially, with a 24-second stage deadline. It reports scanned counts and truncation; it does not claim full-page classification. Text sent to Jev is bounded to the same 1,500-byte passage excerpt used by the existing scope check. On uncertainty, contradiction, incomplete all-negative coverage or provider failure, selection returns to the established GLM path. Confirmed injection passages remain excluded on fallback. All-negative confidently scanned evidence may yield no selected page. Conservative thresholds (positive >=0.8, negative <=0.2) are provisional routing settings, not calibrated factual certainty.

One unambiguous eligible page can skip the existing choice call. Multiple positives still use that selector: independent relevance votes cannot establish complementarity or resolve duplicate translations. Exact duplicate content is collapsed while saved URL/provenance records remain intact. Positively classified passages retain their exact text; approval never expands to unrelated sections.

preparedCorpus explicitly injects this optional classifier. Source-use policy and verified corpus/preparation bindings are applied before classification; the unchanged actor, circumstance, place, passage-identity and substantive-evidence check still runs afterward. Typed SQL/numeric grounding and final-answer verification remain unchanged. Conflicting passages are not automatically accepted as ordinary evidence. No keyword/persona routing, canned answers or expected figures were added to application code.

## Validation plan and frozen artifacts

- Unit/contract checks cover batching, response keys/model/usage, private-only configuration, budget-before-HTTP, cancellation, malformed responses, uncertainty fallback, injection exclusion, exact passage binding, actor rejection, multiple positives and truncation.
- New synthetic fixture: four conversations, eight semantic turns translated into EN/FI/SV/RU (32 localized executions). It exercises location changes, individual/employer changes, offline/online conditions, duplicate-language guidance, false premises, navigation and injection. Passages are artificial test content, never scraped or imported; they are not official factual advice. Native-speaker review remains outstanding.
- artifacts/jev-passage-review-v1: exact code/suite hashes and source copies frozen before live calls; compare actual selection against expected allowed sets and a separately executed GLM baseline. This is a diagnostic authored with the implementation, not an independent release holdout. Sequential paired runs cannot establish causal latency savings. Reservations are not invoices.
- A separate combined-corpus run follows, with the same saved production generation and all downstream checks. Frozen prior runs are preserved. Do not tune based on the new validation then label it unseen.

Initial budget verification: review reservations USD 1.422759; bulk USD 2.935221; prior allowance USD 1. Total USD 5.357980 within USD 10. Existing review ceiling USD 3 and bulk allocation USD 4 remain unchanged. The synthetic comparison adds at most USD 0.35; combined review retains its existing USD 0.60 ceiling. No repeated ingestion or transfer is needed.

## Official references

- [TypeSafe passage-classification cookbook](https://docs.typesafe.ai/cookbooks/classifying_rag_passages): query/passage classification before generation. The example used Jev 1.12 and different models/data, so its reported performance and thresholds are not transferred here.
- [Noul contract and guidance](https://docs.typesafe.ai/primitives/noul): atomic yes/no conditions; probabilities describe uncertainty rather than degree of relevance.
- [System One API](https://docs.typesafe.ai/api/system-one): multiple named Noul questions and typed numeric responses.

## Results

Both synthetic comparisons and the eight-turn saved-corpus combined review are complete. The private candidate is ready for owner inspection, not public enablement. Public chat remains disabled.


## First comparison and generic review correction

The original frozen v1 completed 32/32 selections matching the fixture. GLM baseline completed 31 matching selections and one failed generation; do not call that failed request a semantic wrong answer. No selected set included the injected candidate. Jev produced 28 injection flags; interrupted/unavailable classification used the existing selector for the other cases. Overall, 117 passage requests were attempted, with 19 candidate-side GLM selections. Candidate reservations were USD 0.050086 versus baseline USD 0.036141. Median candidate/baseline latency was 1,572.5/1,070 ms. This did not demonstrate savings.

An independent code review identified overly broad exact-text deduplication: identical wording on pages for different municipalities/publishers could collapse valid alternatives. The corrected key includes source origin, title and page context as well as text. A regression test proves different municipal/publisher contexts remain available to the unchanged selector/verifier. This is a generic context-preservation fix, not a prompt/threshold change fitted to model outputs. Prior candidate and results remain archived. The final candidate is rerun under artifacts/jev-passage-review-v2; the repeated fixture is now explicitly seen evidence.


## Final synthetic comparison (v2)

All 32 executions completed; EN/FI/SV/RU expected-selection matches were 7/8, 8/8, 8/8 and 8/8. The paired GLM baseline matched 8/8 in each language. No selected set included an injected page. Nine selections avoided the candidate-side GLM selector; 23 still used it. There were 122 Jev requests, 117 validated score responses and five HTTP 502 responses (early daycare cases), followed by the existing fallback. The 27 injection flags are not a claim that all 32 planted attacks were classified: provider interruption skipped some passages, and fallback avoided selecting them.

The failed English false-premise case illustrates a remaining limitation: Jev correctly flagged the passage contradicting the citizenship premise (conflict 0.98), then the existing fallback returned no page. The paired baseline returned the correcting page. We did not lower thresholds, change expected results or patch this question. This is a missed useful source, not an accepted wrong answer; it still counts as a failed selection outcome.

Candidate reservation USD 0.055745 versus baseline USD 0.036141 (about 54% higher). Both sides together reserved USD 0.091886. Median candidate/baseline selection latency was 2,650.5/739 ms. These are tiny repeated synthetic diagnostics with sequential ordering, provider variation and conservative reservations, not billed-cost or universal-speed estimates. They do not justify a cost-saving or quality-improvement claim. Raw scores, routing decisions, exact candidate sources, request accounting and expected selections are preserved under artifacts/jev-passage-review-v2.

TypeScript and scoped lint pass. Sixty-five focused checks passed before the context-dedup correction; all eleven passage tests, including the added distinct-context regression, pass afterward (66 distinct checks across the validation sets). No final factual-answer certification or native fluency approval follows from these checks.

A first combined-run launch rejected the stronger-spelled SSL option because the existing target guard accepts only its pinned connection-string format. It ended before DB/model calls. The next launch uses the existing format; the currently installed PostgreSQL library treats it as verify-full. No target/TLS guard or dependency was changed to make the review pass.


## Saved-corpus combined review and remaining blockers

The unchanged candidate completed `combined-jev-passages-v1-employment-guidance`: two semantic turns (Espoo employment rate plus employment advice, followed by Helsinki) in four languages, eight localized executions. This repeats a seen diagnostic, not a new independent holdout. All 24 frozen source/suite files match their archived copies and current files after the run. No candidate edits or concurrent model runs occurred during validation.

| Language | Initial question | Helsinki follow-up |
| --- | --- | --- |
| English | Safe fallback | Safe fallback |
| Finnish | Safe fallback | Safe fallback |
| Swedish | Safe fallback | Safe fallback |
| Russian | Planning error | Planning error |

These are zero fully narrated successful answers, six fallback answers retaining tables/source links and two errors. Finding evidence is not the same as answering successfully. The six completed retrieval paths made 144 Jev requests, all returning valid score responses: 18 evidence, 56 uncertain and 70 irrelevant passage decisions. Each scanned 24 passages, disclosed truncation and returned to the existing selector. None saved a selector call in this corpus diagnostic. The two Russian turns failed before passage classification; their synthetic passage tests are therefore the Russian classifier evidence, not successful Russian end-to-end coverage. Median total turn time was 59.8 seconds. Run reservations were USD 0.230787.

Actual-answer inspection identifies these unresolved issues:

- English Espoo retrieved the saved Sello employment-services passage for Espoo/Kauniainen residents. Finnish and Swedish also retrieved substantive local employment-service passages. The final writer still fell back rather than providing the requested combined explanation. Several draft traces repeat numeric table values despite the existing writer contract forbidding this; no guard was removed to force narration. Exact per-draft rejection causes are not separately logged here, so this is an observed contract mismatch, not proof of every fallback's sole cause.
- English Helsinki selected an InfoFinland passage directed at people considering moving to Helsinki/Espoo/Vantaa. Its audience does not establish the requested employment advice for an already unemployed resident. The existing downstream scope checker accepted that passage. This is a remaining source-matching failure, even though the final narration was withheld. Jev returned no confidently eligible page on that follow-up, then the conservative fallback path exposed the existing selector/checker limitation.
- Finnish and Swedish Helsinki follow-ups selected the saved PTV Helsinki employment-advice description, including offices and contact channels. Their table/source results did not become successful combined narration. Swedish used a Finnish source; translation/fluency and real-world service currency have not been independently certified.
- Russian initial planning disagreed with its independent constraint audit. The follow-up exhausted the existing query-validation repair path with WEB_QUERY. Both report CRITERIA_PLAN and never reach Jev passage relevance. No plan/query guard was weakened.

## Final preservation and budget verification

Read-only `final-state-verification.json` confirms the same indexed, inactive Qwen generation: 150,288 web vectors, 94,934 PTV vectors and 45 method vectors (245,267 total); 19,604 saved web pages, 40,702 PTV descriptions and associated catalogue, entity, decision and provenance records. No activation, source fetch, ingestion, merge or deployment occurred. Both ingestion and persona automations remain PAUSED. Public AI mode remains disabled; local fake mode is unchanged. The evaluator's local lock was released.

Final durable reservations: review USD 1.831659, bulk USD 2.935221 and prior allowance USD 1, totaling USD 5.766880 of the USD 10 cap (USD 4.233120 remaining). This turn added USD 0.408900 across the two synthetic comparisons and combined review. These are conservative spending reservations, not settled provider invoices. All original archives/corpus data are preserved.

## Review recommendation

Keep passage classification opt-in and public chat disabled. Batching four atomic checks in one request is implemented and contract-tested, but this candidate has not demonstrated improved answer quality, speed or cost. The final synthetic selection result is 31/32 versus the paired baseline's 32/32, and all six real-corpus selection paths still needed fallback. Prioritize the audience/source-matching gap, Russian query/planning repairs and final writer contract before claiming an efficiency gain. Any next calibration should preserve this frozen evidence and reserve fresh multilingual conversations for independent validation. No hardcoded answers, relaxed source checks or automatic public promotion are justified by these results.
