/** Local release-preparation adapter. Never called from an app build or request. */
import pg from "pg";
import { Prisma } from "@prisma/client";
import { randomUUID, createHash } from "node:crypto";
import {
  readFile,
  writeFile,
  mkdir,
  readdir,
  rename,
  open,
  unlink,
} from "node:fs/promises";
import { join, resolve } from "node:path";
import { spawn } from "node:child_process";
import { localDatabaseTarget } from "../src/lib/config";
import { describeSchema } from "../src/lib/brain/database-catalogue";
import {
  semanticCatalogue,
  semanticCatalogueVersion,
} from "../src/lib/brain/semantic-catalogue";
import dictionary from "../src/lib/brain/data-dictionary.json";
import { checkDictionary } from "../src/lib/brain/catalogue-check";
import { checkPublicAudit } from "../src/lib/brain/public-audit";
import { reviewedRagCorpus } from "../src/lib/brain/rag-corpus";
import {
  chunkDocuments,
  corpusFingerprint,
  type RagIndex,
} from "../src/lib/brain/rag";
import { embeddingRequest } from "../src/lib/brain/embedding-contract";
import {
  ptvDescription,
  ptvDocumentId,
} from "../src/lib/brain/ptv-description";
import {
  DATASETS,
  canonical,
  hash,
  verifyArchive,
  readPart,
  validateRecord,
  eachRow,
  envelope,
  checkDocument,
  diskGuard,
  schemaContract,
  assertSchemaContract,
  type Manifest,
  type Part,
} from "./corpus-portable";

export type Preparation = {
  version: 1;
  run: string;
  database: string;
  archive: string;
  manifestHash: string;
  codeHash: string;
  space: string;
  mode: "reuse" | "reembed";
};
export type PrepareOptions = {
  run: string;
  archive: string;
  sourceUrl: string;
  mode: "reuse" | "reembed";
  maxUnits?: number;
  fault?: "before-part-commit" | "after-part-commit";
};
const ledger = "brain-preparation:v1:";
const stateKey = ledger + "binding";
const lockKey = 747303;

