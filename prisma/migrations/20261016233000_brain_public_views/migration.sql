-- Explicit reviewed public projections. No account, raw payload or staging access.
CREATE VIEW brain.statistics AS
WITH approved(dataset_key, source_url) AS (VALUES
('population-municipalities-2026','https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11ra.px/'),
('population-fi','https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11ra.px/'),
('age-municipalities-2026','https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11ra.px/'),
('language-municipalities-2026','https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11ra.px/'),
('languages-municipalities-2026','https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11rm.px/'),
('economy-employment-live','https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__tyokay/115x.px/'),
('economy-rents-live','https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__asvu/15fa.px/'),
('economy-rent-distribution-live','https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__asvu/15fc.px/'),
('safety-preview-crime-live','https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__rpk/13h4.px/'),
('safety-preview-road-accidents-live','https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__ton/12qh.px/'),
('origins-arrivals-2020-live','https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__muutl/11a9.px/'),
('origins-arrivals-2021-live','https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__muutl/11a9.px/'),
('origins-arrivals-2022-live','https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__muutl/11a9.px/'),
('origins-arrivals-2023-live','https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__muutl/11a9.px/'),
('origins-arrivals-2024-live','https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__muutl/11a9.px/'),
('origins-arrivals-2025-live','https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__muutl/11a9.px/'),
('origins-birth-municipalities-2020-live','https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11rq.px/'),
('origins-birth-municipalities-2021-live','https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11rq.px/'),
('origins-birth-municipalities-2022-live','https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11rq.px/'),
('origins-birth-municipalities-2023-live','https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11rq.px/'),
('origins-birth-municipalities-2024-live','https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11rq.px/'),
('origins-birth-municipalities-2025-live','https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11rq.px/'),
('origins-birth-regions-2020-live','https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11rp.px/'),
('origins-birth-regions-2021-live','https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11rp.px/'),
('origins-birth-regions-2022-live','https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11rp.px/'),
('origins-birth-regions-2023-live','https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11rp.px/'),
('origins-birth-regions-2024-live','https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11rp.px/'),
('origins-birth-regions-2025-live','https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11rp.px/'))
SELECT d.key AS dataset_key,v.id AS version_id,a.source_url,
v."sourceUpdatedAt" AS source_updated_at,v."retrievedAt" AS retrieved_at,
v.metadata->>'classification' AS classification,
o."areaCode" AS area_code,o.period,o."measureCode" AS measure_code,
o."languageCode" AS language_code,o."countryCode" AS country_code,o."ageCode" AS age_code,
o.value::text AS value,o.status,
v.metadata->'dimensions'->'contentscode'->'category'->'label'->>split_part(o."measureCode",':',1) AS measure_label,
v.metadata->'dimensions'->'contentscode'->'category'->'unit'->split_part(o."measureCode",':',1)->>'base' AS unit
FROM approved a JOIN public."StatisticDataset" d ON d.key=a.dataset_key
JOIN public."StatisticVersion" v ON v.id=d."currentVersionId" AND v."datasetKey"=d.key
JOIN public."StatisticObservation" o ON o."versionId"=v.id
WHERE v."sourceMode"='live';

CREATE VIEW brain.service_directory AS
SELECT e."contentId" AS service_id,e.name,e."areaType" AS area_type,
e.municipalities,e.regions,e.counties,b.id AS build_id,b."publishedAt" AS published_at
FROM public."PtvCatalogue" c JOIN public."PtvBuild" b ON b.id=c."currentBuildId" AND b."catalogueKey"=c.key
JOIN public."PtvEntity" e ON e."buildId"=b.id
WHERE c.key='finland-v1-live' AND b.status='published' AND e.entity='service';
REVOKE ALL ON brain.statistics,brain.service_directory FROM PUBLIC;
-- Deployment grants are explicit and separate; this migration creates no login.

-- Published public service descriptions and contact channels are authorized.
-- Project known provider fields; never expose the entire payload or ingestion state.
CREATE VIEW brain.service_content AS
SELECT e.entity,e."contentId" AS content_id,e."serviceId" AS service_id,e."channelId" AS channel_id,
b.id AS build_id,b."publishedAt" AS snapshot_published_at,
jsonb_build_object('languageVersions', (SELECT coalesce(jsonb_object_agg(l.key,(SELECT coalesce(jsonb_object_agg(f.key,f.value),'{}'::jsonb) FROM jsonb_each(l.value) f WHERE f.key IN ('name','summary','description','instructions','conditions','phoneNumbers','contactPhoneNumbers','supportPhoneNumbers','contactEmails','supportEmails','email','webAddress','contactWebPages','chargeTypeAdditionalInformation'))), '{}'::jsonb) FROM jsonb_each(CASE WHEN jsonb_typeof(e.payload->'languageVersions')='object' THEN e.payload->'languageVersions' ELSE '{}'::jsonb END) l WHERE l.key IN ('en','fi','sv','ru') AND jsonb_typeof(l.value)='object'),
 'serviceLanguages',e.payload->'serviceLanguages','serviceChannelType',e.payload->'serviceChannelType',
 'location',e.payload->'location','contactAddresses',e.payload->'contactAddresses',
 'serviceHours',e.payload->'serviceHours','chargeType',e.payload->'chargeType',
 'publishedAt',e.payload->'publishedAt') AS content
FROM public."PtvCatalogue" c JOIN public."PtvBuild" b ON b.id=c."currentBuildId" AND b."catalogueKey"=c.key
JOIN public."PtvEntity" e ON e."buildId"=b.id
WHERE c.key='finland-v1-live' AND b.status='published' AND e.entity IN ('service','service-channel','connection');
REVOKE ALL ON brain.service_content FROM PUBLIC;
