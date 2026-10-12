// A single-dataset refresh. No accounts, jobs, PTV rows or other statistics are copied.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { Client } from "pg";
import { loadLocalDatabase } from "./local-env";
import { validateTargets } from "./data-transfer/transfer";
const key = "languages-municipalities-2026";
async function hidden() {
  assert.ok(process.stdin.isTTY, "Interactive credential input required");
  process.stdin.setRawMode(true);
  process.stdin.resume();
  console.log("Ready for hidden database connection input.");
  return new Promise<string>((resolve, reject) => {
    let value = "";
    const read = (chunk: Buffer) => {
      for (const c of chunk.toString()) {
        if (c === "\r" || c === "\n" || c === "\u0003") {
          process.stdin.off("data", read);
          process.stdin.setRawMode(false);
          process.stdin.pause();
          if (c === "\u0003") reject(Error("Cancelled"));
          else resolve(value);
          return;
        }
        value += c;
      }
    };
    process.stdin.on("data", read);
  });
}
const local = loadLocalDatabase();
const rehearsal = process.argv.includes("--rehearse");
assert.ok(rehearsal || process.argv.includes("--production"));
const source = new Client({ connectionString: local.connectionString });
await source.connect();
let target: Client | undefined;
let testName: string | undefined;
try {
  let uri: string;
  if (rehearsal) {
    testName = "suomihaku_test_" + randomUUID().replaceAll("-", "");
    await source.query('CREATE DATABASE "' + testName + '"');
    const url = new URL(local.connectionString);
    url.pathname = "/" + testName;
    uri = url.href;
    const migration = spawnSync(
      process.execPath,
      ["node_modules/prisma/build/index.js", "migrate", "deploy"],
      { env: { ...process.env, DIRECT_DATABASE_URL: uri }, encoding: "utf8" },
    );
    assert.equal(migration.status, 0, "Rehearsal schema migration failed");
  } else {
    uri = await hidden();
    validateTargets(local.connectionString, uri, false, true);
  }
  target = new Client({ connectionString: uri });
  await target.connect();
  await source.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  const {
    rows: [v],
  } = await source.query(
    `SELECT v.* FROM "StatisticVersion" v JOIN "StatisticDataset" d ON d."currentVersionId"=v.id WHERE d.key=$1`,
    [key],
  );
  assert.equal(v.sourceMode, "live");
  assert.equal(v.metadata.completeClassification, true);
  const checksum = `SELECT count(*)::int AS count,md5(string_agg(md5(row_to_json(t)::text),'' ORDER BY coordinate COLLATE "C")) AS checksum FROM "StatisticObservation" t WHERE "versionId"=$1`;
  const expected = (await source.query(checksum, [v.id])).rows[0];
  assert.ok(expected.count > 300000 && expected.count <= 1545000);
  await target.query("BEGIN");
  await target.query("SELECT pg_advisory_xact_lock(hashtext($1))", [key]);
  await target.query(
    `INSERT INTO "StatisticDataset" (key) VALUES ($1) ON CONFLICT DO NOTHING`,
    [key],
  );
  const previous = (
    await target.query(
      `SELECT "currentVersionId" FROM "StatisticDataset" WHERE key=$1 FOR UPDATE`,
      [key],
    )
  ).rows[0].currentVersionId;
  await target.query(
    `INSERT INTO "StatisticVersion" (id,"datasetKey","contentHash","sourceMode","sourceUpdatedAt","retrievedAt",metadata) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (id) DO NOTHING`,
    [
      v.id,
      key,
      v.contentHash,
      v.sourceMode,
      v.sourceUpdatedAt,
      v.retrievedAt,
      v.metadata,
    ],
  );
  await source.query(
    `DECLARE language_rows NO SCROLL CURSOR FOR SELECT * FROM "StatisticObservation" WHERE "versionId"='${v.id.replaceAll("'", "''")}' ORDER BY coordinate COLLATE "C"`,
  );
  let copied = 0;
  while (true) {
    const batch = (await source.query("FETCH 2000 FROM language_rows")).rows;
    if (!batch.length) break;
    await target.query(
      `INSERT INTO "StatisticObservation" SELECT * FROM jsonb_populate_recordset(NULL::"StatisticObservation",$1::jsonb) ON CONFLICT ("versionId",coordinate) DO NOTHING`,
      [JSON.stringify(batch)],
    );
    copied += batch.length;
  }
  assert.equal(copied, expected.count);
  assert.deepEqual((await target.query(checksum, [v.id])).rows[0], expected);
  if (rehearsal || process.argv.includes("--publish")) {
    await target.query(
      `UPDATE "StatisticDataset" SET "currentVersionId"=$2,"lastCheckedAt"=NOW() WHERE key=$1`,
      [key, v.id],
    );
  }
  await target.query("COMMIT");
  await source.query("COMMIT");
  const report = {
    rehearsal,
    versionId: v.id,
    previousVersionId: previous,
    copied,
    ...expected,
    published: rehearsal || process.argv.includes("--publish"),
  };
  if (rehearsal) {
    // Prove rollback leaves the committed pointer unchanged.
    await target.query("BEGIN");
    await target.query(
      `UPDATE "StatisticDataset" SET "currentVersionId"=NULL WHERE key=$1`,
      [key],
    );
    await target.query("ROLLBACK");
    assert.equal(
      (
        await target.query(
          `SELECT "currentVersionId" FROM "StatisticDataset" WHERE key=$1`,
          [key],
        )
      ).rows[0].currentVersionId,
      v.id,
    );
  }
  await writeFile(
    rehearsal
      ? ".git/language-refresh-rehearsal.json"
      : ".git/language-refresh-production.json",
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report));
} catch {
  if (target) await target.query("ROLLBACK").catch(() => {});
  await source.query("ROLLBACK").catch(() => {});
  console.error("Language refresh failed; publication rolled back.");
  process.exitCode = 1;
} finally {
  if (target) await target.end();
  if (testName) await source.query('DROP DATABASE "' + testName + '"');
  await source.end();
}