export function checkedRun(run: string) {
  if (!/^[a-z][a-z0-9-]{0,63}$/.test(run)) throw Error("PREPARATION_RUN_NAME");
  return run;
}
export function candidateUrl(source: string, database: string) {
  const local = localDatabaseTarget(source);
  if (
    !/^suomihaku_test_[a-f0-9]{32}$/.test(database) ||
    database === local.database
  )
    throw Error("PREPARATION_TARGET_ISOLATION");
  const url = new URL(source);
  url.pathname = "/" + database;
  localDatabaseTarget(url.href);
  return url.href;
}
export function assertBinding(saved: Preparation, expected: Preparation) {
  if (canonical(saved) !== canonical(expected))
    throw Error("PREPARATION_INPUT_CHANGED_NEW_RUN_REQUIRED");
}
export function checkedVectors(vectors: number[][], count: number) {
  if (
    vectors.length !== count ||
    vectors.some(
      (v) =>
        v.length !== 768 ||
        !v.every(Number.isFinite) ||
        !v.some((n) => n !== 0),
    )
  )
    throw Error("PREPARATION_VECTOR_INVALID");
}
export function contentInvariant(
  row: Record<string, unknown>,
  dataset: string,
) {
  const copy = { ...row };
  if (["webChunks", "ptvChunks"].includes(dataset)) delete copy.embedding;
  if (["webSources", "ptvDocuments"].includes(dataset)) delete copy.space;
  if (dataset === "ptvDocuments") {
    // A pending record may become ready; a held record must remain held.
    if (copy.status !== "held") {
      copy.status = "indexable";
      delete copy.error;
      delete copy.indexedAt;
    }
  }
  return canonical(copy) + "\n";
}
export async function getState<T>(
  db: pg.Client,
  key: string,
): Promise<T | null> {
  const r = await db.query('SELECT value FROM "AppMetadata" WHERE key=$1', [
    key,
  ]);
  return r.rows.length ? (JSON.parse(r.rows[0].value) as T) : null;
}
export async function putState(db: pg.Client, key: string, value: unknown) {
  await db.query(
    'INSERT INTO "AppMetadata"(key,value,"updatedAt") VALUES($1,$2,now()) ON CONFLICT(key) DO UPDATE SET value=excluded.value,"updatedAt"=excluded."updatedAt"',
    [key, JSON.stringify(value)],
  );
}
export async function transaction<T>(db: pg.Client, fn: () => Promise<T>) {
  await db.query("BEGIN");
  try {
    const result = await fn();
    await db.query("COMMIT");
    return result;
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  }
}
export async function codeFingerprint() {
  const files: string[] = [];
  async function walk(dir: string) {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) await walk(p);
      else if (/\.(ts|json|sql|prisma)$/.test(p)) files.push(p);
    }
  }
  await walk("src/lib");
  await walk("prisma");
  files.push(
    "scripts/brain-preparation.ts",
    "scripts/brain-prepare.ts",
    "scripts/corpus-portable.ts",
    "package-lock.json",
  );
  const h = createHash("sha256");
  for (const p of files.sort())
    h.update(p.replaceAll("\\", "/") + "\n" + (await readFile(p, "utf8")));
  return h.digest("hex");
}
async function atomicReport(path: string, value: unknown) {
  const temp = path + ".tmp";
  await writeFile(temp, JSON.stringify(value, null, 2));
  await rename(temp, path);
}
async function migrate(url: string, output: string) {
  const result = await new Promise<{ code: number | null; text: string }>(
    (done, reject) => {
      const child = spawn(
        process.execPath,
        ["node_modules/prisma/build/index.js", "migrate", "deploy"],
        {
          env: { ...process.env, DIRECT_DATABASE_URL: url },
          windowsHide: true,
          stdio: ["ignore", "pipe", "pipe"],
          timeout: 120000,
        },
      );
      let text = "";
      child.stdout.on("data", (b) => {
        text = (text + b).slice(-100000);
      });
      child.stderr.on("data", (b) => {
        text = (text + b).slice(-100000);
      });
      child.on("error", reject);
      child.on("close", (code) => done({ code, text }));
    },
  );
  // Never persist a connection string, including a tool's unexpected diagnostic.
  await writeFile(output, result.text.replaceAll(url, "[local database]"));
  if (result.code !== 0) throw Error("PREPARATION_MIGRATION_FAILED");
}

