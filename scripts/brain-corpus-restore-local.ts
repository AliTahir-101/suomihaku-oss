import pg from "pg";
import { randomUUID, createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { loadLocalDatabase } from "./local-env";
import { localDatabaseTarget } from "../src/lib/config";
import {
  DATASETS,
  verifyArchive,
  readPart,
  validateRecord,
  canonical,
  eachRow,
  envelope,
  checkDocument,
  diskGuard,
  schemaSignature,
  schemaContract,
  assertSchemaContract,
} from "./corpus-portable";
const local = loadLocalDatabase();
if (process.env.BRAIN_CHAT_ENABLED !== "false")
  throw Error("CORPUS_CHAT_DISABLED_REQUIRED");
if (process.argv.length !== 3)
  throw Error("USAGE_LOCAL_RESTORE_FULL_DIRECTORY");
const directory = resolve(process.argv[2]),
  manifest = await verifyArchive(directory);
if (manifest.profile !== "full") throw Error("CORPUS_TEXT_NEEDS_REEMBEDDING");
const database = "suomihaku_test_" + randomUUID().replaceAll("-", "");
const target = new URL(local.connectionString);
target.pathname = "/" + database;
if (localDatabaseTarget(target.href).database === local.database)
  throw Error("CORPUS_TARGET_COLLISION");
await diskGuard(".", 1024 ** 3);
const admin = new pg.Client({ connectionString: local.connectionString });
await admin.connect();
const db = new pg.Client({ connectionString: target.href });
let connected = false;
const report = {
  at: new Date().toISOString(),
  database,
  directory,
  status: "starting",
  counts: {} as Record<string, number>,
  verifiedDatasets: [] as string[],
  checks: {} as Record<string, unknown>,
};
const deadline = Date.now() + 30 * 60000;
try {
  // Name is generated here, never supplied by the archive or a remote caller. Existing databases are never overwritten.
  await admin.query('CREATE DATABASE "' + database + '"');
  const log = createWriteStream(
    join(directory, "restore-migrations-" + database + ".log"),
    {
      flags: "wx",
    },
  );
  const code = await new Promise<number | null>((resolveCode, reject) => {
    const child = spawn(
      process.execPath,
      ["node_modules/prisma/build/index.js", "migrate", "deploy"],
      {
        env: { ...process.env, DIRECT_DATABASE_URL: target.href },
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    child.stdout.pipe(log, { end: false });
    child.stderr.pipe(log, { end: false });
    child.on("error", reject);
    child.on("exit", resolveCode);
  });
  log.end();
  if (code !== 0) throw Error("CORPUS_RESTORE_MIGRATIONS");
  await db.connect();
  connected = true;
  await db.query("SET statement_timeout='60s'");
  assertSchemaContract(manifest, await schemaContract(db));
  report.checks.migrationHistoryIdentical =
    (await schemaSignature(db)) === manifest.schema;
  report.checks.physicalSchemaIdentical = true;
  await db.query("CREATE SCHEMA corpus_restore");
  await db.query(
    "CREATE TABLE corpus_restore.provenance(id text PRIMARY KEY,record jsonb NOT NULL)",
  );
  const catalogue: Record<string, unknown>[] = [];
  for (const d of DATASETS) {
    let count = 0;
    for (const p of manifest.files.filter((p) => p.dataset === d.name)) {
      if (Date.now() > deadline) throw Error("CORPUS_RESTORE_TIME_BOUND");
      await diskGuard(".");
      const entries = (await readPart(directory, p)).map(
        (r) => validateRecord(r, d).row,
      );
      for (let offset = 0; offset < entries.length; offset += 50) {
        const batch = entries
          .slice(offset, offset + 50)
          .map((row) => ({ ...row }));
        if (d.name === "catalogue")
          for (const row of batch) {
            catalogue.push({ ...row });
            row.currentBuildId = null;
          }
        if (d.auxiliary)
          await db.query(
            "INSERT INTO corpus_restore.provenance(id,record) SELECT r->>'id',r FROM jsonb_array_elements($1::jsonb) r",
            [JSON.stringify(batch)],
          );
        else {
          const cols = d.columns.map((c) => '"' + c + '"').join(",");
          await db.query(
            `INSERT INTO "${d.table}"(${cols}) SELECT ${cols} FROM jsonb_populate_recordset(NULL::"${d.table}",$1::jsonb)`,
            [JSON.stringify(batch)],
          );
        }
        count += batch.length;
      }
    }
    if (count !== manifest.counts[d.name]) throw Error("CORPUS_RESTORE_COUNT");
    report.counts[d.name] = count;
    console.log(JSON.stringify({ restored: d.name, rows: count }));
  }
  // Pointers are invisible to other connections until every digest and integrity check below passes.
  await db.query("BEGIN");
  for (const row of catalogue)
    await db.query(
      'UPDATE "PtvCatalogue" SET "currentBuildId"=$1 WHERE key=$2',
      [row.currentBuildId, row.key],
    );
  for (const d of DATASETS) {
    const digest = createHash("sha256");
    let count = 0;
    await eachRow(
      db,
      d,
      async (row) => {
        if (Date.now() > deadline) throw Error("CORPUS_RESTORE_TIME_BOUND");
        await checkDocument(db, d, row);
        digest.update(canonical(envelope(row, d.name)) + "\n");
        count++;
      },
      true,
    );
    if (
      count !== manifest.counts[d.name] ||
      digest.digest("hex") !== manifest.digests[d.name]
    )
      throw Error("CORPUS_RESTORE_CONTENT_" + d.name);
    report.verifiedDatasets.push(d.name);
  }
  const [counts] = (
    await db.query(
      `SELECT (SELECT count(*)::int FROM "BrainPtvChunk" WHERE tokens IS NULL OR fts IS NULL) AS missing_text_indexes,(SELECT count(*)::int FROM "User") AS accounts,(SELECT count(*)::int FROM "BrainBrowserBudget") AS budget_rows,(SELECT count(*)::int FROM "BrainIngestSource" WHERE enabled) AS enabled_crawlers`,
    )
  ).rows;
  if (
    counts.missing_text_indexes ||
    counts.accounts ||
    counts.budget_rows ||
    counts.enabled_crawlers
  )
    throw Error("CORPUS_RESTORE_ISOLATION");
  report.checks.isolation = counts;
  const [vector] = (
    await db.query(
      'SELECT embedding::text AS vector FROM "BrainPtvChunk" WHERE embedding IS NOT NULL ORDER BY id LIMIT 1',
    )
  ).rows;
  if (vector) {
    const [nearest] = (
      await db.query(
        'SELECT embedding <=> $1::vector AS distance FROM "BrainPtvChunk" WHERE embedding IS NOT NULL ORDER BY embedding <=> $1::vector LIMIT 1',
        [vector.vector],
      )
    ).rows;
    if (!nearest || nearest.distance > 0.00001)
      throw Error("CORPUS_RESTORE_VECTOR_SEARCH");
    report.checks.vectorDistance = nearest.distance;
  }
  report.checks.languages = (
    await db.query(
      'SELECT language,status,count(*)::int AS documents FROM "BrainPtvDocument" GROUP BY language,status ORDER BY language,status',
    )
  ).rows;
  await db.query("COMMIT");
  for (const d of DATASETS.filter((d) => !d.auxiliary))
    await db.query(`ANALYZE "${d.table}"`);
  report.status =
    "restored and exact-content verified locally; no production transfer";
  await writeFile(
    join(directory, "restore-report.json"),
    JSON.stringify(report, null, 2),
    { flag: "wx" },
  );
  await writeFile(
    "artifacts/corpus-restore-latest.json",
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report));
} catch (e) {
  if (connected) await db.query("ROLLBACK").catch(() => {});
  report.status = e instanceof Error ? e.message : "CORPUS_RESTORE_FAILED";
  await writeFile(
    "artifacts/corpus-restore-latest.json",
    JSON.stringify(report, null, 2),
  );
  throw e;
} finally {
  if (connected) await db.end();
  await admin.end();
}
