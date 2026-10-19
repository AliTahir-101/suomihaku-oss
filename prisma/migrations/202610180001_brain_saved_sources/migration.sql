CREATE TABLE "BrainWebSource" (
 "url" TEXT PRIMARY KEY, "title" TEXT NOT NULL, "publisher" TEXT NOT NULL, "language" TEXT NOT NULL,
 "fingerprint" TEXT NOT NULL, "sections" JSONB NOT NULL, "fetchedAt" TIMESTAMPTZ(3) NOT NULL,
 "checkedAt" TIMESTAMPTZ(3) NOT NULL, "retryAt" TIMESTAMPTZ(3) NOT NULL, "space" TEXT NOT NULL
);
CREATE TABLE "BrainWebChunk" (
 "id" TEXT PRIMARY KEY, "url" TEXT NOT NULL REFERENCES "BrainWebSource"("url") ON DELETE CASCADE,
 "text" TEXT NOT NULL, "embedding" vector(768) NOT NULL
);
CREATE INDEX "BrainWebChunk_url_idx" ON "BrainWebChunk"("url");
REVOKE ALL ON "BrainWebSource", "BrainWebChunk" FROM PUBLIC;
