ALTER TABLE "StatisticObservation" ADD COLUMN "areaCode" TEXT NOT NULL DEFAULT 'SSS';
DROP INDEX "StatisticObservation_versionId_period_key";
CREATE UNIQUE INDEX "StatisticObservation_versionId_areaCode_period_key" ON "StatisticObservation"("versionId","areaCode","period");
INSERT INTO "JobSchedule" ("key","updatedAt") VALUES ('statfin-municipalities-import',NOW()) ON CONFLICT DO NOTHING;
