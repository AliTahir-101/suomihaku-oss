import {
  readFile,
  writeFile,
  mkdir,
  rename,
  open,
  unlink,
} from "node:fs/promises";
import { loadLocalDatabase } from "./local-env";
import { embedTexts } from "../src/lib/brain/embedding-provider";
import { embeddingRequest } from "../src/lib/brain/embedding-contract";
import { reviewedRagCorpus } from "../src/lib/brain/rag-corpus";
import {
  chunkDocuments,
  corpusFingerprint,
  type RagIndex,
} from "../src/lib/brain/rag";
loadLocalDatabase();
process.env.BRAIN_EMBEDDING_PROVIDER = "ollama";
const path = "artifacts/brain-rag-index.json";
await mkdir("artifacts", { recursive: true });
const lock = await open(path + ".lock", "wx");
try {
  const chunks = chunkDocuments(reviewedRagCorpus);
  const space = embeddingRequest(process.env, ["probe"], "document").space;
  let old: RagIndex | null = null;
  try {
    old = JSON.parse(await readFile(path, "utf8"));
  } catch {
    /* First build. */
  }
  const next: RagIndex = {
    schema: 1,
    space,
    fingerprint: corpusFingerprint(reviewedRagCorpus),
    chunks: [],
  };
  let embedded = 0;
  for (const chunk of chunks) {
    const cached =
      old?.space === space
        ? old.chunks.find((c) => c.hash === chunk.hash)
        : null;
    if (
      cached &&
      cached.vector.length === 768 &&
      cached.vector.every(Number.isFinite) &&
      cached.vector.some((x) => x !== 0)
    ) {
      next.chunks.push(cached);
      continue;
    }
    const result = await embedTexts(
      [chunk.context + "\n" + chunk.text],
      "document",
      AbortSignal.timeout(30000),
      true,
    );
    if (result.space !== space) throw Error("REINDEX_REQUIRED");
    next.chunks.push({ ...chunk, vector: result.vectors[0] });
    embedded++;
  }
  await mkdir("artifacts", { recursive: true });
  await writeFile(path + ".tmp", JSON.stringify(next));
  await rename(path + ".tmp", path);
  console.log({
    documents: reviewedRagCorpus.length,
    chunks: chunks.length,
    embedded,
    reused: chunks.length - embedded,
  });
} finally {
  await lock.close();
  await unlink(path + ".lock");
}
