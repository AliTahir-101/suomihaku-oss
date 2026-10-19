CREATE OR REPLACE VIEW brain.service_directory AS
SELECT e."contentId" AS service_id,e.name,e."areaType" AS area_type,
e.municipalities,e.regions,e.counties,b.id AS build_id,b."publishedAt" AS published_at,e."searchText" AS search_text
FROM public."PtvCatalogue" c JOIN public."PtvBuild" b ON b.id=c."currentBuildId" AND b."catalogueKey"=c.key
JOIN public."PtvEntity" e ON e."buildId"=b.id
WHERE c.key='finland-v1-live' AND b.status='published' AND e.entity='service';
CREATE VIEW brain.legacy_services AS
SELECT c.key AS catalogue_key,v.id AS version_id,v."retrievedAt" AS retrieved_at,r."contentId" AS content_id,
r."organizationId" AS organization_id,r.name,r.summary,r.description,r.instructions,r.conditions,
r."chargeType" AS charge_type,r."chargeInformation" AS charge_information,r."serviceType" AS service_type,
r."publishedAt" AS published_at,r."serviceLanguages" AS service_languages,r.municipalities,r.classifications
FROM public."ServiceCatalogue" c JOIN public."ServiceVersion" v ON v.id=c."currentVersionId" AND v."catalogueKey"=c.key
JOIN public."ServiceRecord" r ON r."versionId"=v.id WHERE v."sourceMode"='live';
REVOKE ALL ON brain.legacy_services FROM PUBLIC;
