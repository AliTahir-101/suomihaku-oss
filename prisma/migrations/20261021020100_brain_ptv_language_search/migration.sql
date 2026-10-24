ALTER TABLE "BrainPtvChunk" ADD COLUMN language TEXT;
UPDATE "BrainPtvChunk" c SET language=d.language FROM "BrainPtvDocument" d WHERE d.id=c."documentId";
ALTER TABLE "BrainPtvChunk" ALTER COLUMN language SET NOT NULL;
ALTER TABLE "BrainPtvChunk" ADD CONSTRAINT "BrainPtvChunk_language_check" CHECK(language IN ('fi','sv','en','ru'));
ALTER TABLE "BrainPtvChunk" ADD COLUMN fts TSVECTOR GENERATED ALWAYS AS (to_tsvector(CASE language WHEN 'fi' THEN 'finnish'::regconfig WHEN 'sv' THEN 'swedish'::regconfig WHEN 'ru' THEN 'russian'::regconfig ELSE 'english'::regconfig END,text)) STORED;
CREATE INDEX "BrainPtvChunk_fts_idx" ON "BrainPtvChunk" USING gin(fts);
CREATE OR REPLACE VIEW brain.service_passages AS
 SELECT d.id AS document_id,d."buildId" AS build_id,d."serviceId" AS service_id,d.language,d.title,d."publisherId" AS publisher_id,d."sourceUrl" AS source_url,d."sourcePublishedAt" AS source_published_at,d."snapshotPublishedAt" AS snapshot_published_at,d.fingerprint,d.status,d.space,d.sections,c.ordinal,c.text,c.tokens,c.embedding,c.fts
 FROM public."BrainPtvDocument" d JOIN public."BrainPtvChunk" c ON c."documentId"=d.id AND c.language=d.language
 JOIN public."PtvCatalogue" p ON p."currentBuildId"=d."buildId" AND p.key='finland-v1-live'
 JOIN public."PtvBuild" b ON b.id=p."currentBuildId" AND b.status='published'
 JOIN public."PtvEntity" e ON e."buildId"=b.id AND e.entity='service' AND e."contentId"=d."serviceId"
 WHERE d.status IN ('pending','ready');
REVOKE ALL ON brain.service_passages FROM PUBLIC;
