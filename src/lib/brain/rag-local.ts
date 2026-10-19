import "server-only";
import { readFile, stat } from "node:fs/promises";
import { embedTexts } from "./embedding-provider";
import { reviewedRagCorpus } from "./rag-corpus";
import { retrieveRag, type RagIndex } from "./rag";
import type { BrainLanguage } from "./answer";
export async function localRetrievalContext(
  query: string,
  language: BrainLanguage,
  signal: AbortSignal,
) {
  if (
    process.env.APP_ENV !== "local" ||
    process.env.BRAIN_CHAT_PROVIDER !== "ollama" ||
    (process.env.BRAIN_EMBEDDING_PROVIDER ?? "ollama") !== "ollama"
  )
    return [];
  const path = "artifacts/brain-rag-index.json";
  try {
    if ((await stat(path)).size > 5_000_000) throw Error("RAG_INDEX_LIMIT");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
  const index = JSON.parse(await readFile(path, "utf8")) as RagIndex;
  const embedding = await embedTexts([query], "query", signal, true);
  let hits;
  try { hits = retrieveRag({
    query,
    language,
    space: embedding.space,
    vector: embedding.vectors[0],
    index,
    documents: reviewedRagCorpus,
    limit: 4,
  }); } catch (error) {
    if (error instanceof Error && error.message === "REINDEX_REQUIRED") return [];
    throw error;
  }
  let contextBytes = 0;
  const boundedHits = hits.filter((hit) => {
    const bytes = new TextEncoder().encode(hit.chunk.text).length;
    if (contextBytes + bytes > 2400) return false;
    contextBytes += bytes;
    return true;
  }).slice(0, 2);
  return boundedHits.map((hit) => ({
    topic: hit.document.topic,
    context: hit.chunk.text,
    source: hit.document.url,
    reviewedAt: hit.document.reviewedAt,
    authority: hit.document.authority,
  }));
}
