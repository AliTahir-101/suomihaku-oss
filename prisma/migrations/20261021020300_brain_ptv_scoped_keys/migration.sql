CREATE INDEX "BrainPtvDocument_identity_idx" ON "BrainPtvDocument"(id) INCLUDE("serviceId","buildId");
CREATE VIEW brain.ptv_document_keys AS SELECT id AS document_id,"serviceId" AS service_id,"buildId" AS build_id FROM "BrainPtvDocument";
REVOKE ALL ON brain.ptv_document_keys FROM PUBLIC;
