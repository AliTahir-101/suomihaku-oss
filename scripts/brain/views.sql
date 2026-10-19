-- Local rehearsal only. Promote reviewed view definitions through Prisma before deployment.
CREATE SCHEMA IF NOT EXISTS brain;
REVOKE ALL ON SCHEMA brain FROM PUBLIC;
CREATE OR REPLACE VIEW brain.population AS
 SELECT v.id AS version_id,v."sourceUpdatedAt" AS source_updated_at,v."retrievedAt" AS retrieved_at,
 v.metadata->>'classification' AS classification,o."areaCode" AS area_code,o.period,o.value::text,o.status
 FROM public."StatisticDataset" d JOIN public."StatisticVersion" v ON v.id=d."currentVersionId"
 JOIN public."StatisticObservation" o ON o."versionId"=v.id
 WHERE d.key='population-municipalities-2026' AND v."sourceMode"='live'
 AND o."measureCode"='vaerak-vaesto' AND o."languageCode"='SSS' AND o."countryCode"='SSS' AND o."ageCode"='SSS'
 AND v.metadata->'dimensions'->'contentscode'->'category'->'unit'->'vaerak-vaesto'->>'base'='number'
 AND v.metadata->'dimensions'->'contentscode'->'category'->'unit'->'vaerak-vaesto'->>'decimals'='0';
CREATE OR REPLACE VIEW brain.weather_publication AS
 SELECT b.id AS build_id,b.start AS start_day,b.end AS end_day,p."updatedAt" AS published_at
 FROM public."AppMetadata" p JOIN public."WeatherHistoryBuild" b ON b.id=p.value WHERE p.key='weather-history-local';
CREATE OR REPLACE VIEW brain.weather_days AS
 SELECT b.build_id,s."stationId" AS station_id,s.name,s.region,s.latitude,s.longitude,s.periods,d.day,d.mean,d.minimum,d.maximum,d.rain
 FROM brain.weather_publication b JOIN public."WeatherHistoryStation" s ON s."buildId"=b.build_id
 JOIN public."WeatherHistoryDay" d ON d."buildId"=s."buildId" AND d."stationId"=s."stationId";
REVOKE ALL ON ALL TABLES IN SCHEMA brain FROM PUBLIC;
