import { verifyWeatherBatch } from "../tests/integration/weather-batch";
import { verifyRetentionRole } from "../tests/integration/retention-role";
import { verifyRefreshGuards } from "../tests/integration/refresh-guards";
import { verifyBrainPtv } from "../tests/integration/brain-ptv";
import { verifyBrainIngestion } from "../tests/integration/brain-ingestion";
import { verifyWeatherComparison } from "../tests/integration/weather-comparison";
import { verifyWeatherHistory } from "../tests/integration/weather-history";
import { verifyWeatherNightly } from "../tests/integration/weather-nightly";
import { verifyRefreshDiagnostics } from "../tests/integration/refresh-diagnostics";
import { verifyEconomy } from "../tests/integration/economy";
import { verifyProviderAddresses } from "../tests/integration/provider-addresses";
import { verifyJobHistory } from "../tests/integration/job-history";
import { verifyRelatedCache } from "../tests/integration/related-cache";
import { verifySnapshotAudit } from "../tests/integration/snapshot-audit";
import { verifyComparison } from "../tests/integration/comparison";
import { verifyConnectionRecovery } from "../tests/integration/connection-recovery";
import { verifyReadBudgets } from "../tests/integration/read-budgets";
import { verifyOrigins } from "../tests/integration/origins";
import { verifyNationalPtv } from "../tests/integration/national-ptv";
import { verifyPtvBoundedPasses } from "../tests/integration/ptv-bounded-passes";
import { verifyDirectoryLanguages } from "../tests/integration/directory-languages";
import { verifyDemographics } from "../tests/integration/demographics";
import { verifyStatistics } from "../tests/integration/statistics";
import { verifyIdentityJobs } from "../tests/integration/identity-jobs";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import pg from "pg";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { loadLocalDatabase } from "./local-env";
import { localDatabaseTarget } from "../src/lib/config";
import { productionEmbeddingRevision } from "../src/lib/brain/embedding-contract";

const base = loadLocalDatabase();
// Brain code has no default or fallback provider: computing the vector-space
// identifier validates the production embedding profile. Fixtures inject their
// own saver, so these offline placeholder credentials are never dispatched.
process.env.BRAIN_EMBEDDING_PROVIDER = "cloudflare";
process.env.BRAIN_REMOTE_EMBEDDINGS_ENABLED = "true";
process.env.BRAIN_EMBEDDING_REVISION = productionEmbeddingRevision;
process.env.CF_ACCOUNT_ID ??= "a".repeat(32);
process.env.CF_AI_TOKEN ??= "offline-placeholder-never-dispatched";
const name = "suomihaku_test_" + randomUUID().replaceAll("-", "");
const url = new URL(base.connectionString);
url.pathname = "/" + name;
const disposable = localDatabaseTarget(url.href);
assert.notEqual(disposable.database, base.database);
const admin = new pg.Client({ connectionString: base.connectionString });
await admin.connect();
let created = false;
try {
  await admin.query('CREATE DATABASE "' + name + '"');
  created = true;
  const migration = spawnSync(
    process.execPath,
    ["node_modules/prisma/build/index.js", "migrate", "deploy"],
    {
      env: { ...process.env, DIRECT_DATABASE_URL: url.href },
      stdio: "inherit",
    },
  );
  assert.equal(
    migration.status,
    0,
    "committed migrations apply to an empty database",
  );
  const readQueries: string[] = [];
  let captureReadQueries = false;
  const db = new PrismaClient({
    log: [{ level: "query", emit: "event" }],
    adapter: new PrismaPg({ connectionString: url.href, max: 2 }),
  });
  db.$on("query", (event) => {
    if (captureReadQueries) readQueries.push(event.query);
  });
  try {
    assert.equal(
      (await db.appMetadata.findUnique({ where: { key: "schema" } }))?.value,
      "m1",
    );
    await db.appMetadata.create({
      data: { key: "integration-roundtrip", value: "local" },
    });
    assert.equal(
      (
        await db.appMetadata.findUnique({
          where: { key: "integration-roundtrip" },
        })
      )?.value,
      "local",
    );
    await assert.rejects(
      db.$transaction(async (tx) => {
        await tx.appMetadata.create({
          data: { key: "rolled-back", value: "never committed" },
        });
        throw new Error("Intentional rollback");
      }),
    );
    assert.equal(
      await db.appMetadata.findUnique({ where: { key: "rolled-back" } }),
      null,
    );
    const extension = await db.$queryRaw<
      Array<{ extname: string }>
    >`SELECT extname FROM pg_extension WHERE extname = 'vector'`;
    assert.equal(extension[0]?.extname, "vector");
    await verifyBrainIngestion(db);
    await verifySnapshotAudit(db, url.href);
    await verifyIdentityJobs(db);
    await verifyRefreshDiagnostics(db);
    await verifyRefreshGuards(db);
    await verifyRetentionRole(db);
    await verifyJobHistory(db);
    await verifyWeatherHistory(db);
    await verifyWeatherNightly(db);
    captureReadQueries = true;
    await verifyWeatherBatch(db, readQueries);
    captureReadQueries = false;
    captureReadQueries = true;
    await verifyWeatherComparison(db, readQueries);
    captureReadQueries = false;
    await verifyProviderAddresses(db);
    await verifyStatistics(db);
    await verifyEconomy(db);
    await verifyDemographics(db);
    await verifyDirectoryLanguages(db);
    await verifyComparison(db);
    await verifyNationalPtv(db);
    await verifyPtvBoundedPasses(db);
    await verifyBrainPtv(db);
    await verifyConnectionRecovery(db);
    await verifyOrigins(db);
    captureReadQueries = true;
    await verifyReadBudgets(db, readQueries);
    await verifyRelatedCache(db, readQueries);
    captureReadQueries = false;
  } finally {
    await db.$disconnect();
  }
  console.log(
    "PASS empty database migration, Prisma round trip, transaction rollback and pgvector",
  );
} finally {
  if (created) {
    // Only this invocation's strictly generated, local test database may be dropped.
    assert.match(name, /^suomihaku_test_[a-f0-9]{32}$/);
    assert.equal(localDatabaseTarget(url.href).database, name);
    assert.notEqual(name, base.database);
    await admin.query('DROP DATABASE "' + name + '"');
  }
  await admin.end();
}
