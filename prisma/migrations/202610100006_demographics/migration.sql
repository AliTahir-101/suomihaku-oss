ALTER TABLE "StatisticObservation" ADD COLUMN "measureCode" TEXT NOT NULL DEFAULT 'vaerak-vaesto';
ALTER TABLE "StatisticObservation" ALTER COLUMN "value" TYPE DECIMAL(21,1);
DROP INDEX "StatisticObservation_versionId_areaCode_period_key";
CREATE UNIQUE INDEX "StatisticObservation_versionId_areaCode_measureCode_period_key" ON "StatisticObservation"("versionId","areaCode","measureCode","period");
ALTER TABLE "StatisticObservation" ADD CONSTRAINT "StatisticObservation_measure_value_check" CHECK (
 ("measureCode" IN ('vaesto_alle15_p','vaesto_15_64_p','vaesto_yli64_p') AND ("value" IS NULL OR "value" BETWEEN 0 AND 100))
 OR ("measureCode" IN ('vaerak-vaesto','vaesto_kieli_fi','vaesto_kieli_sv','vaesto_kieli_se','vaesto_kieli_ulk') AND ("value" IS NULL OR "value" = TRUNC("value")))
);
INSERT INTO "JobSchedule" ("key","updatedAt") VALUES ('statfin-age-import',NOW()),('statfin-language-import',NOW()) ON CONFLICT DO NOTHING;
