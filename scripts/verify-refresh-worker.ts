import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve, basename } from "node:path";
import { randomUUID } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { Client } from "pg";
import { loadLocalDatabase } from "./local-env";
const persistence = mkdtempSync(join(tmpdir(), "suomihaku-refresh-test-"));
const full = process.argv.includes("--full-language");
const base = loadLocalDatabase();
const name = "suomihaku_test_" + randomUUID().replaceAll("-", "");
const uri = new URL(base.connectionString);
uri.pathname = "/" + name;
const admin = new Client({ connectionString: base.connectionString });
await admin.connect();
let child: ReturnType<typeof spawn> | undefined;
let db: Client | undefined;
try {
  await admin.query('CREATE DATABASE "' + name + '"');
  assert.equal(
    spawnSync(
      process.execPath,
      ["node_modules/prisma/build/index.js", "migrate", "deploy"],
      {
        env: { ...process.env, DIRECT_DATABASE_URL: uri.href },
        encoding: "utf8",
      },
    ).status,
    0,
  );
  db = new Client({ connectionString: uri.href });
  await db.connect();
  await db.query(
    `INSERT INTO "JobRun" (id,"jobKey","requestedBy","createdAt",status,"sourceMode") VALUES ('refresh-worker-test','statfin-population-validate','test',NOW(),'queued','fixture')`,
  );
  const env = {
    ...process.env,
    CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_REFRESH_DB: uri.href,
    ENGINEMAILER_API_KEY: "",
    PTV_API_KEY: "",
  };
  child = spawn(
    process.execPath,
    [
      "node_modules/wrangler/bin/wrangler.js",
      "dev",
      full
        ? "tests/workers/full-language.ts"
        : "tests/workers/refresh-rehearsal.ts",
      "--persist-to",
      persistence,
      "--config",
      "wrangler.refresh.jsonc",
      "--port",
      "18889",
      "--test-scheduled",
      "--var",
      "REFRESH_ENABLED:true",
      "--var",
      "REFRESH_HISTORY_ENABLED:true",
    ],
    { env, stdio: ["ignore", "pipe", "pipe"] },
  );
  let logs = "";
  child.stdout?.on("data", (b) => {
    logs = (logs + String(b)).slice(-6000);
  });
  child.stderr?.on("data", (b) => {
    logs = (logs + String(b)).slice(-6000);
  });
  let ready = false;
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch("http://127.0.0.1:18889/");
      if (r.status === 404) {
        ready = true;
        break;
      }
    } catch {}
    await delay(500);
  }
  assert.ok(ready, "Worker starts: " + logs);
  const response = await fetch(
    "http://127.0.0.1:18889/cdn-cgi/handler/scheduled",
  );
  assert.equal(response.status, 200, "scheduled handler: " + logs);
  if (full) {
    const count = await db.query(
      `SELECT count(*)::int AS n FROM "StatisticObservation"`,
    );
    assert.equal(
      count.rows[0].n,
      313326,
      "Full-size snapshot and temporary-capture cleanup: " + logs,
    );
    console.log(
      "PASS full-size 313326-row import and repeated publication/no-op in Workers runtime",
    );
  } else {
    const result = await db.query(
      `SELECT status FROM "JobRun" WHERE id='refresh-worker-test'`,
    );
    assert.equal(
      result.rows[0].status,
      "succeeded",
      "scheduled job runs in real Workers runtime: " + logs,
    );
    assert.equal(
      (
        await db.query(
          `SELECT count(*)::int AS n FROM "AppMetadata" WHERE key='refresh-runner'`,
        )
      ).rows[0].n,
      1,
    );
    const cleanup = await db.query(
      `SELECT value FROM "AppMetadata" WHERE key='job-history-maintenance'`,
    );
    assert.equal(JSON.parse(cleanup.rows[0].value).status, "succeeded");
    const trigger = () =>
      fetch("http://127.0.0.1:18889/cdn-cgi/handler/scheduled");
    await db.query(
      `INSERT INTO "JobRun" (id,"jobKey","requestedBy","createdAt",status,"sourceMode") VALUES ('wake-test','statfin-population-validate','test',NOW(),'queued','fixture')`,
    );
    assert.equal((await trigger()).status, 200);
    assert.equal(
      (await db.query(`SELECT status FROM "JobRun" WHERE id='wake-test'`))
        .rows[0].status,
      "queued",
      "idle tick leaves new jobs queued without database work",
    );
    assert.equal(
      (
        await fetch(
          "http://127.0.0.1:18889/cdn-cgi/handler/scheduled?cron=expire",
        )
      ).status,
      200,
    );
    assert.equal(
      (await db.query(`SELECT status FROM "JobRun" WHERE id='wake-test'`))
        .rows[0].status,
      "succeeded",
      "expired hint resumes admin-enqueued work",
    );
    await db.query(
      `INSERT INTO "JobRun" (id,"jobKey","requestedBy","createdAt",status,"sourceMode") VALUES ('active-one','statfin-population-validate','test',NOW(),'queued','fixture'), ('active-two','statfin-population-import','test',NOW(),'queued','fixture')`,
    );
    assert.equal(
      (
        await fetch(
          "http://127.0.0.1:18889/cdn-cgi/handler/scheduled?cron=expire",
        )
      ).status,
      200,
    );
    assert.equal((await trigger()).status, 200);
    assert.equal(
      (
        await db.query(
          `SELECT count(*)::int AS n FROM "JobRun" WHERE id IN ('active-one','active-two') AND status='succeeded'`,
        )
      ).rows[0].n,
      2,
      "active queue is not delayed by idle hints",
    );
    console.log(
      "PASS idle skip, fixed-deadline wake and consecutive active job ticks",
    );
    console.log(
      "PASS local scheduled Worker, Prisma/Hyperdrive connection, job execution, heartbeat and closed HTTP endpoint",
    );
  }
} finally {
  child?.kill();
  await delay(1000);
  await db?.end();
  assert.match(name, /^suomihaku_test_[a-f0-9]{32}$/);
  assert.notEqual(name, base.database);
  await admin.query('DROP DATABASE IF EXISTS "' + name + '" WITH (FORCE)');
  await admin.end();
  assert.equal(dirname(resolve(persistence)), resolve(tmpdir()));
  assert.ok(basename(persistence).startsWith("suomihaku-refresh-test-"));
  rmSync(persistence, { recursive: true, force: true });
}
