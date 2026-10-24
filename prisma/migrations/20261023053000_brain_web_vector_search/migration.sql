-- Saved-source retrieval uses cosine nearest neighbours. Without this index,
-- each query scans every saved vector before applying the candidate LIMIT.
-- No source text, embeddings, provenance or refresh timestamps are changed.
-- HNSW is an approximate shortlist; source/scope/fingerprint verification remains mandatory.
CREATE INDEX "BrainWebChunk_embedding_hnsw_idx"
ON "BrainWebChunk" USING hnsw ("embedding" vector_cosine_ops);
