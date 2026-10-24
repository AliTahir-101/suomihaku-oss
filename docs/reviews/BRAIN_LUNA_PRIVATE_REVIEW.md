# GPT-6 Luna private integration review — 24 October 2026

Status: implemented and privately tested; owner review required. No production provider switch, merge, deployment, public activation or ingestion resume.

## Configuration and safeguards

The owner selected GPT-6 Luna and explicitly authorized reading the existing OpenAI key from the old local repository. Its official model-access check succeeded. Only that key was read; no reference environment was copied. The key was not written to the current repository or reports. The private runner reads it into memory, uses the fixed OpenAI endpoint and rejects redirects.

The opt-in OpenAI provider now selects **gpt-6-luna**, **reasoning_effort=none**, **store=false**, strict structured output and the existing 512-token/24,000-byte bounds. All measured response usage reported zero reasoning tokens. Cloudflare remains the default deployed generation provider; Qwen embeddings and Jev screening are unchanged. The local app's existing settings were preserved.

OpenAI requires explicit types on enum/const schemas and rejects uniqueItems and a root anyOf. The adapter adds equivalent types, wraps root unions, and validates returned JSON against the original supported schema before returning it to the pipeline. Uniqueness, union conditions, lengths, numerical bounds, required/extra fields and citation constraints remain enforced. Unsupported schema keywords fail closed. No dependencies or question-specific answers were added. The saved-source ranker accepts an explicit budgeted review model; its default behavior and source checks are unchanged.

Standard published price is USD 0.10/M input and USD 0.50/M output. Reservations use UTF-8 input bytes plus overhead, maximum output and 20% margin; unknown/cancelled usage is not refunded. OpenAI embedding/security combinations remain unpriced and rejected.

## Bounded validation

- All **640 unit tests** pass, plus typecheck, scoped ESLint and git diff whitespace checks. No production build or deployment is claimed.
- Final frozen run: **16 localized executions**: two conversations, each a question plus follow-up, translated into EN/FI/SV/RU. These are four semantic turns, not 16 independent questions or a held-out benchmark.
- Uses real saved **local** corpus/statistical reads and existing local embeddings. It exercises Luna planning, source selection/scope checks, grounded narration and verification. It does **not** exercise production preparation/Qwen retrieval, browser delivery, authentication or Jev ingress.
- 100 model calls in the final 16-turn run returned HTTP 200; no thinking tokens. Median **10.8 s**, range **6.7–17.7 s**. Local readings are not a paired production comparison with GLM; cached prompts may contribute.
- Candidate code/run digests still match the frozen copy. Results and earlier failed diagnostic attempts are preserved. v1 stopped after five saved turns for provider schema errors; v2 stopped after seven because of adapter/harness issues. Those are not quality scores. Two one-question schema probes are also retained.

## Actual answer review

| Language | Completed | Population and same-year follow-up | Tax guidance follow-up |
| --- | --- | --- | --- |
| English | 4/4 | Both stored figures returned correctly | Selected narrower foreign-resident Form 5042 guidance; disclosed uncertainty but still an applicability concern |
| Finnish | 4/4 | Both stored figures returned correctly | Reported that the selected passage lacks the requested preparation list; incomplete answer |
| Swedish | 4/4 | First figure correct; follow-up retained Helsinki as an extra criterion and fell back without the requested figure | Retrieved partial information from a specialized income guide; applicability/coverage review remains |
| Russian | 4/4 | Both stored figures returned correctly | Reported that the selected passage lacks the requested preparation list; incomplete answer |

Examples: EN “Helsinki had **684,018** residents at the end of **2024**”; FI follow-up “Tampereella oli **260 180** asukasta **31**. joulukuuta **2024**”; RU retained Tampere and 2024 correctly. Swedish population follow-up instead returned the safe narration fallback. The generic runtime label answer-needs-review is **not a success score**.

All four initial tax-card requests produced limited saved guidance. This does not certify the full procedure or current tax rules. In particular, English/SV follow-ups show that changing the model has not solved source applicability. Finnish/Russian limited-source disclosures are not complete answers. Native-language and specialist factual review remain outstanding. Do not weaken the source/audit checks to hide these failures.

## Budget, state and next review

Total Luna reservations including failed probes/interrupted runs: **USD 0.246048**. The existing shared provider-comparison ledger is now USD 0.266048 reserved of its USD 1 allocation (includes USD 0.02 earlier Gemini reservations). Its prior conservative allocation is USD 8.35, so the allocation ceiling remains USD 9.35 within the owner's overall USD 10 cap. These are reservations, not an invoice. No limits or recorded usage were reset.

The managed production read confirmed public_chat_enabled=false. Both ingestion and persona automations remain PAUSED. Corpus/index/archive data and production settings were not changed. The attempted nonterminal production-credential helper was unavailable; no plaintext terminal handoff was retried. Production comparison is outstanding.

Recommended next step: owner review of these private results, then a securely configured private production test before any provider switch or public activation. Remaining source matching and Swedish follow-up failures must stay visible.

## Evidence

- Final run and frozen source: artifacts/luna-local-review-v3/{freeze.json,frozen/,summary.json,review-metrics.json,*-luna.json}.
- Earlier diagnostics: artifacts/luna-local-review-v1, artifacts/luna-schema-diagnostic, artifacts/luna-schema-diagnostic-v2, artifacts/luna-local-review-v2. Do not resume changed candidates under these run IDs.
- Full unit log: artifacts/luna-unit-tests.log.
- Official model/pricing: https://developers.openai.com/api/docs/models/gpt-6-luna
- Schema requirements: https://developers.openai.com/api/docs/guides/structured-outputs
