# Retrieval and measure selection — final local review

23 October 2026. The bounded evaluation is complete. **Do not merge or enable this candidate yet.** The evaluation heartbeat is PAUSED for owner review; ingestion remains paused.

## Result

The frozen reserved holdout completed 32 localized turns (eight semantic turns in four languages). Strict intent: **15/32**, including **14/16 first questions and only 1/16 follow-ups**. Fifteen planning failures remain. Seventeen turns produced a response; seven included sources. Neither intent nor having a citation establishes a correct answer.

| Language | Intent matches | Planning failures |
| --- | --- | --- |
| English | 5/8 | 3 |
| Finnish | 4/8 | 4 |
| Swedish | 2/8 | 5 |
| Russian | 4/8 | 3 |

Rent-switch, temperature-switch and sunshine-boundary conversations each match 4/8; benefit-context matches 3/8. Final development was 18/32, versus v1 11/32; these are different from the reserved questions and not interchangeable accuracy estimates.

## Why it is not ready

- The Russian sickness-benefit answer mixed employee and unemployed-applicant instructions and changed the source's occupational-health provider into an employer. Saved citations did not prevent this applicability/attribution error. No medical/legal or native-speaker certification.
- All four rent measure-change follow-ups failed. The auditor still sometimes treats the previous request as authoritative. Shortlisting also misses contextual measure changes and some multilingual terminology.
- Accepted intent can still lead to missing comparison details, no evidence or unsupported operations. The intent scorer does not certify executable plans or final answers.
- The rent result covers Vantaa but not Espoo, and uses the source's 3+ room bucket for a three-room request. Coverage needs clearer city/grain disclosure; narration often falls back to tables.
- No retrieval timeout occurred in this holdout, but many requests failed before retrieval. Broad reliability is not established.

## Completed work and evidence

Local vector indexing removes the measured sequential-scan bottleneck. Original question context, query validation and catalogue shortlisting/clarification are implemented without removing source-use, privacy, scope, fingerprint or numerical checks. Last-good snapshots retain original fetch dates regardless of age. Forty-two focused regressions, TypeScript and scoped lint passed before freezing.

Exact frozen code/suite were verified unchanged after the holdout. Full per-conversation answers and failures: artifacts/persona-review/measure-shortlist-v2-frozen-holdout/review.md. Integrity record: completion-verification.json in the same directory. Development and prior 300 primary persona executions are preserved separately.

No application/evaluator changes were made from held-out outcomes. This holdout is now seen; future independent validation needs new reserved conversations. Recommended next work for owner approval: passage-level actor/condition checks and faithful narration, then follow-up change handling and executable measure/grain contracts. Criteria chaining remains deferred.

Ingestion stays PAUSED. Saved corpus, indexes, archives, original dates and existing chat settings are preserved; criteria prototype flag remains unset. No paid models, external fetches, private accounts, merge or deployment.

Final state verified: both evaluation and ingestion automations PAUSED; BRAIN_CHAT_ENABLED=true, criteria flag unset; codex/brain-foundation HEAD remains 2fe4de7.
