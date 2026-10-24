-- Expose only the single AI settings record for runtime writes.
-- WITH CHECK OPTION prevents changing the key or inserting other metadata.
CREATE VIEW brain.chat_settings AS
 SELECT "key", "value", "updatedAt" FROM public."AppMetadata"
 WHERE "key" = 'brain-search-settings'
 WITH CASCADED CHECK OPTION;
REVOKE ALL ON brain.chat_settings FROM PUBLIC;
DO $access$
BEGIN
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='suomihaku_web') THEN
  GRANT USAGE ON SCHEMA brain TO suomihaku_web;
  GRANT SELECT ON brain.population, brain.weather_publication, brain.weather_days,
    brain.statistics TO suomihaku_web;
  GRANT SELECT ON public."BrainCorpusGeneration", public."BrainCorpusRecord",
    public."BrainQwenVector" TO suomihaku_web;
  GRANT SELECT, INSERT, UPDATE ON brain.chat_settings TO suomihaku_web;
 END IF;
END
$access$;