/** Every part and its checkpoint commit together. A crash cannot skip half a part. */
export async function importPart(
  db: pg.Client,
  archive: string,
  part: Part,
  fault?: PrepareOptions["fault"],
) {
  const key = ledger + "part:" + part.name;
  const previous = await getState<{ hash: string; rows: number }>(db, key);
  if (previous) {
    if (previous.hash !== part.sha256 || previous.rows !== part.rows)
      throw Error("PREPARATION_PART_CHANGED");
    return false;
  }
  const d = DATASETS.find((d) => d.name === part.dataset)!;
  const rows = (await readPart(archive, part)).map((r) => ({
    ...validateRecord(r, d).row,
  }));
  await transaction(db, async () => {
    for (let i = 0; i < rows.length; i += 50) {
      const batch = rows.slice(i, i + 50);
      if (d.auxiliary) {
        for (const row of batch)
          await putState(db, ledger + "provenance:" + row.id, row);
      } else {
        if (d.name === "catalogue") {
          await putState(db, ledger + "catalogue", batch);
          for (const r of batch) r.currentBuildId = null;
        }
        const cols = d.columns.map((c) => '"' + c + '"').join(",");
        await db.query(
          `INSERT INTO "${d.table}"(${cols}) SELECT ${cols} FROM jsonb_populate_recordset(NULL::"${d.table}",$1::jsonb)`,
          [JSON.stringify(batch)],
        );
      }
    }
    await putState(db, key, { hash: part.sha256, rows: part.rows });
    if (fault === "before-part-commit")
      throw Error("PREPARATION_TEST_BEFORE_COMMIT");
  });
  if (fault === "after-part-commit")
    throw Error("PREPARATION_TEST_AFTER_COMMIT");
  return true;
}
async function pointer(db: pg.Client, publish: boolean) {
  const rows = await getState<{ key: string; currentBuildId: string }[]>(
    db,
    ledger + "catalogue",
  );
  for (const r of rows ?? [])
    await db.query(
      'UPDATE "PtvCatalogue" SET "currentBuildId"=$1 WHERE key=$2',
      [publish ? r.currentBuildId : null, r.key],
    );
}
async function verifyDataset(
  db: pg.Client,
  manifest: Manifest,
  name: string,
  deadline: number,
) {
  const d = DATASETS.find((d) => d.name === name)!;
  await transaction(db, async () => {
    await pointer(db, true); // Visible only in this transaction; never activates a partial candidate.
    const digest = createHash("sha256"),
      invariant = createHash("sha256");
    let count = 0;
    const row = async (r: Record<string, unknown>) => {
      if (Date.now() > deadline) throw Error("PREPARATION_TIME_BOUND");
      await checkDocument(db, d, r);
      digest.update(canonical(envelope(r, d.name)) + "\n");
      invariant.update(contentInvariant(r, name));
      count++;
    };
    if (d.auxiliary) {
      await db.query(
        'DECLARE preparation_provenance NO SCROLL CURSOR FOR SELECT value FROM "AppMetadata" WHERE key LIKE $1 ORDER BY key',
        [ledger + "provenance:%"],
      );
      try {
        for (;;) {
          const r = await db.query(
            "FETCH FORWARD 10 FROM preparation_provenance",
          );
          if (!r.rows.length) break;
          for (const v of r.rows) await row(JSON.parse(v.value));
        }
      } finally {
        await db.query("CLOSE preparation_provenance");
      }
    } else await eachRow(db, d, row);
    const actual = digest.digest("hex");
    if (count !== manifest.counts[name] || actual !== manifest.digests[name])
      throw Error("PREPARATION_CONTENT_MISMATCH_" + name);
    await pointer(db, false);
    await putState(db, ledger + "verified:" + name, {
      count,
      digest: actual,
      invariant: invariant.digest("hex"),
    });
  });
}
async function embed(texts: string[], space: string) {
  const { embedTexts } = await import("../src/lib/brain/embedding-provider");
  const result = await embedTexts(
    texts,
    "document",
    AbortSignal.timeout(35000),
    true,
  );
  if (result.space !== space) throw Error("PREPARATION_MODEL_CHANGED");
  checkedVectors(result.vectors, texts.length);
  return result.vectors;
}
async function indexDocument(
  db: pg.Client,
  kind: "web" | "ptv",
  row: Record<string, unknown>,
  binding: Preparation,
) {
  const id = String(kind === "web" ? row.url : row.id),
    key = ledger + "embedded:" + kind + ":" + hash(id);
  if (await getState(db, key)) return;
  const chunks = (
    await db.query(
      kind === "web"
        ? 'SELECT id,text,embedding::text AS vector FROM "BrainWebChunk" WHERE url=$1 ORDER BY id LIMIT 97'
        : 'SELECT id,text,embedding::text AS vector FROM "BrainPtvChunk" WHERE "documentId"=$1 ORDER BY ordinal LIMIT 97',
      [id],
    )
  ).rows;
  if (!chunks.length || chunks.length > 96)
    throw Error("PREPARATION_CHUNK_BOUND");
  const reuse =
    binding.mode === "reuse" &&
    row.space === binding.space &&
    chunks.every((c) => c.vector !== null);
  const vectors: number[][] = [];
  if (reuse)
    checkedVectors(
      chunks.map((c) => JSON.parse(c.vector)),
      chunks.length,
    );
  else
    for (let i = 0; i < chunks.length; i += 4)
      vectors.push(
        ...(await embed(
          chunks.slice(i, i + 4).map((c) => c.text),
          binding.space,
        )),
      );
  await transaction(db, async () => {
    if (!reuse)
      for (const [i, c] of chunks.entries())
        await db.query(
          kind === "web"
            ? 'UPDATE "BrainWebChunk" SET embedding=$1::vector WHERE id=$2'
            : 'UPDATE "BrainPtvChunk" SET embedding=$1::vector WHERE id=$2',
          [JSON.stringify(vectors[i]), c.id],
        );
    // Fetch/publisher dates and content fingerprints are never rewritten.
    if (kind === "web")
      await db.query('UPDATE "BrainWebSource" SET space=$1 WHERE url=$2', [
        binding.space,
        id,
      ]);
    else
      await db.query(
        'UPDATE "BrainPtvDocument" SET space=$1,status=\'ready\',error=NULL,"indexedAt"=CASE WHEN $3 THEN "indexedAt" ELSE now() END WHERE id=$2',
        [binding.space, id, reuse],
      );
    await putState(db, key, {
      reused: reuse,
      chunks: chunks.length,
      fingerprint: row.fingerprint,
    });
  });
}

