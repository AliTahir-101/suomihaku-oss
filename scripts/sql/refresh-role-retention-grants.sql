-- NOT APPLIED - owner must review and run manually as the table owner
GRANT SELECT (id, expires), DELETE ON "Session" TO suomihaku_refresh;
GRANT SELECT (expires), DELETE ON "VerificationToken" TO suomihaku_refresh;
GRANT SELECT (expires), DELETE ON "RateBucket" TO suomihaku_refresh;
GRANT DELETE ON "AuditEvent" TO suomihaku_refresh;   -- SELECT already table-level
REVOKE UPDATE ON "AuditEvent" FROM suomihaku_refresh;
GRANT DELETE ON "PtvBuild" TO suomihaku_refresh;      -- national-import.ts publish-unchanged path

-- Verification: counts/privileges only, never row contents.
-- SELECT count(*) AS missing_deletes FROM
-- (VALUES ('Session'),('VerificationToken'),('RateBucket'),('AuditEvent'),('PtvBuild')) t(name)
-- WHERE NOT has_table_privilege('suomihaku_refresh',format('%I',name),'DELETE');
-- SELECT count(*) AS missing_reads FROM
-- (VALUES ('Session','id'),('Session','expires'),('VerificationToken','expires'),('RateBucket','expires')) t(name,col)
-- WHERE NOT has_column_privilege('suomihaku_refresh',format('%I',name),col,'SELECT');
-- SELECT count(*) AS unexpected_sensitive_reads FROM
-- (VALUES ('Session','sessionToken'),('VerificationToken','token'),('VerificationToken','identifier'),('RateBucket','key')) t(name,col)
-- WHERE has_column_privilege('suomihaku_refresh',format('%I',name),col,'SELECT');
-- SELECT count(*) AS unexpected_updates FROM
-- (VALUES ('Session','expires'),('AuditEvent','createdAt')) t(name,col)
-- WHERE has_column_privilege('suomihaku_refresh',format('%I',name),col,'UPDATE');
