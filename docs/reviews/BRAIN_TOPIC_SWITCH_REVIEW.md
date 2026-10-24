# Topic-switch boundary review — 24 October 2026

## Report and cause

The owner reported a frost-day ranking followed by an unrelated student-registration question in the same production chat. The second answer included the old frost table and both coverage requirements. We did not capture the original production model trace, so the exact individual model decision remains unverified.

Code inspection found a reproducible route to this error: measure shortlisting ran before request-context resolution and automatically inherited prior measures when the newest question had no statistical keyword. The planner also received the complete previous plan and older questions. Even a resolver returning no retained constraints did not remove the previous measures from the executable capability set. Later source matching/narration received the original full chat again.

## Local candidate

- Resolve current intent before selecting capabilities. Recognized measures come from the newest original wording and exact retained user quotes, not from the previous plan's measure fields.
- The resolver explicitly distinguishes self-contained requests from genuine references/continuations; a shared country or life event does not establish a follow-up.
- Planner and independent constraint extraction receive only scoped user quotes plus the newest wording. Prior plan data cannot automatically become a requested criterion; previous place candidates still require exact user anchors.
- Production prepared-chat and local criteria-pilot pass the same scoped context through retrieval and narration. Discarded questions/assistant answers cannot be reintroduced downstream.
- Ranking-order interpretation uses scoped user intent instead of inheriting the previous plan's order automatically.
- Existing typed contracts, independent semantic comparison, source applicability/privacy checks, numerical grounding, one repair attempt, deadlines, spending limits and public-chat lock remain intact. No additional model stage, canned answer or question-specific application rule was added.

## Validation

- 657 offline unit tests pass (638 server + 19 DOM); TypeScript and scoped ESLint pass.
- Added 13 boundary regressions: topic switches with/without prior successful memory, rejection of an injected old criterion before audit/execution, genuine municipality follow-ups in EN/FI/SV/RU, and chronological/minimal downstream context. These are deterministic provider fixtures, not measurements of model understanding.
- Bounded real GPT-6 Luna, thinking off: 8/8 planning checks produced the intended structure (one switch and one genuine follow-up in each language). All four student-registration turns retained no prior constraints and selected only saved guidance. All four municipality follow-ups retained frost and selected Tampere. Planning durations 5.33–6.68 seconds.
- This is two semantic scenarios localized into four languages, not eight independent questions. It tests context/planning, not complete registration answers, source correctness, browser delivery or a deployed release. Broader topic-switch accuracy and specialist/native-language review remain unverified.
- Frozen source hashes, copied source and per-turn model inputs/results: `artifacts/luna-topic-switch-v1/`. No tuning after these model results.
- Reserved USD 0.046184 for this diagnostic. Shared conservative task allocation now USD 9.292213 / 10; comparison reservation USD 0.942213 / 1. No refunds or cap changes.

## State

Implemented and locally validated, not merged/deployed. Owner review before a later PR merge/release. Production remains on the previously reviewed Luna release. Ingestion remains paused; public chat disabled; corpus, indexes, archives, checkpoints and source timestamps unchanged. Existing uncommitted release-evidence documentation was preserved.
