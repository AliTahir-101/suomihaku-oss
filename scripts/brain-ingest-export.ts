import { checkedWebChunks } from "../src/lib/brain/source-embedding";
import {
  
  SOURCE_MAX_CHUNKS,
} from "../src/lib/brain/source-extraction";
import { PrismaClient, Prisma } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { loadLocalDatabase } from "./local-env";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { gzipSync, gunzipSync } from "node:zlib";
import { cachePermitted, currentExtraction } from "../src/lib/brain/web-cache-policy";
import { sourcePolicy } from "../src/lib/brain/web-policy";
const local = loadLocalDatabase();
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: local.connectionString, max: 2 }),
});
const hash = (s: Buffer | string) =>
  createHash("sha256").update(s).digest("hex");
try {
  if (await db.brainIngestSource.count({ where: { enabled: true } }))
    throw Error("Pause ingestion before creating a reviewed export");
  const directory =
    "artifacts/ingestion-export-" +
    new Date().toISOString().replace(/[:.]/g, "-");
  await mkdir(directory, { recursive: false });
  const files: {
    name: string;
    pages: number;
    rawBytes: number;
    gzipBytes: number;
    sha256: string;
    contentSha256: string;
  }[] = [];
  const snapshot = await db.$transaction(
    async (tx) => {
      // Streaming, paginated export retains byte/time bounds without a corpus page ceiling.

      let lines: string[] = [],
        partBytes = 0,
        pagesWritten = 0;
      const flushPart = async () => {
        if (!lines.length) return;
        const raw = Buffer.from(lines.join("")),
          zipped = gzipSync(raw);
        const name =
          "sources-" + String(files.length + 1).padStart(4, "0") + ".jsonl.gz";
        await writeFile(directory + "/" + name, zipped, { flag: "wx" });
        const reread = await readFile(directory + "/" + name);
        if (hash(gunzipSync(reread)) !== hash(raw))
          throw Error("EXPORT_VERIFY");
        files.push({
          name,
          pages: lines.length,
          rawBytes: raw.length,
          gzipBytes: zipped.length,
          sha256: hash(zipped),
          contentSha256: hash(raw),
        });
        pagesWritten += lines.length;
        lines = [];
        partBytes = 0;
      };
      const spaces = new Set<string>();
      let cursor: string | undefined,
        bytes = 0,
        chunks = 0,
        excluded = 0;
      for (;;) {
        const pages = await tx.brainWebSource.findMany({
          where: cursor ? { url: { gt: cursor } } : undefined,
          orderBy: { url: "asc" },
          take: 25,
          select: {
            url: true,
            title: true,
            publisher: true,
            language: true,
            fingerprint: true,
            sections: true,
            fetchedAt: true,
            checkedAt: true,
            retryAt: true,
            space: true,
          },
        });
        if (!pages.length) break;
        for (const page of pages) {
          if (!cachePermitted(page.url)) {
            excluded++;
            continue;
          }
          const vectors = await tx.$queryRaw<
            { id: string; text: string; embedding: string }[]
          >`SELECT "id","text","embedding"::text AS embedding FROM "BrainWebChunk" WHERE "url"=${page.url} ORDER BY "id" LIMIT ${SOURCE_MAX_CHUNKS + 1}`;
          if (!vectors.length || vectors.length > SOURCE_MAX_CHUNKS)
            throw Error("EXPORT_CHUNK_BOUND");
          const expected = new Map<string, number>();
          const originalSections = page.sections as {
            heading: string;
            text: string;
          }[];
          // The retained corpus can contain an older complete version after a failed refresh.
          const v3 =
            createHash("sha256")
              .update(
                JSON.stringify({
                  version: "strict-sections-v3",
                  sections: originalSections.map(({ heading, text }) => ({
                    heading,
                    text,
                  })),
                }),
              )
              .digest("hex") === page.fingerprint;
          const textChunks = (v3 || currentExtraction(page.fingerprint, originalSections))
            ? checkedWebChunks(originalSections, vectors, page.url, page.fingerprint)
            : originalSections.map((s) => s.heading + "\n" + s.text);
          for (const text of textChunks)
            expected.set(text, (expected.get(text) ?? 0) + 1);
          const data = vectors.map((v) => {
            const embedding: unknown = JSON.parse(v.embedding);
            if (
              !Array.isArray(embedding) ||
              embedding.length !== 768 ||
              !embedding.every(
                (n) => typeof n === "number" && Number.isFinite(n),
              )
            )
              throw Error("EXPORT_VECTOR");
            const copies = expected.get(v.text) ?? 0;
            if (!copies) throw Error("EXPORT_TEXT_MISMATCH");
            if (copies === 1) expected.delete(v.text);
            else expected.set(v.text, copies - 1);
            return { id: v.id, text: v.text, embedding };
          });
          if (expected.size) throw Error("EXPORT_MISSING_TEXT");
          const line =
            JSON.stringify({
              source: page,
              policyAtExport: sourcePolicy(page.url),
              chunks: data,
            }) + "\n";
          bytes += Buffer.byteLength(line);
          if (bytes > 1024 * 1024 * 1024) throw Error("EXPORT_BYTE_BOUND");
          if (partBytes + Buffer.byteLength(line) > 8 * 1024 * 1024)
            await flushPart();
          partBytes += Buffer.byteLength(line);
          lines.push(line);
          chunks += data.length;
          spaces.add(page.space);
        }
        cursor = pages.at(-1)!.url;
      }
      await flushPart();
      return {
        pages: pagesWritten,
        chunks,
        excluded,
        spaces: [...spaces].sort(),
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: 180000,
    },
  );
  const manifest = {
    format: "suomihaku-public-source-export-v2",
    createdAt: new Date().toISOString(),
    pages: snapshot.pages,
    chunks: snapshot.chunks,
    excluded: snapshot.excluded,
    embeddingSpaces: snapshot.spaces,
    dimensions: 768,
    rawBytes: files.reduce((n, f) => n + f.rawBytes, 0),
    gzipBytes: files.reduce((n, f) => n + f.gzipBytes, 0),
    files,
    freshness:
      "Original fetchedAt and checkedAt preserved. Export time does not make guidance fresh.",
    importRequirements: [
      "Owner approval before production",
      "Recheck current source reuse policy and freshness",
      "Require identical embedding provider/model revision/space, or re-embed the stored text",
      "Upsert by URL and replace each complete source version atomically; never merge stale chunks",
      "No accounts, chats, credentials, crawler queue or usage ledger are included",
    ],
  };
  await writeFile(
    directory + "/manifest.json",
    JSON.stringify(manifest, null, 2),
    { flag: "wx" },
  );
  console.log(JSON.stringify({ directory, ...manifest }));
} finally {
  await db.$disconnect();
}
