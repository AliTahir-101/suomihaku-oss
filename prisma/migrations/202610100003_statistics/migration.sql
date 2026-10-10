-- AlterTable
ALTER TABLE "JobSchedule" ADD COLUMN     "sourceMode" TEXT NOT NULL DEFAULT 'fixture';

-- AlterTable
ALTER TABLE "JobRun" ADD COLUMN     "sourceMode" TEXT NOT NULL DEFAULT 'fixture';

-- CreateTable
CREATE TABLE "StatisticDataset" (
    "key" TEXT NOT NULL,
    "currentVersionId" TEXT,
    "lastCheckedAt" TIMESTAMPTZ(3),

    CONSTRAINT "StatisticDataset_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "StatisticVersion" (
    "id" TEXT NOT NULL,
    "datasetKey" TEXT NOT NULL,
    "contentHash" TEXT NOT NULL,
    "sourceMode" TEXT NOT NULL,
    "sourceUpdatedAt" TIMESTAMPTZ(3) NOT NULL,
    "retrievedAt" TIMESTAMPTZ(3) NOT NULL,
    "publishedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "metadata" JSONB NOT NULL,

    CONSTRAINT "StatisticVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StatisticObservation" (
    "versionId" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "coordinate" TEXT NOT NULL,
    "value" DECIMAL(20,0),
    "status" TEXT NOT NULL,

    CONSTRAINT "StatisticObservation_pkey" PRIMARY KEY ("versionId","coordinate")
);

-- CreateTable
CREATE TABLE "StatisticSync" (
    "id" TEXT NOT NULL,
    "datasetKey" TEXT NOT NULL,
    "sourceMode" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "startedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMPTZ(3),
    "errorCode" TEXT,
    "versionId" TEXT,

    CONSTRAINT "StatisticSync_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProviderLease" (
    "key" TEXT NOT NULL,
    "token" TEXT,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nextCallAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProviderLease_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "StatisticDataset_currentVersionId_key" ON "StatisticDataset"("currentVersionId");

-- CreateIndex
CREATE UNIQUE INDEX "StatisticVersion_datasetKey_contentHash_key" ON "StatisticVersion"("datasetKey", "contentHash");

-- CreateIndex
CREATE UNIQUE INDEX "StatisticObservation_versionId_period_key" ON "StatisticObservation"("versionId", "period");

-- CreateIndex
CREATE INDEX "StatisticSync_datasetKey_startedAt_idx" ON "StatisticSync"("datasetKey", "startedAt");

-- AddForeignKey
ALTER TABLE "StatisticDataset" ADD CONSTRAINT "StatisticDataset_currentVersionId_fkey" FOREIGN KEY ("currentVersionId") REFERENCES "StatisticVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StatisticVersion" ADD CONSTRAINT "StatisticVersion_datasetKey_fkey" FOREIGN KEY ("datasetKey") REFERENCES "StatisticDataset"("key") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StatisticObservation" ADD CONSTRAINT "StatisticObservation_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "StatisticVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "JobSchedule" ADD CONSTRAINT "JobSchedule_sourceMode_check" CHECK ("sourceMode" IN ('fixture','live'));
ALTER TABLE "JobRun" ADD CONSTRAINT "JobRun_sourceMode_check" CHECK ("sourceMode" IN ('fixture','live'));
ALTER TABLE "StatisticObservation" ADD CONSTRAINT "StatisticObservation_value_check" CHECK (("status"='missing' AND "value" IS NULL) OR ("status"='observed' AND "value">=0));
INSERT INTO "JobSchedule" ("key", "enabled", "intervalHours", "nextRunAt", "updatedAt") VALUES ('statfin-population-import',false,168,NOW(),NOW());
