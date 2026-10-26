import pg from "pg";
import { createHash, randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { loadLocalDatabase } from "./local-env";
import {
  DATASETS,
  PartWriter,
  eachRow,
  envelope,
  checkDocument,
  diskGuard,
  schemaSignature,
  schemaContract,
  canonical,
  hash,
  makeDirectories,
  verifyArchive,
  type Manifest,
} from "./corpus-portable";
const local = loadLocalDatabase();
if (process.env.BRAIN_CHAT_ENABLED !== "false")
  throw Error("CORPUS_CHAT_DISABLED_REQUIRED");
const db = new pg.Client({ connectionString: local.connectionString });
const root = resolve(
  "artifacts/corpus-v3-" +
    new Date().toISOString().replace(/[:.]/g, "-") +
    "-" +
    randomUUID().slice(0, 8),
);
await diskGuard("artifacts");
await makeDirectories(root);
await db.connect();
const deadline = Date.now() + 30 * 60000;
const args = process.argv.slice(2);
if (args.some(arg => arg !== "--text-only") || args.length > 1)
  throw Error("CORPUS_EXPORT_ARGUMENTS");
const writers = args.includes("--text-only")
  ? [new PartWriter(join(root, "text"), "text")]
  : [new PartWriter(join(root, "full"), "full"), new PartWriter(join(root, "text"), "text")];
let locked = false;
try {
  locked = (await db.query("SELECT pg_try_advisory_lock(747299) AS locked"))
    .rows[0].locked;
  if (!locked) throw Error("CORPUS_EXPORT_ALREADY_ACTIVE");
  await db.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await db.query("SET LOCAL statement_timeout='30s'");
  await db.query("SET LOCAL idle_in_transaction_session_timeout='60s'");
  const snapshotAt = (
    await db.query("SELECT transaction_timestamp() AS at")
  ).rows[0].at.toISOString();
  const contract = await schemaContract(db);
  const schema = await schemaSignature(db),
    counts: Record<string, number> = {},
    digests = [{}, {}] as Record<string, string>[],
    spaces = new Set<string>();
  for (const d of DATASETS) {
    const hashes = writers.map(() => createHash("sha256"));
    let count = 0;
    await eachRow(db, d, async (row) => {
      if (Date.now() > deadline) throw Error("CORPUS_EXPORT_TIME_BOUND");
      await checkDocument(db, d, row);
      if (typeof row.space === "string") spaces.add(row.space);
      const record = envelope(row, d.name);
      for (const [i, w] of writers.entries())
        hashes[i].update(await w.add(record, d));
      count++;
    });
    for (const [i, w] of writers.entries()) {
      await w.flush(d.name);
      digests[i][d.name] = hashes[i].digest("hex");
    }
    counts[d.name] = count;
    console.log(JSON.stringify({ dataset: d.name, rows: count }));
  }
  await db.query("COMMIT");
  for (const [i, w] of writers.entries()) {
    const manifest: Manifest = {
      format: "suomihaku-public-corpus-v3",
      profile: w.profile,
      snapshotAt,
      schema,
      schemaContract: contract,
      schemaContractHash: hash(canonical(contract)),
      counts,
      digests: digests[i],
      spaces: [...spaces].sort(),
      files: w.files,
      notes: [
        "Consistent read-only snapshot; ingestion may continue. This snapshot does not claim the ingestion queue or PTV vector indexing is complete.",
        "Public web sources, original chunks, current published PTV directory and descriptions, selection decisions and saved-source provenance only. No accounts, chats, secrets, browser budgets or active crawler leases.",
        "Original freshness dates and held/pending status are retained. Source policy at export is not a perpetual reuse grant; recheck policy and freshness before production.",
        "Full vectors require the exact stored embedding space. Text profile has no vectors and is for re-embedding; it must never be activated as a complete vector index.",
        "Generated tsvector columns are rebuilt by Prisma-owned schema. PTV catalogue is published only after complete restore validation.",
        "Each part <=8 MiB raw; each volume <=1 GiB raw; <=16 volumes per profile; 2 MiB per record; owner-approved local disk reserve. Incomplete exports have no READY.json.",
        "Production transfer requires owner review; this tool does not connect to production.",
      ],
    };
    await writeFile(
      join(w.directory, "manifest.json"),
      JSON.stringify(manifest, null, 2),
      { flag: "wx" },
    );
    await verifyArchive(w.directory);
  }
  await writeFile(
    join(root, "READY.json"),
    JSON.stringify(
      { snapshotAt, profiles: writers.map(w => w.profile), counts, verified: true },
      null,
      2,
    ),
    { flag: "wx" },
  );
  await writeFile(
    "artifacts/corpus-export-latest.json",
    JSON.stringify(
      {
        root,
        snapshotAt,
        counts,
        profiles: writers.map((w) => ({
          profile: w.profile,
          parts: w.files.length,
          rawBytes: w.files.reduce((n, f) => n + f.rawBytes, 0),
          gzipBytes: w.files.reduce((n, f) => n + f.gzipBytes, 0),
        })),
      },
      null,
      2,
    ),
  );
  console.log(
    JSON.stringify({
      root,
      status: "verified " + writers.map(w => w.profile).join(" and ") + " snapshots",
      counts,
    }),
  );
} catch (e) {
  await db.query("ROLLBACK").catch(() => {});
  throw e;
} finally {
  await db.end();
}