async function materializeService(
  db: pg.Client,
  row: Record<string, unknown>,
  binding: Preparation,
) {
  const versions = row.versions as Record<string, unknown>;
  await transaction(db, async () => {
    for (const [language, raw] of Object.entries(versions ?? {})) {
      // Preserve imported identity even when a candidate uses a different embedding revision.
      const existing = await db.query(
        'SELECT id FROM "BrainPtvDocument" WHERE "buildId"=$1 AND "serviceId"=$2 AND language=$3 LIMIT 2',
        [row.build, row.id, language],
      );
      if (existing.rows.length > 1)
        throw Error("PREPARATION_DUPLICATE_DESCRIPTION");
      if (existing.rows.length) continue;
      const id = ptvDocumentId(
        String(row.build),
        String(row.id),
        language,
        binding.space,
      );
      let prepared: ReturnType<typeof ptvDescription> | undefined,
        error: string | null = null;
      try {
        prepared = ptvDescription(raw, language);
      } catch (e) {
        error = e instanceof Error ? e.message : "PTV_EXTRACTION";
      }
      await db.query(
        `INSERT INTO "BrainPtvDocument"(id,"buildId","serviceId",language,title,"publisherId","sourceUrl","sourcePublishedAt","snapshotPublishedAt",fingerprint,sections,status,error,space) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,$13,$14)`,
        [
          id,
          row.build,
          row.id,
          language,
          prepared?.title ?? "Unavailable description",
          row.publisher ?? "",
          "https://www.suomi.fi/services/" + row.id,
          row.published,
          row.snapshot,
          prepared?.fingerprint ?? "",
          JSON.stringify(prepared?.sections ?? []),
          prepared ? "pending" : "held",
          error,
          binding.space,
        ],
      );
      if (prepared)
        for (const [ordinal, text] of prepared.chunks.entries())
          await db.query(
            'INSERT INTO "BrainPtvChunk"(id,"documentId",ordinal,text,language) VALUES($1,$2,$3,$4,$5)',
            [id + ":" + ordinal, id, ordinal, text, language],
          );
      // Save immutable identities for records derived from the restored published PTV snapshot.
      for (const name of ["ptvDocuments", "ptvChunks"]) {
        const d = DATASETS.find((d) => d.name === name)!;
        const cols = d.columns
          .map(
            (c) =>
              '"' + c + '"' + (c === "embedding" ? "::text AS embedding" : ""),
          )
          .join(",");
        const records = (
          await db.query(
            `SELECT to_jsonb(r) AS row FROM (SELECT ${cols} FROM "${d.table}" WHERE ${name === "ptvDocuments" ? "id" : '"documentId"'}=$1) r`,
            [id],
          )
        ).rows;
        for (const r of records)
          await putState(
            db,
            ledger + "derived:" + name + ":" + r.row.id,
            hash(contentInvariant(r.row, name)),
          );
      }
    }
    await putState(db, ledger + "materialized-cursor", row.id);
  });
}

