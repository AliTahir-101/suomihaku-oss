import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import pg from "pg";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { localDatabaseTarget } from "../src/lib/config";
import { loadLocalDatabase } from "./local-env";
import { verifyNationalPtv } from "../tests/integration/national-ptv";
import { verifyPtvBoundedPasses } from "../tests/integration/ptv-bounded-passes";
import { verifyRefreshDiagnostics } from "../tests/integration/refresh-diagnostics";

// This runner never reads a live catalogue or reuses a populated test database.
if (process.argv.length !== 2) throw Error("This command accepts no arguments");
const base = loadLocalDatabase();
const name = "suomihaku_test_" + randomUUID().replaceAll("-", "");
const url = new URL(base.connectionString);
url.pathname = "/" + name;
assert.equal(localDatabaseTarget(url.href).database, name);
assert.notEqual(name, base.database);

process.env.SOURCE_MODE = "fixture";
process.env.AI_MODE = "fake";
process.env.PTV_API_KEY = "";
process.env.ENGINEMAILER_API_KEY = "";
const originalFetch = globalThis.fetch;
globalThis.fetch = async () => {
  throw Error("PTV_TEST_EXTERNAL_FETCH_FORBIDDEN");
};

const admin = new pg.Client({
  connectionString: base.connectionString,
  connectionTimeoutMillis: 5000,
  statement_timeout: 60000,
});
let connected = false;
let created = false;
try {
  await admin.connect();
  connected = true;
  await admin.query('CREATE DATABASE "' + name + '"');
  created = true;
  const migration = spawnSync(
    process.execPath,
    ["node_modules/prisma/build/index.js", "migrate", "deploy"],
    {
      env: {
        ...process.env,
        APP_ENV: "local",
        DIRECT_DATABASE_URL: url.href,
        DATABASE_URL: url.href,
      },
      stdio: "inherit",
      timeout: 120000,
      windowsHide: true,
    },
  );
  assert.equal(migration.status, 0, "empty local database migrations pass");

  const db = new PrismaClient({
    adapter: new PrismaPg({
      connectionString: url.href,
      max: 2,
      connectionTimeoutMillis: 5000,
      statement_timeout: 60000,
    }),
  });
  try {
    const [identity] = await db.$queryRaw<Array<{ database: string }>>`
      SELECT current_database() AS database`;
    assert.equal(
      identity.database,
      name,
      "only the generated database is used",
    );
    assert.equal(
      await db.jobSchedule.count({ where: { enabled: true } }),
      0,
      "migrated schedules must remain disabled",
    );
    assert.ok(
      await db.jobSchedule.findUnique({ where: { key: "ptv-finland-import" } }),
      "migrations seed the national PTV schedule",
    );
    assert.equal(await db.ptvBuild.count(), 0, "no real or copied PTV data");

    // Includes verifyPtvRound3: lease loss, checkpoint resume and pair receipts.
    await verifyNationalPtv(db);
    await verifyPtvBoundedPasses(db);
    await verifyRefreshDiagnostics(db);
    console.log(
      "PASS disposable PTV migrations, national/round-three regressions, bounded passes and persisted refresh diagnostics",
    );
  } finally {
    await db.$disconnect();
  }
} finally {
  globalThis.fetch = originalFetch;
  try {
    if (created) {
      // Only the database successfully created by this invocation may be dropped.
      assert.match(name, /^suomihaku_test_[a-f0-9]{32}$/);
      assert.equal(localDatabaseTarget(url.href).database, name);
      assert.notEqual(name, base.database);
      await admin.query('DROP DATABASE "' + name + '"');
    }
  } finally {
    if (connected) await admin.end();
  }
}
