CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE "AppMetadata" (
  "key" TEXT NOT NULL,
  "value" TEXT NOT NULL,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AppMetadata_pkey" PRIMARY KEY ("key")
);
INSERT INTO "AppMetadata" ("key", "value") VALUES ('schema', 'm1');
