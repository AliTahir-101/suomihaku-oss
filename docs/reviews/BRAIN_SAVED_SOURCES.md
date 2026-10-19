# Saved public-source vector retrieval — 18 October 2026

Local/admin-only review. No merge, production import, paid embeddings or new service.

## Implemented

Extracted public page sections and 768-dimensional local EmbeddingGemma vectors are stored in PostgreSQL/pgvector (`BrainWebSource`, `BrainWebChunk`). This is text plus vectors, not a URL-only cache. A real captured Kela page produced one URL record and twelve text/vector chunks. Source language, publisher, content fingerprint, successful check time, original fetch time and model revision are retained. No user conversation is stored in these tables.

Both web research entry points consult similarity search before spending on web search. Results remain candidates: URL policy, authority/service relevance and existing evidence validation still apply. Query normalization remains important: actual local-model planned queries retrieved the saved Kela page in English, Finnish, Swedish and Russian; direct Swedish “FPA kort” missed the English article. Native cross-language recall is not fully qualified. Four unrelated multilingual Mars queries returned no hits. The 0.45 candidate threshold is provisional, not an accuracy score.

One current copy per URL. Unchanged text avoids embedding work. Changed text and vectors publish in one transaction only after embedding succeeds. Bounded to 500 sources, 24 chunks per page and four candidate source rows per search. The small pilot uses exact vector ranking; scale/index tuning is future work. Source cache is excluded from generic SQL-agent access; dedicated reader enforces policy.

## Freshness and errors

Current integration checks on demand after 24 hours; no scheduled crawler or recurring bill. Failure backs off one hour and preserves the last good copy. Copies over seven days old remain stored but are excluded from retrieval. Stale copies are labelled in all four languages and are not narrated as current instructions. No template-only answer may use stale evidence either. Incomplete extraction and challenge pages are not indexed. Stored text cannot restore a first-ever failed fetch.

Initial ingestion is limited to official sources with reviewed adaptation permission; quote/link-only Police/news content is not automatically embedded. Permission changes are checked at read time. No arbitrary URLs from model output are accepted.

## Validation

Local migration applied to suomihaku_local at 127.0.0.1:5433. 306 unit tests, typecheck and scoped lint checked. Real local embeddings persisted and retrieved, unchanged ingestion deduplicated, fresh retrieval skipped network, failed refresh preserved fingerprint and activated backoff, and all four stale notices retained sources. See artifacts/brain-saved-source-review.log and brain-cache-*.log.

This tests retrieval/storage, not a claim that multilingual narrated answers are all correct. Earlier narration-validation failures and Police cloud access challenge remain. The owner should review locally before merging; there has been no production deployment.
