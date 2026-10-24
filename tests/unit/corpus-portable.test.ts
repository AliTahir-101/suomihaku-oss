import { before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, writeFile, readFile } from "node:fs/promises";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import {
  DATASETS,
  assertSchemaContract,
  PART_BYTES,
  hash,
  canonical,
  PartWriter,
  readPart,
  readManifest,
  verifyArchive,
  validateRecord,
  selectSql,
  type Manifest,
} from "../../scripts/corpus-portable";
// A clean CI checkout has no ignored artifacts directory.
before(async () => { await mkdir("artifacts", { recursive: true }); });
const dataset = DATASETS.find((d) => d.name === "ptvChunks")!;
const row = {
  id: "x:0",
  documentId: "x",
  language: "fi",
  ordinal: 0,
  text: "Alkuperäinen teksti. Svenska. English. Русский.",
  embedding: JSON.stringify(
    Array.from({ length: 768 }, (_, i) => (i === 0 ? 1 : 0)),
  ),
};
void test("public dataset allowlist excludes operational and private data; SQL is locally defined", () => {
  assert.equal(
    DATASETS.some((d) =>
      /User|Account|Session|Budget|Reservation/.test(d.table),
    ),
    false,
  );
  assert.equal(
    DATASETS.find((d) => d.name === "provenance")!.columns.includes("claim"),
    false,
  );
  assert.match(
    selectSql(DATASETS.find((d) => d.name === "entities")!),
    /currentBuildId/,
  );
  assert.equal(
    DATASETS.find((d) => d.name === "ptvChunks")!.columns.includes("fts"),
    false,
  );
});
void test("canonical hashes ignore object key order but preserve language and array order", () => {
  assert.equal(canonical({ b: 2, a: 1 }), canonical({ a: 1, b: 2 }));
  assert.notEqual(canonical(["fi", "sv"]), canonical(["sv", "fi"]));
  assert.match(canonical(row), /Русский/);
});
void test("reject malformed and missing vectors, unexpected fields and text-profile vectors", () => {
  assert.throws(
    () => validateRecord({ row: { ...row, embedding: "[1]" } }, dataset),
    /VECTOR/,
  );
  assert.throws(
    () =>
      validateRecord(
        { row: { ...row, embedding: null } },
        DATASETS.find((d) => d.name === "webChunks")!,
      ),
    /COLUMNS/,
  );
  assert.throws(
    () =>
      validateRecord(
        {
          row: {
            id: "a",
            url: "https://www.kela.fi/a",
            text: "a",
            embedding: null,
          },
        },
        DATASETS.find((d) => d.name === "webChunks")!,
      ),
    /MISSING_VECTOR/,
  );
  assert.throws(
    () => validateRecord({ row: { ...row, password: "x" } }, dataset),
    /COLUMNS/,
  );
  assert.throws(() => validateRecord({ row }, dataset, true), /COLUMNS/);
});
void test("full/text parts round trip exact multilingual text and text profile omits embeddings", async () => {
  const directory = await mkdtemp("artifacts/corpus-unit-");
  for (const profile of ["full", "text"] as const) {
    const sub = join(directory, profile);
    await import("node:fs/promises").then((fs) => fs.mkdir(sub));
    const w = new PartWriter(sub, profile);
    await w.add({ row }, dataset);
    await w.flush(dataset.name);
    const records = await readPart(sub, w.files[0]);
    const record = validateRecord(records[0], dataset, profile === "text");
    assert.equal(record.row.text, row.text);
    assert.equal("embedding" in record.row, profile === "full");
  }
});
void test("tampered, traversing and oversized parts fail before restore", async () => {
  const directory = await mkdtemp("artifacts/corpus-corrupt-"),
    w = new PartWriter(directory, "full");
  await w.add({ row }, dataset);
  await w.flush(dataset.name);
  const part = w.files[0];
  await assert.rejects(
    readPart(directory, { ...part, name: "../escape.gz" }),
    /BOUND/,
  );
  await assert.rejects(
    readPart(directory, { ...part, rawBytes: PART_BYTES + 1 }),
    /BOUND/,
  );
  const bytes = await readFile(join(directory, part.name));
  bytes[12] ^= 1;
  await writeFile(join(directory, part.name), bytes);
  await assert.rejects(readPart(directory, part), /HASH/);
});
void test("compressed expansion bound rejects a gzip bomb even with valid compressed hash", async () => {
  const directory = await mkdtemp("artifacts/corpus-bomb-"),
    z = gzipSync(Buffer.alloc(PART_BYTES + 1, 65));
  await writeFile(join(directory, "part-00001.jsonl.gz"), z);
  await assert.rejects(
    readPart(directory, {
      name: "part-00001.jsonl.gz",
      dataset: dataset.name,
      volume: 1,
      rows: 1,
      rawBytes: PART_BYTES,
      gzipBytes: z.length,
      sha256: hash(z),
      contentSha256: "x",
    }),
  );
});
void test("manifest rejects unknown datasets and duplicated parts", async () => {
  const directory = await mkdtemp("artifacts/corpus-manifest-");
  const m: Manifest = {
    format: "suomihaku-public-corpus-v3",
    profile: "full",
    snapshotAt: new Date().toISOString(),
    schema: "x",
    counts: Object.fromEntries(DATASETS.map((d) => [d.name, 0])),
    digests: Object.fromEntries(DATASETS.map((d) => [d.name, hash("")])),
    spaces: [],
    files: [],
    notes: [],
  };
  await writeFile(join(directory, "manifest.json"), JSON.stringify(m));
  assert.equal((await verifyArchive(directory)).profile, "full");
  m.files = [
    {
      name: "part-00001.jsonl.gz",
      dataset: "User",
      volume: 1,
      rows: 1,
      rawBytes: 10,
      gzipBytes: 10,
      sha256: "x",
      contentSha256: "x",
    },
  ];
  await writeFile(join(directory, "manifest.json"), JSON.stringify(m));
  await assert.rejects(readManifest(directory), /ORDER/);
  m.files[0].dataset = "ptvChunks";
  m.files.push({ ...m.files[0] });
  await writeFile(join(directory, "manifest.json"), JSON.stringify(m));
  await assert.rejects(readManifest(directory), /ORDER/);
});
void test("unapproved web sources cannot be imported by supplying a forged policy", () => {
  const d = DATASETS.find((d) => d.name === "webSources")!,
    r: Record<string, unknown> = Object.fromEntries(
      d.columns.map((c) => [c, null]),
    );
  r.url = "https://evil.example/x";
  assert.throws(
    () => validateRecord({ row: r, policyAtExport: { mode: "adapt" } }, d),
    /SOURCE_POLICY/,
  );
});

void test("schema portability requires exact physical contract, including generated expressions and constraints", () => {
  const contract = {
    columns: [{ type: "vector(768)", generated: "to_tsvector(...)" }],
    constraints: ["FOREIGN KEY (...)"],
    indexes: ["hnsw"],
    views: ["SELECT current published data"],
  };
  const manifest = {
    schemaContract: contract,
    schemaContractHash: hash(canonical(contract)),
  };
  assert.doesNotThrow(() => assertSchemaContract(manifest, contract));
  assert.throws(
    () => assertSchemaContract(manifest, { ...contract, constraints: [] }),
    /SCHEMA_MISMATCH/,
  );
  assert.throws(
    () =>
      assertSchemaContract(manifest, {
        ...contract,
        columns: [{ type: "vector(384)" }],
      }),
    /SCHEMA_MISMATCH/,
  );
  assert.throws(
    () =>
      assertSchemaContract(
        { ...manifest, schemaContractHash: "forged" },
        contract,
      ),
    /SCHEMA_MISMATCH/,
  );
});
