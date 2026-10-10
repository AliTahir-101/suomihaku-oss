-- CreateTable
CREATE TABLE "PtvCatalogue" (
    "key" TEXT NOT NULL,
    "currentBuildId" TEXT,

    CONSTRAINT "PtvCatalogue_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "PtvBuild" (
    "id" TEXT NOT NULL,
    "catalogueKey" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'staging',
    "entityIndex" INTEGER NOT NULL DEFAULT 0,
    "nextPage" INTEGER NOT NULL DEFAULT 1,
    "expectedTotal" INTEGER,
    "firstPageHash" TEXT,
    "errorCode" TEXT,
    "startedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "publishedAt" TIMESTAMPTZ(3),

    CONSTRAINT "PtvBuild_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PtvEntity" (
    "buildId" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "contentId" TEXT NOT NULL,
    "organizationId" TEXT,
    "serviceId" TEXT,
    "channelId" TEXT,
    "name" TEXT NOT NULL,
    "searchText" TEXT NOT NULL,
    "areaType" TEXT NOT NULL,
    "municipalities" TEXT[],
    "regions" TEXT[],
    "counties" TEXT[],
    "payload" JSONB NOT NULL,

    CONSTRAINT "PtvEntity_pkey" PRIMARY KEY ("buildId","entity","contentId")
);

-- CreateIndex
CREATE UNIQUE INDEX "PtvCatalogue_currentBuildId_key" ON "PtvCatalogue"("currentBuildId");

-- CreateIndex
CREATE INDEX "PtvBuild_catalogueKey_status_idx" ON "PtvBuild"("catalogueKey", "status");

-- CreateIndex
CREATE INDEX "PtvEntity_buildId_entity_name_contentId_idx" ON "PtvEntity"("buildId", "entity", "name", "contentId");

-- CreateIndex
CREATE INDEX "PtvEntity_buildId_entity_serviceId_idx" ON "PtvEntity"("buildId", "entity", "serviceId");

-- AddForeignKey
ALTER TABLE "PtvCatalogue" ADD CONSTRAINT "PtvCatalogue_currentBuildId_fkey" FOREIGN KEY ("currentBuildId") REFERENCES "PtvBuild"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PtvBuild" ADD CONSTRAINT "PtvBuild_catalogueKey_fkey" FOREIGN KEY ("catalogueKey") REFERENCES "PtvCatalogue"("key") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PtvEntity" ADD CONSTRAINT "PtvEntity_buildId_fkey" FOREIGN KEY ("buildId") REFERENCES "PtvBuild"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE UNIQUE INDEX "PtvBuild_one_staging" ON "PtvBuild" ("catalogueKey") WHERE status='staging';
ALTER TABLE "PtvBuild" ADD CONSTRAINT "PtvBuild_status_check" CHECK (status IN ('staging','failed','published'));
ALTER TABLE "PtvBuild" ADD CONSTRAINT "PtvBuild_progress_check" CHECK ("entityIndex" BETWEEN 0 AND 5 AND "nextPage" BETWEEN 1 AND 5001);
ALTER TABLE "PtvEntity" ADD CONSTRAINT "PtvEntity_entity_check" CHECK (entity IN ('organization','general-description','service','service-channel','connection'));
CREATE INDEX "PtvEntity_municipalities" ON "PtvEntity" USING GIN ("municipalities");
CREATE INDEX "PtvEntity_regions" ON "PtvEntity" USING GIN ("regions");
CREATE INDEX "PtvEntity_counties" ON "PtvEntity" USING GIN ("counties");
INSERT INTO "JobSchedule" ("key", "enabled", "intervalHours", "nextRunAt", "revision", "sourceMode", "updatedAt")
VALUES ('ptv-finland-import',false,168,NOW(),0,'fixture',NOW());
