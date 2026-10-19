# Local vector retrieval and SQL plans — 16 October 2026

Local Draft only. No cloud model calls, external vector database, production imports, merge or deployment.

## Implemented boundary

Eight reviewed population/weather context documents (four languages), including explicit approved table/field mappings, produce 25 sentence-preserving chunks. EmbeddingGemma runs on CPU through loopback Ollama. The ignored local index is artifacts/brain-rag-index.json; this is an exact-search local vector index, not a deployed vector database. At this corpus size a managed ANN service adds no benefit. Private and unmapped schema entries are not embedded. The admin inventory remains broader than the approved retrieval corpus.

The builder uses a local exclusive lock and atomic replacement, deterministic chunk IDs, corpus fingerprints and exact embedding-space identity. Unchanged builds reuse vectors. Source policy filters precede ranking: unapproved, expired, promotional, quote-only and link-only content is excluded. Modified/corrupt chunks are rejected against reviewed source content, duplicate IDs and invalid vectors fail closed. Hybrid retrieval combines lexical and cosine ranks, filters by language, and supplies at most four context chunks. Ranks are not answer confidence. No automatic cloud fallback or translated-query calls.

Conversation intent is resolved before retrieved passages are supplied to the model's evidence review. In testing, injecting reference passages into initial intent routing caused an implicit follow-up to lose its topic. Reference material is now data for verification, not an instruction or a replacement for conversation state. Results still come from bounded controlled reads. The review must not apply a relative-year adjustment twice. Structured decision schemas prohibit clarification/completion with nonempty tool calls.

Population plans compile approved view, field, municipality and year choices to PostgreSQL with parameterized values and an overflow sentinel (9 rows, maximum 8 usable). The existing population tool now uses this compiler. Latest year is resolved from published data first. Weather retains its tested bounded aggregation tool. This is NOT general text-to-SQL: model-supplied joins, functions, identifiers outside the allowlist, arbitrary SQL and private tables are rejected. No generic query executor is exposed. Read-only restricted-role execution and existing timeout limits remain.

## Tests and evidence

- 197 unit tests pass; TypeScript and scoped lint pass.
- Retrieval tuning set 16/16 and separate held-out wording set 16/16 across en/fi/sv/ru. This small two-topic set does not establish accuracy for other datasets or mixed-language corpora.
- Unchanged index build: 0 embeddings, 25 reused.
- Read-only PostgreSQL EXPLAIN (without ANALYZE) and actual execution pass for one municipality/two years and four municipalities/two years. Jyväskylä 2025 matches 149,895.
- Local HTTP tests pass for the original population question, recovery from an old irrelevant definition, and input/authentication boundaries.
- Final long-conversation run: 48/48 pass across four languages. Median 2281 ms; maximum 5869 ms on this local machine. Evidence: artifacts/brain-long-conversation-review.json. Earlier failing runs led to review-stage and intent/context separation fixes.
- Browser visual review has not been performed in this increment. No UI layout changes.

## Reproduce

npm run brain:rag:index
npm run brain:rag:review
npm run brain:sql:review

For the independent retrieval set, set BRAIN_RAG_HELDOUT=true for brain:rag:review. Run scripts/brain-long-conversation-review.ts with Node's react-server condition for 48 real local model/database turns. All scripts enforce local environment; the index builder pins embedding provider to Ollama.

## Before broader rollout

Add approved source mappings and tested query contracts incrementally for new domains, then expand held-out multilingual evaluations. General aggregation/join plans, admin vector-job controls and a deployed persistent vector index are not implemented here. Automatic translations remain a measured fallback proposal, not enabled. No claims about unrestricted SQL safety, general cross-language retrieval quality or production readiness.
