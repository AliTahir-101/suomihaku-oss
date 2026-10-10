-- CreateTable
CREATE TABLE "ServiceCatalogue" (
    "key" TEXT NOT NULL,
    "currentVersionId" TEXT,
    "lastCheckedAt" TIMESTAMPTZ(3),

    CONSTRAINT "ServiceCatalogue_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "ServiceVersion" (
    "id" TEXT NOT NULL,
    "catalogueKey" TEXT NOT NULL,
    "contentHash" TEXT NOT NULL,
    "sourceMode" TEXT NOT NULL,
    "recordCount" INTEGER NOT NULL,
    "retrievedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ServiceVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceRecord" (
    "versionId" TEXT NOT NULL,
    "contentId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "summary" TEXT,
    "description" TEXT,
    "instructions" TEXT,
    "conditions" TEXT,
    "chargeType" TEXT,
    "chargeInformation" TEXT,
    "serviceType" TEXT NOT NULL,
    "publishedAt" TIMESTAMPTZ(3),
    "serviceLanguages" TEXT[],
    "municipalities" TEXT[],
    "classifications" JSONB NOT NULL,

    CONSTRAINT "ServiceRecord_pkey" PRIMARY KEY ("versionId","contentId")
);

-- CreateTable
CREATE TABLE "DirectorySync" (
    "id" TEXT NOT NULL,
    "catalogueKey" TEXT NOT NULL,
    "sourceMode" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "errorCode" TEXT,
    "versionId" TEXT,
    "startedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMPTZ(3),

    CONSTRAINT "DirectorySync_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ServiceCatalogue_currentVersionId_key" ON "ServiceCatalogue"("currentVersionId");

-- CreateIndex
CREATE UNIQUE INDEX "ServiceVersion_catalogueKey_contentHash_key" ON "ServiceVersion"("catalogueKey", "contentHash");

-- CreateIndex
CREATE INDEX "DirectorySync_catalogueKey_startedAt_idx" ON "DirectorySync"("catalogueKey", "startedAt");

-- AddForeignKey
ALTER TABLE "ServiceCatalogue" ADD CONSTRAINT "ServiceCatalogue_currentVersionId_fkey" FOREIGN KEY ("currentVersionId") REFERENCES "ServiceVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceVersion" ADD CONSTRAINT "ServiceVersion_catalogueKey_fkey" FOREIGN KEY ("catalogueKey") REFERENCES "ServiceCatalogue"("key") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceRecord" ADD CONSTRAINT "ServiceRecord_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "ServiceVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ServiceVersion" ADD CONSTRAINT "ServiceVersion_mode_check" CHECK ("sourceMode" IN ('fixture','live')), ADD CONSTRAINT "ServiceVersion_count_check" CHECK ("recordCount" BETWEEN 1 AND 1000);
ALTER TABLE "ServiceRecord" ADD CONSTRAINT "ServiceRecord_charge_check" CHECK ("chargeType" IS NULL OR "chargeType" IN ('Free','Charged'));
INSERT INTO "JobSchedule" ("key","updatedAt") VALUES ('ptv-helsinki-import',NOW());
