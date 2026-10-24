# Brain evidence and evaluation foundation

Status: local Phase 0 foundation, 19 October 2026. No orchestration rewrite, live crawling, migration, hosted-model calls, merge or deployment.

## Adopted direction

The owner explicitly adopted the [specialist report](https://app.notion.com/p/3fe17890b39b814e8b3eda15a4c54cc9) over earlier conflicting choices on 19 October. The new target is official sources only, our indexed evidence first, Brave plus Cloudflare as the web fallback, controlled read-only SQL, and one bounded coordinator that combines evidence before narrating. This supersedes the earlier Serper-first and secondary-source decisions. The [audit validation](BRAIN_AUDIT_VALIDATION.md) remains the record of which research claims were verified or corrected; research percentages are not a performance guarantee for this application.

These are adopted target decisions, not a claim that existing runtime routes have already changed. Keep the current app admin-only/Draft and local models until review. No new agent framework or model-written raw SQL is needed for this milestone.

## Implemented locally

- [Evidence bundle](../../src/lib/brain/evidence-bundle.ts): bounded facts, passages and explicit gaps tied to individual sub-questions. Facts preserve exact decimal values, unit, period, geography, filters and missing/suppressed state. Provenance comes from a server-owned registry, never model assertions. Official identity, approved URL, freshness and adaptation permission are separate checks. Quote/link-only sources cannot enter this narration input; they need a separate permitted presentation path or a policy gap. Every sub-question must have evidence or an explicit gap.
- [Golden conversations](../../tests/fixtures/brain-golden-scenarios.json): 25 scenarios in English, Finnish, Swedish and Russian, giving 100 conversations and 132 answer turns. Include national questions without a municipality, typos, follow-ups, topic switches, mixed SQL/guidance needs, incomplete facility inventories, missing years and private-data/injection requests.
- [Offline scoring](../../src/lib/brain/golden-evaluation.ts): requires the actual answer, exact question, reviewer, notes and criterion-by-criterion assessment. Unsupported claims or wrong numbers score -3; other failed answers -1; correct answers +1; correct expected abstentions 0. Unreviewed cases are explicit and cannot produce an all-passed result. These weights are a local evaluation choice, not a published research standard.
- [Review command](../../scripts/brain-golden.ts): `npm run brain:golden` checks the inventory without model, database or network calls. `npm run brain:golden -- --reviews path/to/reviews.json` scores explicit reviews and fails if review is incomplete or any turn fails.

## Limits and acceptance

The bundle validates structure and policy. It does not prove relevance, correctness of the source, or sufficient coverage. Server tool adapters must construct it from real results. They must not accept model-authored numerical facts or invented passages. Source freshness must be computed by the server from source-specific rules, not supplied by the model.

The scenarios are review criteria, not canned user answers. Do not tune on the holdout partition. Before claiming a baseline, capture the model/version, prompt/configuration version, evidence snapshots/source dates and actual answers, then independently review every turn. Native-language review is still desirable. Unit tests are not answer-quality scores.

The next ingestion milestone is specified in [the ingestion plan](../BRAIN_INGESTION_PLAN.md). It extends existing saved sources and jobs. It does not require starting a broad crawl before the queue, spending controls and idempotency tests exist.

## Validation

TypeScript and all 364 offline unit tests pass, including 8 new evidence/scoring tests. Fixture validation reports 100 conversations / 132 turns with **0 reviewed answer turns**; answer quality has not been validated by this milestone.

