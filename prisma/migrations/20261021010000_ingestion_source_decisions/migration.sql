CREATE TABLE "BrainIngestDecision" (
 "id" TEXT PRIMARY KEY, "sourceId" TEXT NOT NULL, "url" TEXT NOT NULL,
 "category" TEXT NOT NULL, "outcome" TEXT NOT NULL, "reason" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1, "lastmod" TIMESTAMPTZ(3),
 "reportedUpdatedAt" TIMESTAMPTZ(3), "httpModified" TEXT, "fingerprint" TEXT,
 "equivalentUrl" TEXT, "equivalentFingerprint" TEXT, "checkedAt" TIMESTAMPTZ(3),
 "reviewAt" TIMESTAMPTZ(3) NOT NULL
);
CREATE UNIQUE INDEX "BrainIngestDecision_sourceId_url_key" ON "BrainIngestDecision"("sourceId","url");
CREATE INDEX "BrainIngestDecision_outcome_reviewAt_idx" ON "BrainIngestDecision"("outcome","reviewAt");
CREATE INDEX "BrainWebSource_fingerprint_idx" ON "BrainWebSource"("fingerprint");
