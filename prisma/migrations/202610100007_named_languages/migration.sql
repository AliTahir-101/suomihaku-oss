ALTER TABLE "StatisticObservation" ADD COLUMN "languageCode" TEXT NOT NULL DEFAULT 'SSS';
DROP INDEX "StatisticObservation_versionId_areaCode_measureCode_period_key";
CREATE UNIQUE INDEX "StatisticObservation_dimensions_key" ON "StatisticObservation"("versionId","areaCode","measureCode","languageCode","period");
ALTER TABLE "StatisticObservation" DROP CONSTRAINT "StatisticObservation_value_check";
ALTER TABLE "StatisticObservation" ADD CONSTRAINT "StatisticObservation_value_check" CHECK (("status" IN ('missing','suppressed') AND "value" IS NULL) OR ("status"='observed' AND "value" IS NOT NULL AND "value">=0));
INSERT INTO "JobSchedule" ("key","updatedAt") VALUES ('statfin-languages-import',NOW()) ON CONFLICT DO NOTHING;
