import { LOCAL_CORPUS_DISK_RESERVE } from "./local-corpus-limits";
import { checkedWebChunks } from "../src/lib/brain/source-embedding";
import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir, statfs, lstat } from "node:fs/promises";
import { join } from "node:path";
import { gzip, gunzipSync } from "node:zlib";
import { promisify } from "node:util";
import type pg from "pg";
import { cachePermitted } from "../src/lib/brain/web-cache-policy";
import { sourcePolicy } from "../src/lib/brain/web-policy";

export const PART_BYTES = 8 * 1024 ** 2;
export const RECORD_BYTES = 2 * 1024 ** 2;
export const VOLUME_BYTES = 1024 ** 3;
export const MAX_VOLUMES = 16;
export const DISK_RESERVE = LOCAL_CORPUS_DISK_RESERVE;
const zip = promisify(gzip);
export const hash = (data: string | Buffer) =>
  createHash("sha256").update(data).digest("hex");
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value && typeof value === "object")
    return (
      "{" +
      Object.entries(value)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([k, v]) => JSON.stringify(k) + ":" + canonical(v))
        .join(",") +
      "}"
    );
  const encoded = JSON.stringify(value);
  if (encoded === undefined) throw Error("CORPUS_UNDEFINED");
  return encoded;
}
const current =
  '(SELECT "currentBuildId" FROM "PtvCatalogue" WHERE key=\'finland-v1-live\')';
