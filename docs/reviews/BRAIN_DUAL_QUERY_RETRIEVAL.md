# Original and Finnish saved-source retrieval — 18 October 2026

Local/admin-only, unmerged. No external web requests or paid hosted-model calls in this review.

## Changes

The existing planning call produces a Finnish retrieval query. The original question (when it passes the existing conservative public-query guard) and Finnish query are embedded together locally. Unsafe/oversized original queries fall back to the sanitized research task. Finnish translation is repaired within the existing bounded planner retry, not an extra unconditional translation call. Identical queries are deduplicated. Local embedding provider remains Ollama.

Each vector search reads at most 12 matching chunks. Merge by source URL and chunk text, retain at most two source pages and four passages / 6,500 characters per page. Matching stored text now reaches narration directly, rather than selecting unrelated paragraphs from the same page by keyword. Source fingerprints prevent using selected passages against a different saved version. Existing source permission, freshness, last-good-copy and generic SQL exclusion rules remain.

Swedish service aliases are mapped to canonical service identities. Clear multilingual referential follow-ups retain their service; explicit topic changes replace it. Narration constrains page IDs to real sources, retains numeric grounding, permits alternative documents only when present in the cited evidence, and rejects obvious untranslated English. These checks are not proof of semantic correctness.

## Evidence

- 312 unit tests passed; TypeScript and scoped ESLint passed.
- Local review page returned HTTP 200 at http://127.0.0.1:18790/en#ask.
- Twelve real local Qwen 4B turns: three questions per language (English, Finnish, Swedish, Russian), using the already saved Kela card source. All twelve retrieved the source; nine rendered a narrated answer, three returned the validation fallback. This is NOT a 75% factual-accuracy score.
- Manual inspection still found awkward Finnish/Swedish translations and conditional wording that the local model's verifier does not reliably reject. Earlier runs also accepted a wrong causal explanation; automatic acceptance alone is insufficient.
- Four unrelated Mars questions (one per language, each with Finnish retrieval too) retrieved zero sources. Direct Swedish FPA kort retrieved the Kela page; source deduplication and passage bounds passed.
- Topic-change and referential follow-up cases have deterministic regression coverage. Real-model coverage here is one saved official source, not a qualification of all services or all websites.
- Logs: artifacts/brain-dual-review-latest.log, brain-dual-negative-review.log, brain-dual-unit-final.log, brain-dual-types-final.log, brain-dual-lint-final.log.

## Remaining before merge

Narration is not finished or production ready. Resolve the three remaining fallback cases and independently verify translated claims and conditions. A small model marking its own answer supported is not sufficient. Keep admin-only/draft and obtain owner review; no hosted spending or model downloads were enabled. Broader saved-source and end-to-end browser qualification remains necessary before release.
