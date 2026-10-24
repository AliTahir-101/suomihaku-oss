# Saved snapshot policy — owner change, 23 October 2026

The owner explicitly replaced the previous age-based answer exclusions: use the last good saved copy until a successful refresh replaces it, show its original fetch date under Sources, and keep refresh independent. This is a product policy change, not a hidden relaxation to improve benchmark scores. Ingestion remains PAUSED. Existing chat settings and the criteria prototype opt-in are unchanged. No corpus, vector, archive, fetchedAt or checkedAt values were rewritten.

## Implemented behavior

- Saved-source candidate, lexical, per-page and parent-context reads no longer exclude pages after 24 hours or seven days. Existing embedding-space, source permission, similarity, scope and fingerprint checks remain.
- Valid saved copies are served directly; age does not trigger a blocking network refresh in the answer path. Failed or unavailable refreshes cannot erase a last-good snapshot. Malformed timestamps and corrupt fingerprints remain unusable. The ingestion scheduler's refresh signals are unchanged and its automation stays paused.
- Older usable evidence is explicitly tagged snapshot, separate from fresh and the legacy excluded stale state. Age alone never produces the excluded state. Writer/verifier inputs receive the original retrieval date as metadata, not factual evidence. Narration must not claim present-day checking or invent post-snapshot changes. No routine age-warning paragraph is added to every answer.
- Expanded Sources shows an explicit Fetched/Haettu/Hämtad/Загружено date separately from publisher update/publication dates. The fetched date is no longer hidden by a publisher date. The existing compact, muted disclosure remains.
- With the full corpus eligible, old window-ranking queries exceeded the existing three-second database deadline. Nearest-neighbour selection is now bounded to 288 chunks before per-page windowing, with at most 96 rows returned. No timeout, similarity threshold or source validation limit was increased. This is a bounded retrieval shortlist, not exhaustive corpus coverage.

## Validation

22 affected server-side tests pass, covering snapshots older than 90 days, empty corpus, corrupt/mismatched fingerprints, malformed timestamps, no blocking network fetch for a valid snapshot, source-use restrictions, execution limits and retrieval cancellation. Ten rendering/provenance/source-date tests pass under the browser-compatible React runtime. An initial combined test invocation used the wrong React condition for react-markdown; rerunning that file under its proper runtime passed. TypeScript and scoped ESLint pass.

Actual saved-only tax-card retrieval in English, Finnish, Swedish and Russian returned older snapshots in all four cases with original fetch timestamps. After bounded query shortlisting, no database timeouts occurred in these four cases (about 4.4–7.3 seconds each including local model work). Before optimization, three of four reads timed out; preserved artifacts are snapshot-policy-retrieval-before-query.json and snapshot-policy-retrieval-after-query.json. Network access was restricted to loopback Ollama; local database reads were unchanged and read-only. These are retrieval/provenance checks, not legal correctness or full narration certification. English/Finnish returned a summer-job-specific Vero page, so broader audience relevance remains a review concern; Swedish/Russian returned an InfoFinland tax-card page. No broad RAG-quality success claim.

## Evaluation continuity

Iteration 2 was intentionally stopped at 12 saved turns before this policy change. It is not a completed 64-turn run. Its original results, summary, candidate source and interruption note are preserved. Baseline-v2 and iteration 1 also remain unchanged.

A new 200-turn development run, iteration-3-snapshots-development, is active with a new suite/code manifest and candidate source copies. It is the third/final candidate in the bounded cycle. No concurrent model work or application edits while it runs. Do not compare its guidance results with the old freshness-restricted baseline as if only intelligence changed: eligible evidence changed too. After reviewing this run, freeze the candidate and execute the untouched 100-turn holdout; do not tune on held-out outputs. Report for owner review and pause the persona heartbeat after the bounded cycle. No production or merge authorization.
