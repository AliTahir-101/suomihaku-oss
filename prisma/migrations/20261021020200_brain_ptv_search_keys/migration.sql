-- Search-only index keys, derived exclusively from public PTV records. No text,
-- contacts, accounts or credentials. Answer evidence still joins the current
-- published service_passages view, excluding withdrawn/old/held documents.
CREATE VIEW brain.ptv_search_keys AS SELECT "documentId" AS document_id,ordinal,language,tokens,fts FROM "BrainPtvChunk";
REVOKE ALL ON brain.ptv_search_keys FROM PUBLIC;
