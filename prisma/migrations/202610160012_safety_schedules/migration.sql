-- Register disabled; owner-approved activation occurs only after verified imports.
INSERT INTO "JobSchedule" ("key","updatedAt","intervalHours","enabled","sourceMode") VALUES
('statfin-crime-import',NOW(),168,false,'live'),
('statfin-road-accidents-import',NOW(),168,false,'live') ON CONFLICT DO NOTHING;
