CREATE TABLE "BrainPtvDocument" (
 id TEXT PRIMARY KEY,"buildId" TEXT NOT NULL,"serviceId" TEXT NOT NULL,language TEXT NOT NULL CHECK (language IN ('fi','sv','en','ru')),
 title TEXT NOT NULL,"publisherId" TEXT NOT NULL,"sourceUrl" TEXT NOT NULL,"sourcePublishedAt" TEXT,"snapshotPublishedAt" TIMESTAMPTZ(3) NOT NULL,
 fingerprint TEXT NOT NULL,sections JSONB NOT NULL,status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','ready','held')),error TEXT,space TEXT NOT NULL,"indexedAt" TIMESTAMPTZ(3),
 UNIQUE("buildId","serviceId",language,space)
);
CREATE INDEX "BrainPtvDocument_buildId_status_id_idx" ON "BrainPtvDocument"("buildId",status,id);
CREATE TABLE "BrainPtvChunk" (
 id TEXT PRIMARY KEY,"documentId" TEXT NOT NULL REFERENCES "BrainPtvDocument"(id) ON DELETE CASCADE,ordinal INTEGER NOT NULL CHECK(ordinal>=0),text TEXT NOT NULL,
 tokens TSVECTOR GENERATED ALWAYS AS (to_tsvector('simple',text)) STORED,embedding vector(768),UNIQUE("documentId",ordinal)
);
CREATE INDEX "BrainPtvChunk_tokens_idx" ON "BrainPtvChunk" USING gin(tokens);
CREATE INDEX "BrainPtvChunk_embedding_idx" ON "BrainPtvChunk" USING hnsw(embedding vector_cosine_ops) WHERE embedding IS NOT NULL;
CREATE VIEW brain.service_passages AS
 SELECT d.id AS document_id,d."buildId" AS build_id,d."serviceId" AS service_id,d.language,d.title,d."publisherId" AS publisher_id,d."sourceUrl" AS source_url,d."sourcePublishedAt" AS source_published_at,d."snapshotPublishedAt" AS snapshot_published_at,d.fingerprint,d.status,d.space,d.sections,c.ordinal,c.text,c.tokens,c.embedding
 FROM public."BrainPtvDocument" d JOIN public."BrainPtvChunk" c ON c."documentId"=d.id
 JOIN public."PtvCatalogue" p ON p."currentBuildId"=d."buildId" AND p.key='finland-v1-live'
 JOIN public."PtvBuild" b ON b.id=p."currentBuildId" AND b.status='published'
 JOIN public."PtvEntity" e ON e."buildId"=b.id AND e.entity='service' AND e."contentId"=d."serviceId"
 WHERE d.status IN ('pending','ready');
REVOKE ALL ON brain.service_passages FROM PUBLIC;
