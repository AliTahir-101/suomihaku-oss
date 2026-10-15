-- Safe by default: enable only after owner review and initial history import.
INSERT INTO "JobSchedule" ("key", "enabled", "intervalHours", "sourceMode", "nextRunAt", "updatedAt")
VALUES ('fmi-weather-history', false, 24, 'live', NOW() + INTERVAL '1 day', NOW())
ON CONFLICT ("key") DO NOTHING;
