-- Additive, inactive snapshot generations. No existing publication pointer is changed.
CREATE TABLE "BrainCorpusGeneration" (
 "id" TEXT PRIMARY KEY,"state" TEXT NOT NULL DEFAULT 'staging',"archiveHash" TEXT NOT NULL,
 "space" TEXT NOT NULL,"manifest" JSONB NOT NULL,"metadata" JSONB NOT NULL,"verification" JSONB,
 "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
 CONSTRAINT "BrainCorpusGeneration_state_check" CHECK (state IN ('staging','imported','indexed','validated','active')),
 CONSTRAINT "BrainCorpusGeneration_activation_check" CHECK (state NOT IN ('validated','active') OR (verification->>'fourLanguageAnswers'='passed' AND verification->>'sourceIntegrity'='passed' AND verification->>'coverage'='passed') IS TRUE)
);
CREATE TABLE "BrainCorpusRecord" (
 "generationId" TEXT NOT NULL REFERENCES "BrainCorpusGeneration"(id),"dataset" TEXT NOT NULL,"key" TEXT NOT NULL,
 "contentHash" TEXT NOT NULL,"payload" JSONB NOT NULL,
 PRIMARY KEY("generationId",dataset,key),
 CONSTRAINT "BrainCorpusRecord_dataset_check" CHECK(dataset IN ('catalogue','build','entities','webSources','webChunks','ptvDocuments','ptvChunks','decisions','provenance','methods'))
);
CREATE TABLE "BrainQwenVector" (
 "generationId" TEXT NOT NULL REFERENCES "BrainCorpusGeneration"(id),"kind" TEXT NOT NULL,"id" TEXT NOT NULL,
 "sourceId" TEXT NOT NULL,"textHash" TEXT NOT NULL,"text" TEXT NOT NULL,"language" TEXT NOT NULL,
 "tokens" TSVECTOR GENERATED ALWAYS AS (to_tsvector('simple',text)) STORED,
 "embedding" VECTOR(1024) NOT NULL,
 PRIMARY KEY("generationId",kind,id),
 CONSTRAINT "BrainQwenVector_kind_check" CHECK(kind IN ('webChunks','ptvChunks','methods'))
);
CREATE INDEX "BrainQwenVector_generationId_kind_sourceId_idx" ON "BrainQwenVector"("generationId",kind,"sourceId");
CREATE INDEX "BrainQwenVector_tokens_idx" ON "BrainQwenVector" USING GIN(tokens);
CREATE INDEX "BrainQwenVector_embedding_idx" ON "BrainQwenVector" USING hnsw(embedding vector_cosine_ops);
REVOKE ALL ON "BrainCorpusGeneration","BrainCorpusRecord","BrainQwenVector" FROM PUBLIC;