export async function prepareBrain(
  options: PrepareOptions,
): Promise<Record<string, unknown> | null> {
  checkedRun(options.run);
  localDatabaseTarget(options.sourceUrl);
  if (!["reuse", "reembed"].includes(options.mode))
    throw Error("PREPARATION_MODE");
  if (
    process.env.APP_ENV !== "local" ||
    process.env.BRAIN_EMBEDDING_PROVIDER !== "ollama"
  )
    throw Error("PREPARATION_LOCAL_MODELS_ONLY");
  const limit = options.maxUnits ?? 250;
  if (!Number.isInteger(limit) || limit < 1 || limit > 250)
    throw Error("PREPARATION_BATCH_BOUND");
  const output = resolve("artifacts/brain-preparation", options.run);
  await mkdir(output, { recursive: true });
  await diskGuard(output, 64 * 1024 ** 2);
  const admin = new pg.Client({ connectionString: options.sourceUrl });
  await admin.connect();
  let db: pg.Client | undefined,
    locked = false,
    work = 0;
  let modelLock: Awaited<ReturnType<typeof open>> | undefined;
  const deadline = Date.now() + 30 * 60000;
  const budget = async () => {
    await diskGuard(output, 64 * 1024 ** 2);
    return work < limit && Date.now() < deadline;
  };
  let binding: Preparation | undefined;
  try {
    locked = (
      await admin.query("SELECT pg_try_advisory_lock($1) AS locked", [lockKey])
    ).rows[0].locked;
    if (!locked) throw Error("PREPARATION_ALREADY_RUNNING");
    modelLock = await open("artifacts/persona-review.lock", "wx");
    await modelLock.writeFile(
      JSON.stringify({
        pid: process.pid,
        kind: "brain-preparation",
        run: options.run,
      }),
    );
    // The source database is used for this session lock only, never mutated.
    const archive = resolve(options.archive),
      manifest = await verifyArchive(archive);
    if (manifest.profile !== "full")
      throw Error("PREPARATION_FULL_ARCHIVE_REQUIRED");
    if (manifest.counts.catalogue !== 1 || manifest.counts.build !== 1)
      throw Error("PREPARATION_PUBLISHED_BUILD_REQUIRED");
    const space = embeddingRequest(
      process.env,
      ["preparation"],
      "document",
    ).space;
    if (options.mode === "reuse" && manifest.spaces.some((s) => s !== space))
      throw Error("PREPARATION_REEMBED_REQUIRED");
    const descriptor = join(output, "binding.json");
    let saved: Preparation | null = null;
    try {
      saved = JSON.parse(await readFile(descriptor, "utf8"));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    }
    binding = {
      version: 1,
      run: options.run,
      database:
        saved?.database ?? "suomihaku_test_" + randomUUID().replaceAll("-", ""),
      archive,
      manifestHash: hash(canonical(manifest)),
      codeHash: await codeFingerprint(),
      space,
      mode: options.mode,
    };
    if (saved) assertBinding(saved, binding);
    else
      await writeFile(descriptor, JSON.stringify(binding, null, 2), {
        flag: "wx",
      });
    const url = candidateUrl(options.sourceUrl, binding.database);
    const marker = "brain-preparation:" + hash(canonical(binding));
    const existing = (
      await admin.query(
        "SELECT shobj_description(oid,'pg_database') AS owner FROM pg_database WHERE datname=$1",
        [binding.database],
      )
    ).rows;
    if (!existing.length) {
      await admin.query('CREATE DATABASE "' + binding.database + '"');
      // Only a generated identifier and hex marker enter DDL. An unmarked orphan fails closed.
      await admin.query(
        'COMMENT ON DATABASE "' + binding.database + "\" IS '" + marker + "'",
      );
    } else if (existing[0].owner !== marker)
      throw Error("PREPARATION_UNOWNED_DATABASE");
    db = new pg.Client({ connectionString: url });
    await db.connect();
    const hasMetadata = (
      await db.query("SELECT to_regclass('public.\"AppMetadata\"') AS present")
    ).rows[0].present;
    const owner = hasMetadata
      ? await getState<Preparation>(db, stateKey)
      : null;
    if (owner) assertBinding(owner, binding);
    // All schema changes remain Prisma-owned. This never uses the source URL.
    if (!owner) {
      await migrate(url, join(output, "migrations.log"));
      await putState(db, stateKey, binding);
    }
    await db.query("SET statement_timeout='30s'");
    await db.query("SET idle_in_transaction_session_timeout='60s'");
    assertSchemaContract(manifest, await schemaContract(db));
    const finished = await getState<Record<string, unknown>>(
      db,
      ledger + "ready",
    );
    if (finished) {
      if (
        hash(await readFile(join(output, "brain-rag-index.json"))) !==
        finished.ragIndexHash
      )
        throw Error("PREPARATION_INDEX_ARTIFACT_CHANGED");
      await atomicReport(join(output, "report.json"), finished);
      return finished;
    }
    for (const part of manifest.files) {
      if (await getState(db, ledger + "part:" + part.name)) continue;
      if (!(await budget())) return await progress();
      if (await importPart(db, archive, part, options.fault)) work++;
    }
    for (const d of DATASETS) {
      if (await getState(db, ledger + "verified:" + d.name)) continue;
      if (!(await budget())) return await progress();
      await verifyDataset(db, manifest, d.name, deadline);
      work++;
    }
    if (!(await getState(db, ledger + "catalogue-ready"))) {
      if (!(await budget())) return await progress();
      checkDictionary(
        await readFile("prisma/schema.prisma", "utf8"),
        dictionary,
      );
      checkPublicAudit();
      await transaction(db, async () => {
        await putState(db!, "brain-schema-catalogue-v1", {
          version: 1,
          entries: describeSchema(Prisma.dmmf.datamodel.models),
        });
        await putState(db!, ledger + "semantic-catalogue", {
          version: semanticCatalogueVersion,
          entries: semanticCatalogue,
        });
        await putState(db!, ledger + "catalogue-ready", true);
      });
      work++;
    }
    // New PTV descriptions come from saved public entities, never a PTV network request.
    for (;;) {
      const cursor =
        (await getState<string>(db, ledger + "materialized-cursor")) ?? "";
      const rows = (
        await db.query(
          `SELECT e."contentId" AS id,e."buildId" AS build,e."organizationId" AS publisher,e.payload->>'publishedAt' AS published,b."publishedAt" AS snapshot,
        (SELECT jsonb_object_agg(v.key,jsonb_build_object('name',v.value->'name','summary',v.value->'summary','description',v.value->'description','instructions',v.value->'instructions','conditions',v.value->'conditions')) FROM jsonb_each(e.payload->'languageVersions') v WHERE v.key IN ('fi','sv','en','ru')) AS versions
        FROM "PtvEntity" e JOIN "PtvBuild" b ON b.id=e."buildId" WHERE e.entity='service' AND e."contentId">$1 ORDER BY e."contentId" LIMIT 1`,
          [cursor],
        )
      ).rows;
      if (!rows.length) break;
      if (!(await budget())) return await progress();
      await materializeService(db, rows[0], binding);
      work++;
    }
    for (const kind of ["web", "ptv"] as const) {
      let cursor =
        (await getState<string>(db, ledger + "cursor:" + kind)) ?? "";
      for (;;) {
        const rows = (
          await db.query(
            kind === "web"
              ? 'SELECT url,space,fingerprint FROM "BrainWebSource" WHERE url>$1 ORDER BY url LIMIT 1'
              : "SELECT id,space,fingerprint FROM \"BrainPtvDocument\" WHERE id>$1 AND status IN ('ready','pending') ORDER BY id LIMIT 1",
            [cursor],
          )
        ).rows;
        if (!rows.length) break;
        if (!(await budget())) return await progress();
        await indexDocument(db, kind, rows[0], binding);
        work++;
        cursor = String(kind === "web" ? rows[0].url : rows[0].id);
        await putState(db, ledger + "cursor:" + kind, cursor);
      }
    }
    const chunks = chunkDocuments(reviewedRagCorpus),
      rag: RagIndex = {
        schema: 1,
        space,
        fingerprint: corpusFingerprint(reviewedRagCorpus),
        chunks: [],
      };
    for (const c of chunks) {
      const key = ledger + "card:" + c.hash;
      let vector = await getState<number[]>(db, key);
      if (!vector) {
        if (!(await budget())) return await progress();
        [vector] = await embed([c.context + "\n" + c.text], space);
        await putState(db, key, vector);
        work++;
      }
      checkedVectors([vector], 1);
      rag.chunks.push({ ...c, vector });
    }
    await atomicReport(join(output, "brain-rag-index.json"), rag);
    for (const d of DATASETS.filter((d) => !d.auxiliary))
      await db.query(`ANALYZE "${d.table}"`);
    // Final integrity checks cover re-embedded text, held exclusions, spaces, indexes and isolation.
    await transaction(db, async () => {
      await pointer(db!, true);
      for (const d of DATASETS.filter((d) => !d.auxiliary)) {
        const invariant = createHash("sha256");
        let count = 0;
        await eachRow(db!, d, async (r) => {
          if (Date.now() > deadline) throw Error("PREPARATION_TIME_BOUND");
          await checkDocument(db!, d, r);
          const derived = ["ptvDocuments", "ptvChunks"].includes(d.name)
            ? await getState<string>(
                db!,
                ledger + "derived:" + d.name + ":" + r.id,
              )
            : null;
          if (derived) {
            if (hash(contentInvariant(r, d.name)) !== derived)
              throw Error("PREPARATION_DERIVED_TEXT_CHANGED");
          } else {
            invariant.update(contentInvariant(r, d.name));
            count++;
          }
        });
        const expected = await getState<{ count: number; invariant: string }>(
          db!,
          ledger + "verified:" + d.name,
        );
        if (
          count !== expected?.count ||
          invariant.digest("hex") !== expected.invariant
        )
          throw Error("PREPARATION_ORIGINAL_TEXT_CHANGED_" + d.name);
      }
      const [isolation] = (
        await db!.query(
          `SELECT (SELECT count(*)::int FROM "User") AS accounts,(SELECT count(*)::int FROM "BrainBrowserBudget") AS budgets,(SELECT count(*)::int FROM "BrainIngestSource" WHERE enabled) AS crawlers,(SELECT count(*)::int FROM "BrainPtvDocument" WHERE status='pending') AS pending,(SELECT count(*)::int FROM "BrainPtvChunk" WHERE tokens IS NULL OR fts IS NULL) AS missing_lexical`,
        )
      ).rows;
      if (Object.values(isolation).some((v) => v !== 0))
        throw Error("PREPARATION_ISOLATION_OR_INDEX");
      const indexes = (
        await db!.query(
          "SELECT c.relname FROM pg_index i JOIN pg_class c ON c.oid=i.indexrelid WHERE NOT i.indisvalid OR NOT i.indisready",
        )
      ).rows;
      if (indexes.length) throw Error("PREPARATION_INVALID_INDEX");
      const held = (
        await db!.query(
          'SELECT language,status,count(*)::int AS count FROM "BrainPtvDocument" GROUP BY language,status ORDER BY language,status',
        )
      ).rows;
      const derived = (
        await db!.query(
          'SELECT count(*)::int AS n FROM "AppMetadata" WHERE key LIKE $1',
          [ledger + "derived:ptvDocuments:%"],
        )
      ).rows[0].n;
      const report = {
        status: "prepared-for-local-review",
        run: binding!.run,
        database: binding!.database,
        snapshotAt: manifest.snapshotAt,
        counts: manifest.counts,
        coverage: held,
        space,
        mode: binding!.mode,
        manifestHash: binding!.manifestHash,
        codeHash: binding!.codeHash,
        derivedPtvDescriptions: derived,
        ragChunks: rag.chunks.length,
        ragIndexHash: hash(
          await readFile(join(output, "brain-rag-index.json")),
        ),
        isolation,
        productionActivated: false,
        note: "Isolated candidate only. Held records remain excluded. This does not certify answer quality or production readiness.",
      };
      await putState(db!, ledger + "ready", report);
    });
    const result = await getState<Record<string, unknown>>(
      db,
      ledger + "ready",
    );
    await atomicReport(join(output, "report.json"), result);
    return result;

    async function progress() {
      const parts = (
        await db!.query(
          'SELECT count(*)::int AS n FROM "AppMetadata" WHERE key LIKE $1',
          [ledger + "part:%"],
        )
      ).rows[0].n;
      const result = {
        status: "paused-at-batch-boundary",
        run: binding!.run,
        database: binding!.database,
        parts,
        totalParts: manifest.files.length,
        unitsThisPass: work,
        productionActivated: false,
      };
      await atomicReport(join(output, "report.json"), result);
      return result;
    }
  } catch (e) {
    // Preserve input and committed target checkpoints. Never drop/truncate on a failed run.
    await atomicReport(join(output, "last-error.json"), {
      at: new Date().toISOString(),
      error:
        e instanceof Error
          ? e.message.replace(/postgres(?:ql)?:\/\/\S+/g, "[database]")
          : "PREPARATION_FAILED",
      database: binding?.database,
    });
    throw e;
  } finally {
    if (db) await db.end();
    if (modelLock) {
      await modelLock.close();
      await unlink("artifacts/persona-review.lock");
    }
    if (locked) await admin.query("SELECT pg_advisory_unlock($1)", [lockKey]);
    await admin.end();
  }
}
