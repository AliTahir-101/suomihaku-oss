-- Index only provider-declared discovery arrays, not the full PTV payload.
CREATE INDEX "PtvEntity_service_classes_idx" ON "PtvEntity" USING GIN ((payload #> ARRAY['serviceClasses']::text[])) WHERE entity = 'service';
CREATE INDEX "PtvEntity_service_languages_idx" ON "PtvEntity" USING GIN ((payload #> ARRAY['serviceLanguages']::text[])) WHERE entity = 'service';