type Dataset = {
  name: string;
  table: string;
  columns: string[];
  order: string[];
  where?: string;
  auxiliary?: boolean;
};
const spec = (
  name: string,
  table: string,
  columns: string,
  order: string,
  where?: string,
  auxiliary = false,
): Dataset => ({
  name,
  table,
  columns: columns.split(" "),
  order: order.split(" "),
  where,
  auxiliary,
});
// Explicit public-data projection. Never enumerate tables or include accounts, chats, secrets, budget ledgers or live leases.
export const DATASETS: Dataset[] = [
  spec(
    "catalogue",
    "PtvCatalogue",
    "key currentBuildId",
    "key",
    "t.key='finland-v1-live'",
  ),
  spec(
    "build",
    "PtvBuild",
    "id catalogueKey status captureVersion startedAt updatedAt publishedAt",
    "id",
    "t.id=" + current,
  ),
  spec(
    "entities",
    "PtvEntity",
    "buildId entity contentId organizationId serviceId channelId name searchText areaType municipalities regions counties payload scanEpoch",
    "buildId entity contentId",
    't."buildId"=' + current,
  ),
  spec(
    "webSources",
    "BrainWebSource",
    "url title publisher language fingerprint sections fetchedAt checkedAt retryAt space",
    "url",
  ),
  spec("webChunks", "BrainWebChunk", "id url text embedding", "id"),
  spec(
    "ptvDocuments",
    "BrainPtvDocument",
    "id buildId serviceId language title publisherId sourceUrl sourcePublishedAt snapshotPublishedAt fingerprint sections status error space indexedAt",
    "id",
    't."buildId"=' + current,
  ),
  spec(
    "ptvChunks",
    "BrainPtvChunk",
    "id documentId language ordinal text embedding",
    "id",
    'EXISTS(SELECT 1 FROM "BrainPtvDocument" d WHERE d.id=t."documentId" AND d."buildId"=' +
      current +
      ")",
  ),
  spec(
    "decisions",
    "BrainIngestDecision",
    "id sourceId url category outcome reason version lastmod reportedUpdatedAt httpModified fingerprint equivalentUrl equivalentFingerprint checkedAt reviewAt",
    "id",
  ),
  spec(
    "provenance",
    "BrainIngestNode",
    "id sourceId url kind etag modified lastmod checkedAt indexedAt error discoveredAt",
    "id",
    "t.kind='page' AND EXISTS(SELECT 1 FROM \"BrainWebSource\" w WHERE w.url=t.url)",
    true,
  ),
];
const quote = (s: string) => '"' + s + '"';
export function selectSql(d: Dataset, restored = false) {
  if (restored && d.auxiliary)
    return "SELECT record AS row FROM corpus_restore.provenance ORDER BY id";
  return `SELECT to_jsonb(r) AS row FROM (SELECT ${d.columns.map((c) => "t." + quote(c) + (c === "embedding" ? "::text AS embedding" : "")).join(",")} FROM ${quote(d.table)} t ${d.where ? "WHERE " + d.where : ""} ORDER BY ${d.order.map((c) => "t." + quote(c)).join(",")}) r`;
}
export type Envelope = {
  row: Record<string, unknown>;
  policyAtExport?: unknown;
};
export function envelope(row: Record<string, unknown>, name: string): Envelope {
  const result: Envelope = { row };
  if (name === "webSources") {
    if (typeof row.url !== "string" || !cachePermitted(row.url))
      throw Error("CORPUS_SOURCE_POLICY");
    result.policyAtExport = sourcePolicy(row.url);
  }
  return result;
}
export function validateRecord(
  value: unknown,
  d: Dataset,
  textOnly = false,
): Envelope {
  if (!value || typeof value !== "object") throw Error("CORPUS_RECORD");
  const e = value as Envelope,
    r = e.row;
  if (!r || typeof r !== "object" || Array.isArray(r))
    throw Error("CORPUS_RECORD");
  const expected = d.columns
    .filter((c) => !textOnly || c !== "embedding")
    .sort();
  if (canonical(Object.keys(r).sort()) !== canonical(expected))
    throw Error("CORPUS_COLUMNS");
  if (Buffer.byteLength(canonical(e)) + 1 > RECORD_BYTES)
    throw Error("CORPUS_RECORD_BOUND");
  if (d.columns.includes("embedding") && !textOnly) {
    if (r.embedding === null) {
      if (d.name === "webChunks") throw Error("CORPUS_MISSING_VECTOR");
    } else {
      if (typeof r.embedding !== "string") throw Error("CORPUS_VECTOR");
      const v: unknown = JSON.parse(r.embedding);
      if (
        !Array.isArray(v) ||
        v.length !== 768 ||
        !v.every((x) => typeof x === "number" && Number.isFinite(x))
      )
        throw Error("CORPUS_VECTOR");
    }
  }
  if (d.name === "webSources") {
    if (typeof r.url !== "string" || !cachePermitted(r.url))
      throw Error("CORPUS_SOURCE_POLICY");
    if (canonical(e.policyAtExport) !== canonical(sourcePolicy(r.url)))
      throw Error("CORPUS_POLICY_CHANGED");
  } else if (Object.keys(e).some((k) => k !== "row"))
    throw Error("CORPUS_ENVELOPE");
  return e;
}
export async function diskGuard(path: string, extra = 0) {
  const s = await statfs(path);
  if (s.bavail * s.bsize < DISK_RESERVE + extra)
    throw Error("CORPUS_DISK_RESERVE");
}
export type Part = {
  name: string;
  dataset: string;
  volume: number;
  rows: number;
  rawBytes: number;
  gzipBytes: number;
  sha256: string;
  contentSha256: string;
};
export type Manifest = {
  format: string;
  profile: "full" | "text";
  snapshotAt: string;
  schema: string;
  schemaContract?: unknown;
  schemaContractHash?: string;
  counts: Record<string, number>;
  digests: Record<string, string>;
  spaces: string[];
  files: Part[];
  notes: string[];
};
export class PartWriter {
  files: Part[] = [];
  private lines: string[] = [];
  private bytes = 0;
  private volume = 1;
  private volumeBytes = 0;
  constructor(
    readonly directory: string,
    readonly profile: "full" | "text",
  ) {}
  async add(e: Envelope, d: Dataset) {
    const row = { ...e.row };
    if (this.profile === "text") delete row.embedding;
    const record = { ...e, row };
    validateRecord(record, d, this.profile === "text");
    const line = canonical(record) + "\n",
      bytes = Buffer.byteLength(line);
    if (this.bytes + bytes > PART_BYTES) await this.flush(d.name);
    this.lines.push(line);
    this.bytes += bytes;
    return line;
  }
  async flush(dataset: string) {
    if (!this.lines.length) return;
    if (this.volumeBytes + this.bytes > VOLUME_BYTES) {
      this.volume++;
      this.volumeBytes = 0;
    }
    if (this.volume > MAX_VOLUMES) throw Error("CORPUS_VOLUME_BOUND");
    await diskGuard(this.directory, this.bytes * 2);
    const raw = Buffer.from(this.lines.join("")),
      zipped = await zip(raw);
    const name = `part-${String(this.files.length + 1).padStart(5, "0")}.jsonl.gz`;
    await writeFile(join(this.directory, name), zipped, { flag: "wx" });
    const part = {
      name,
      dataset,
      volume: this.volume,
      rows: this.lines.length,
      rawBytes: raw.length,
      gzipBytes: zipped.length,
      sha256: hash(zipped),
      contentSha256: hash(raw),
    };
    await readPart(this.directory, part);
    this.files.push(part);
    this.volumeBytes += this.bytes;
    this.lines = [];
    this.bytes = 0;
  }
}
export async function readPart(directory: string, p: Part) {
  if (
    !/^part-\d{5}\.jsonl\.gz$/.test(p.name) ||
    p.rawBytes < 1 ||
    p.rawBytes > PART_BYTES ||
    p.gzipBytes < 1 ||
    p.gzipBytes > PART_BYTES + 65536
  )
    throw Error("CORPUS_PART_BOUND");
  const path = join(directory, p.name),
    s = await lstat(path);
  if (!s.isFile() || s.isSymbolicLink() || s.size !== p.gzipBytes)
    throw Error("CORPUS_PART_FILE");
  const zipped = await readFile(path);
  if (hash(zipped) !== p.sha256) throw Error("CORPUS_PART_HASH");
  const raw = gunzipSync(zipped, { maxOutputLength: PART_BYTES });
  if (raw.length !== p.rawBytes || hash(raw) !== p.contentSha256)
    throw Error("CORPUS_CONTENT_HASH");
  const text = raw.toString("utf8");
  if (!text.endsWith("\n")) throw Error("CORPUS_LINE");
  const lines = text.slice(0, -1).split("\n");
  if (lines.length !== p.rows) throw Error("CORPUS_ROW_COUNT");
  return lines.map((l) => {
    if (Buffer.byteLength(l) + 1 > RECORD_BYTES)
      throw Error("CORPUS_RECORD_BOUND");
    return JSON.parse(l) as unknown;
  });
}
export async function readManifest(directory: string) {
  const p = join(directory, "manifest.json"),
    s = await lstat(p);
  if (!s.isFile() || s.isSymbolicLink() || s.size > 2 * 1024 ** 2)
    throw Error("CORPUS_MANIFEST_BOUND");
  const m = JSON.parse(await readFile(p, "utf8")) as Manifest;
  if (
    m.format !== "suomihaku-public-corpus-v3" ||
    !["full", "text"].includes(m.profile) ||
    !Array.isArray(m.files) ||
    m.files.length > 10000
  )
    throw Error("CORPUS_MANIFEST");
  if (
    !m.counts ||
    !m.digests ||
    canonical(Object.keys(m.counts).sort()) !==
      canonical(DATASETS.map((d) => d.name).sort())
  )
    throw Error("CORPUS_DATASETS");
  const names = new Set<string>(),
    volumes = new Map<number, number>();
  let previous = -1;
  for (const p of m.files) {
    const index = DATASETS.findIndex((d) => d.name === p.dataset);
    if (
      index < 0 ||
      index < previous ||
      names.has(p.name) ||
      !Number.isSafeInteger(p.rows) ||
      p.rows < 1 ||
      !Number.isSafeInteger(p.volume) ||
      p.volume < 1 ||
      p.volume > MAX_VOLUMES
    )
      throw Error("CORPUS_PART_ORDER");
    previous = index;
    names.add(p.name);
    volumes.set(p.volume, (volumes.get(p.volume) ?? 0) + p.rawBytes);
  }
  if (
    [...volumes.values()].some((n) => !Number.isFinite(n) || n > VOLUME_BYTES)
  )
    throw Error("CORPUS_VOLUME_BOUND");
  return m;
}
export async function verifyArchive(directory: string) {
  const m = await readManifest(directory);
  for (const d of DATASETS) {
    let count = 0;
    const digest = createHash("sha256");
    for (const p of m.files.filter((p) => p.dataset === d.name))
      for (const record of await readPart(directory, p)) {
        const e = validateRecord(record, d, m.profile === "text");
        digest.update(canonical(e) + "\n");
        count++;
      }
    if (
      count !== m.counts[d.name] ||
      digest.digest("hex") !== m.digests[d.name]
    )
      throw Error("CORPUS_DATASET_HASH");
  }
  return m;
}
export async function schemaSignature(db: pg.Client) {
  const r = await db.query(
    'SELECT migration_name,checksum FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL ORDER BY migration_name',
  );
  return hash(canonical(r.rows));
}
export async function eachRow(
  db: pg.Client,
  d: Dataset,
  fn: (row: Record<string, unknown>) => Promise<void>,
  restored = false,
) {
  await db.query(
    "DECLARE corpus_cursor NO SCROLL CURSOR FOR " + selectSql(d, restored),
  );
  try {
    for (;;) {
      const r = await db.query("FETCH FORWARD 10 FROM corpus_cursor");
      if (!r.rows.length) break;
      for (const entry of r.rows) await fn(entry.row);
    }
  } finally {
    await db.query("CLOSE corpus_cursor");
  }
}
export async function makeDirectories(root: string) {
  await mkdir(root, { recursive: false });
  await mkdir(join(root, "full"));
  await mkdir(join(root, "text"));
}
// Check the retained last-good text version against its chunks; never certify partial text by row counts alone.
export async function checkDocument(
  db: pg.Client,
  d: Dataset,
  row: Record<string, unknown>,
) {
  if (!["webSources", "ptvDocuments"].includes(d.name)) return;
  const { sourceChunks, SOURCE_MAX_CHUNKS } =
    await import("../src/lib/brain/source-extraction");
  const { currentExtraction } =
    await import("../src/lib/brain/web-cache-policy");
  const sections = row.sections as { heading: string; text: string }[];
  if (!Array.isArray(sections)) throw Error("CORPUS_SECTIONS");
  const ptv = d.name === "ptvDocuments";
  const chunks = await db.query(
    ptv
      ? 'SELECT text,language,embedding IS NOT NULL AS vector FROM "BrainPtvChunk" WHERE "documentId"=$1 ORDER BY ordinal LIMIT $2'
      : 'SELECT id,text,embedding IS NOT NULL AS vector FROM "BrainWebChunk" WHERE url=$1 ORDER BY id LIMIT $2',
    [ptv ? row.id : row.url, SOURCE_MAX_CHUNKS + 1],
  );
  if (ptv && row.status === "held") {
    if (chunks.rows.length) throw Error("CORPUS_HELD_CHUNKS");
    return;
  }
  if (!chunks.rows.length || chunks.rows.length > SOURCE_MAX_CHUNKS)
    throw Error("CORPUS_CHUNK_BOUND");
  const v3 =
    hash(
      JSON.stringify({
        version: "strict-sections-v3",
        sections: sections.map(({ heading, text }) => ({ heading, text })),
      }),
    ) === row.fingerprint;
  const current = v3 || currentExtraction(String(row.fingerprint), sections);
  const expected =
    current
      ? ptv ? sourceChunks(sections) : checkedWebChunks(sections, chunks.rows, String(row.url), String(row.fingerprint))
      : sections.map((s) => s.heading + "\n" + s.text);
  if (
    canonical([...expected].sort()) !==
    canonical(chunks.rows.map((r) => r.text).sort())
  )
    throw Error("CORPUS_TEXT_MISMATCH");
  if (chunks.rows.some((r) => (!ptv || row.status === "ready") && !r.vector))
    throw Error("CORPUS_MISSING_VECTOR");
  if (ptv && chunks.rows.some((r) => r.language !== row.language))
    throw Error("CORPUS_LANGUAGE");
}
export async function schemaContract(db: pg.Client) {
  const tables = DATASETS.filter((d) => !d.auxiliary).map((d) => d.table);
  return {
    columns: (
      await db.query(
        `SELECT c.relname,a.attname,format_type(a.atttypid,a.atttypmod) AS type,a.attnotnull,a.attgenerated,pg_get_expr(d.adbin,d.adrelid) AS expression FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace LEFT JOIN pg_attrdef d ON d.adrelid=c.oid AND d.adnum=a.attnum WHERE n.nspname='public' AND c.relname=ANY($1::text[]) AND a.attnum>0 AND NOT a.attisdropped ORDER BY c.relname,a.attnum`,
        [tables],
      )
    ).rows,
    constraints: (
      await db.query(
        `SELECT c.relname,p.conname,pg_get_constraintdef(p.oid,true) AS definition FROM pg_constraint p JOIN pg_class c ON c.oid=p.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname=ANY($1::text[]) ORDER BY c.relname,p.conname`,
        [tables],
      )
    ).rows,
    indexes: (
      await db.query(
        `SELECT tablename,indexname,indexdef FROM pg_indexes WHERE schemaname='public' AND tablename=ANY($1::text[]) ORDER BY tablename,indexname`,
        [tables],
      )
    ).rows,
    views: (
      await db.query(
        `SELECT viewname,definition FROM pg_views WHERE schemaname='brain' AND (viewname LIKE 'service_%' OR viewname LIKE 'ptv_%') ORDER BY viewname`,
      )
    ).rows,
    extensions: (
      await db.query(
        `SELECT extname,extversion FROM pg_extension WHERE extname='vector' ORDER BY extname`,
      )
    ).rows,
  };
}

export function assertSchemaContract(
  manifest: Pick<Manifest, "schemaContract" | "schemaContractHash">,
  actual: unknown,
) {
  if (
    !manifest.schemaContract ||
    hash(canonical(manifest.schemaContract)) !== manifest.schemaContractHash ||
    hash(canonical(actual)) !== manifest.schemaContractHash
  )
    throw Error("CORPUS_SCHEMA_MISMATCH");
}
