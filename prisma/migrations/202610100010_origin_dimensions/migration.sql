ALTER TABLE "StatisticObservation" ADD COLUMN "countryCode" TEXT NOT NULL DEFAULT 'SSS', ADD COLUMN "ageCode" TEXT NOT NULL DEFAULT 'SSS';
DROP INDEX "StatisticObservation_dimensions_key";
CREATE UNIQUE INDEX "StatisticObservation_dimensions_key" ON "StatisticObservation"("versionId","areaCode","measureCode","languageCode","countryCode","ageCode","period");
INSERT INTO "JobSchedule" ("key","enabled","intervalHours","sourceMode","updatedAt") VALUES
('statfin-origins-arrivals',false,720,'fixture',NOW()),
('statfin-origins-birth-regions',false,720,'fixture',NOW()),
('statfin-origins-birth-municipalities',false,720,'fixture',NOW());
