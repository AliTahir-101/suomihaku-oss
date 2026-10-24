import { createHash } from "node:crypto";
import {
  sourceChunks,
  SOURCE_MAX_CHUNKS,
  type SourceSection,
} from "./source-extraction";

type Embed = (
  texts: string[],
  signal: AbortSignal,
) => Promise<{ space: string; vectors: number[][] }>;
// Only explicit context overflow retries. Never truncate, combine vectors, or swallow other failures.
export async function embedSourceSections(
  sections: SourceSection[],
  space: string,
  embed: Embed,
  signal: AbortSignal,
) {
  for (const byteLimit of [2800, 1400, 700] as const) {
    const chunks = sourceChunks(sections, byteLimit);
    const vectors: number[][] = [];
    try {
      for (let i = 0; i < chunks.length; i += 4) {
        signal.throwIfAborted();
        const batch = chunks.slice(i, i + 4);
        const result = await embed(batch, signal);
        if (result.space !== space) throw Error("REINDEX_REQUIRED");
        if (result.vectors.length !== batch.length)
          throw Error("EMBEDDING_RESPONSE");
        vectors.push(...result.vectors);
      }
      signal.throwIfAborted();
      return { chunks, vectors };
    } catch (e) {
      if (
        !(e instanceof Error) ||
        e.message !== "EMBEDDING_CONTEXT_LIMIT" ||
        byteLimit === 700
      )
        throw e;
    }
  }
  throw Error("EMBEDDING_CONTEXT_LIMIT");
}

// Reconstruct the original ordinal from its stable ID, then prove exact complete text coverage.
export function checkedWebChunks(
  sections: SourceSection[],
  records: { id: string; text: string }[],
  url: string,
  fingerprint: string,
): string[] {
  if (!records.length || records.length > SOURCE_MAX_CHUNKS)
    throw Error("CORPUS_CHUNK_BOUND");
  const byId = new Map(records.map((r) => [r.id, r.text]));
  if (byId.size !== records.length) throw Error("CORPUS_TEXT_MISMATCH");
  const ordered = records.map((_, i) => {
    const id = createHash("sha256")
      .update(url + "|" + i + "|" + fingerprint)
      .digest("hex");
    const text = byId.get(id);
    if (text === undefined || Buffer.byteLength(text) > 2800)
      throw Error("CORPUS_TEXT_MISMATCH");
    return text;
  });
  let i = 0;
  for (const section of sections) {
    if (section.kind === "navigation") continue;
    const prefix = section.heading + "\n";
    let remaining = section.text;
    while (remaining) {
      const chunk = ordered[i++];
      if (!chunk?.startsWith(prefix)) throw Error("CORPUS_TEXT_MISMATCH");
      const part = chunk.slice(prefix.length);
      if (!part || !remaining.startsWith(part))
        throw Error("CORPUS_TEXT_MISMATCH");
      remaining = remaining.slice(part.length);
    }
  }
  if (i !== ordered.length) throw Error("CORPUS_TEXT_MISMATCH");
  return ordered;
}
