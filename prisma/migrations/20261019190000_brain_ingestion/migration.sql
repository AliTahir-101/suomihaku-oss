CREATE TABLE "BrainIngestSource" ("id" TEXT PRIMARY KEY, "enabled" BOOLEAN NOT NULL DEFAULT false);
CREATE TABLE "BrainIngestNode" (
 "id" TEXT PRIMARY KEY, "sourceId" TEXT NOT NULL REFERENCES "BrainIngestSource"("id"),
 "url" TEXT NOT NULL, "kind" TEXT NOT NULL CHECK ("kind" IN ('robots','sitemap','page')),
 "depth" INTEGER NOT NULL DEFAULT 0 CHECK ("depth" BETWEEN 0 AND 4),
 "state" TEXT NOT NULL DEFAULT 'queued' CHECK ("state" IN ('queued','leased','ready','retry','blocked')),
 "dueAt" TIMESTAMPTZ(3) NOT NULL DEFAULT now(), "leaseUntil" TIMESTAMPTZ(3), "claim" TEXT,
 "attempts" INTEGER NOT NULL DEFAULT 0, "etag" TEXT, "modified" TEXT, "lastmod" TIMESTAMPTZ(3),
 "checkedAt" TIMESTAMPTZ(3), "indexedAt" TIMESTAMPTZ(3), "error" TEXT,
 "discoveredAt" TIMESTAMPTZ(3) NOT NULL DEFAULT now(), UNIQUE ("sourceId","url")
);
CREATE INDEX "BrainIngestNode_state_dueAt_idx" ON "BrainIngestNode"("state","dueAt");
CREATE TABLE "BrainBrowserBudget" (
 "id" TEXT PRIMARY KEY, "startsAt" TIMESTAMPTZ(3) NOT NULL, "endsAt" TIMESTAMPTZ(3) NOT NULL,
 "limitMs" INTEGER NOT NULL CHECK ("limitMs" > 0 AND "limitMs" <= 28800000),
 "baselineMs" INTEGER NOT NULL CHECK ("baselineMs" >= 0), "halted" BOOLEAN NOT NULL DEFAULT false,
 CHECK ("endsAt" > "startsAt" AND "endsAt" - "startsAt" <= INTERVAL '32 days')
);
CREATE TABLE "BrainBrowserReservation" (
 "id" TEXT PRIMARY KEY, "budgetId" TEXT NOT NULL REFERENCES "BrainBrowserBudget"("id"),
 "purpose" TEXT NOT NULL CHECK ("purpose" IN ('ingestion','interactive')),
 "chargedMs" INTEGER NOT NULL CHECK ("chargedMs" >= 0), "settled" BOOLEAN NOT NULL DEFAULT false,
 "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT now()
);
CREATE INDEX "BrainBrowserReservation_budgetId_idx" ON "BrainBrowserReservation"("budgetId");
INSERT INTO "JobSchedule" ("key","enabled","intervalHours","nextRunAt","updatedAt","revision","sourceMode")
VALUES ('brain-source-ingestion',false,24,now(),now(),0,'live');
