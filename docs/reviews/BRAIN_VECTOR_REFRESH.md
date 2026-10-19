# Local vector refresh — 18 October 2026

## Completed
- Local Ollama embeddings only. Refreshed artifacts/brain-rag-index.json: 12 reviewed documents, 45 unique chunks. Second refresh reused all 45 and embedded zero chunks.
- Refreshed local admin schema catalogue: 253 entries (17 added, 236 changed, none removed).
- This is the local planner catalogue index; existing saved web-source embeddings were not recreated because their content/model did not change.
- Fixed context delivery: retrieved method/schema context now reaches the initial tool selection and review. Previously it was available only during review, with a mismatched topic filter.
- Removed duplicated examples from each table description, deduplicated identical chunks within a document while preserving separate source identities, and capped context at two whole chunks / 2400 text bytes.
- Kept method labels separate from tool names so retrieved definitions do not imply a definition-only user request. Preserved read-only contracts, source policies and model request-size limits.

## Evidence
- Standard and held-out retrieval: 32/32 across en, fi, sv, ru.
- Unit tests: 335 passed. TypeScript and targeted lint passed.
- Real local model conversations: 16/20 turns met tool/period expectations. Eight population comparison/follow-up turns passed. SQL examples were supplied to the planner on initial comparison questions in all four languages.
- Migration: eight of twelve turns passed. English previous-year review changed 2024 back to 2025; the subsequent top-five turn inherited that error. Swedish previous-year turn failed and its top-five follow-up retained 2025. Finnish and Russian migration sequences passed.
- Context trace is evidence of prompt delivery and resulting tool behavior, not proof of the model's internal reasoning or a causal accuracy improvement.
- Reports: artifacts/brain-context-checks.json, brain-index-context-review.json, brain-population-context-review.json, brain-rag-review.json, brain-rag-heldout.json. scripts/brain-context-results-check.ts intentionally fails on unresolved selections.

## Review status
Local only; no merge, deployment or paid model calls. Do not treat this as ready to merge. Remaining work is stable relative-year handling through the review loop, avoiding redundant definition sections, and a successful repeat of these regression conversations. Browser visual verification was not performed.
