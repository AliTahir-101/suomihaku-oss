CREATE TABLE "PtvChange" (
 "buildId" TEXT NOT NULL, "entity" TEXT NOT NULL, "kind" TEXT NOT NULL,
 "contentId" TEXT NOT NULL, "fingerprint" TEXT NOT NULL, "record" JSONB NOT NULL,
 CONSTRAINT "PtvChange_pkey" PRIMARY KEY ("buildId", "entity", "kind", "contentId"),
 CONSTRAINT "PtvChange_buildId_fkey" FOREIGN KEY ("buildId") REFERENCES "PtvBuild"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
