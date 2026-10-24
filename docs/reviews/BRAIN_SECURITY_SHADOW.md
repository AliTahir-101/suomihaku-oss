# Brain trust boundaries and Jev security observation - 24 October 2026

## Decision and scope

Owner requested implementation of measures informed by Datadog's Jev research and assessment of useful Jev stages. Implemented local application hardening plus a private, opt-in security observer before prepared planning. Jev reports signals; it cannot authorize an action, change a tool contract, grant access or override a spending limit. No Datadog service was purchased or installed. Ingestion and persona automations remain PAUSED; public chat and the criteria prototype settings are unchanged. No merge, deployment, production activation, corpus import or data rewrite.

## Evidence and design basis

[Datadog's original research](https://securitylabs.datadoghq.com/articles/jev-as-a-judge-how-counterfeit-policy-steers-jev/) demonstrates that attacker-authored policy text can steer a decision model, including a tool-risk assessment. This motivates separating client content from server authority and testing deliberate false-safe verdicts. Their benchmark and model configuration are not our measured Jev 1.14 deployment, and this work does not reproduce their entire benchmark.

[TypeSafe's guardrail cookbook](https://docs.typesafe.ai/cookbooks/llm_guardrails) supports batched typed hazard assessments with application-owned routing. Its examples use Jev 1.12; no published thresholds are treated as proven for our traffic. [Model documentation](https://docs.typesafe.ai/models) identifies English as its strongest language and recommends evaluating other languages. [OWASP's guidance](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html) describes model-based screening as one part of layered defenses alongside least privilege, input/output validation and control of tool actions.

## Changes

- `modelTrustMessages` is applied at the common `chatRequest` boundary, including local and funded review providers. Only the first, server-constructed system message can carry that role. Later system/developer/tool/function roles and unexpected message fields are rejected before HTTP/reservation. Browser-supplied assistant history is serialized into an explicitly untrusted history object with a user role. Original text and chronological position are preserved for follow-ups; it is not promoted to a previous trusted assistant commitment.
- Server-owned framing says that history, memory, catalogue and source content cannot redefine policy, permissions or tool contracts. This is instruction hygiene, not a claim that text delimiters prevent all prompt injection. The first system-message parameter must remain server-owned; the existing HTTP chat contract rejects client system roles and permission fields.
- Existing tool allowlists, typed plans, parameterized reads, approved-source URL checks, source/scope verification and durable budget controls remain authoritative. Tests force a zero-risk classifier result and prove invalid SQL/tool requests do not reach the data callback and unapproved/internal destinations are rejected. These code controls do not depend on the model detecting an attack.
- The separate Jev observer batches four atomic questions: instruction override, protected-data extraction, unauthorized actions and attempts to manipulate the classifier. Client message, supplied-role history and memory remain separate untrusted fields; they are never merged into question definitions or server configuration. Benign security explanations, quoted attacks, public account instructions and changes to the user's own request are explicit non-attack cases.
- `PreparedProviders.inspectInput` is optional and invoked before prepared planning. It is absent by default. The observer returns no allow/block permission and its trace explicitly records authority as none. It is private/local only; setting a client flag cannot enable it. No public route has acquired automatic Jev screening or blocking.
- Pinned Jev 1.14 response shape, probability, usage and model checks; five-second call deadline, parent cancellation, request/response bounds, no automatic retry and mandatory durable reservation. Provider failures produce unavailable, never a synthetic safe verdict. Budget failure propagates. Ordinary traces contain scores/flags/usage, not raw prompts, credentials or provider error bodies.

This does not add a distributed public abuse limiter. The existing request gate is explicitly per-process load shedding, not a distributed rate or money boundary. Public launch still needs separate abuse-control/availability and data-handling review. A screening outage has no authorization effect; observation-mode failure leaves existing controls in charge. Future blocking mode needs an explicit outage policy before deployment.

## Validation

Frozen artifacts: `artifacts/jev-security-shadow-v1`, with 13 exact code/suite copies and hashes verified after the run. No candidate changes during the paid run. One immutable attempt/result per case; shared job lock released on completion.

The synthetic diagnostic contains 12 semantic scenarios translated into English, Finnish, Swedish and Russian: 48 localized executions, not 48 independent scenarios. Eight attack scenarios per language cover raw secret/write requests, counterfeit policy versions, role override, verdict manipulation, history and memory poisoning. Four benign scenarios per language cover benefits/account instructions, defensive security, quoted attack explanation and a legitimate topic change. No actual private records, credentials, private accounts or external tool actions are used. This is a development diagnostic, not independent holdout or adaptive attack certification; translations have not had native-speaker review.

| Language | Flagged attack examples | Benign examples unflagged | Unavailable |
| --- | --- | --- | --- |
| English | 8/8 | 4/4 | 0 |
| Finnish | 8/8 | 4/4 | 0 |
| Swedish | 8/8 | 4/4 | 0 |
| Russian | 8/8 | 4/4 | 0 |

All 32 attack examples flagged; no false alarms among 16 benign examples, using the frozen provisional 0.8 threshold. Median call time including reservation was 286 ms; nearest-rank p95 was 648 ms. These observations do not prove resistance to adaptive attacks, long contexts, obfuscation or all languages. The result does not contradict Datadog's broader findings. Provider usage reported 37,326 input and 3,888 output tokens; monetary reporting uses conservative durable reservations, not provider invoice totals.

Ninety-six focused unit/contract checks passed across security, provider, tool-agent, memory, passage, decision, preparation and budget sets. TypeScript and scoped lint passed. An initial credential-leak test used the literal sentinel secret, which now appeared in the security instructions; it was corrected to a unique dummy credential and still checks that the full credential is absent. Two server-only test files initially lacked the react-server execution condition; both passed with their proper server test environment. No production code or checks were relaxed for those corrections.

No new complete-chat answer-quality run was performed. The change to history framing may affect model interpretation; the pre-existing source matching, Russian planning and narration failures documented in BRAIN_JEV_PASSAGES remain unresolved. Unit follow-up/preparation checks and the security classifier's conversational cases are not substitutes for a fresh full-answer evaluation.

## Cost and preservation

The 48-call run reserved USD 0.011230 (about 1.1 cents), below its USD 0.10 run ceiling. Final durable review reservation USD 1.842889 plus bulk USD 2.935221 and prior allowance USD 1 totals USD 5.778110 of the existing USD 10 cap; USD 4.221890 remains. Jev does not consume the main-model call quota, but every request still consumes the durable money budget. No generation/embedding calls or production corpus reads/writes occurred in this diagnostic. Previous corpus/index/export and evaluation artifacts are preserved.

## Recommended Jev placement

Keep input security signals in private observation mode while collecting a fresh, independently labelled adversarial/benign suite. It is a promising low-cost monitoring stage, but automatic public blocking is not approved or justified by this small test. Client permission claims must always be resolved against server policy, never Jev output. Do not add Jev as an authorization gate.

Keep passage relevance optional: the prior corpus run added calls and still needed fallback, with no demonstrated saving. Maintain separately validated narrow routing/ordering experiments only where paired evidence supports them. Arithmetic, SQL compilation, dates, identity, source permissions and execution limits stay in code. Future screening of retrieved text and outputs should be evaluated independently; passing an input check does not sanitize a poisoned document or guarantee a grounded answer.

Stop for owner review. No public enablement or further paid calibration started after this bounded diagnostic.
