import { createHash } from "node:crypto";
import type { BrainLanguage } from "./answer";
import { safeSource } from "./chat-sources";
export type RagDocument = {
  id: string;
  version: string;
  title: string;
  text: string;
  language: BrainLanguage;
  topic: string;
  url: string;
  publisher: string;
  authority: "editorial" | "official" | "promotional";
  approved: boolean;
  use: "full" | "quote-only" | "link-only";
  reviewedAt: string;
  reviewDue: string;
};
export type RagChunk = {
  id: string;
  documentId: string;
  hash: string;
  text: string;
  context: string;
};
export type RagIndex = {
  schema: 1;
  space: string;
  fingerprint: string;
  chunks: (RagChunk & { vector: number[] })[];
};
const hash = (text: string) => createHash("sha256").update(text).digest("hex");
export function eligible(d: RagDocument, now: Date) {
  return (
    d.approved &&
    d.authority !== "promotional" &&
    d.use === "full" &&
    safeSource(d.url) &&
    Number.isFinite(now.getTime()) &&
    Number.isFinite(Date.parse(d.reviewedAt)) &&
    Date.parse(d.reviewedAt) <= now.getTime() &&
    now.getTime() < Date.parse(d.reviewDue)
  );
}
export function corpusFingerprint(documents: RagDocument[]) {
  return hash(
    JSON.stringify([...documents].sort((a, b) => a.id.localeCompare(b.id))),
  );
}
// Small reviewed prose only. Rich file parsing is deliberately outside this boundary.
export function chunkDocuments(
  documents: RagDocument[],
  now = new Date(),
): RagChunk[] {
  if (
    documents.length > 100 ||
    new Set(documents.map((d) => d.id)).size !== documents.length
  )
    throw Error("RAG_CORPUS_LIMIT");
  const chunks: RagChunk[] = [];
  for (const d of documents) {
    if (!eligible(d, now)) continue;
    if (
      !d.id ||
      !d.version ||
      !d.title ||
      !d.publisher ||
      d.text.length > 12000
    )
      throw Error("RAG_DOCUMENT_INVALID");
    const sentences = d.text
      .split(/(?<=[.!?])\s+|\n\s*\n/u)
      .map((s) => s.trim())
      .filter(Boolean);
    // Keep sentences intact and give every chunk its title and language context.
    let group = "";
    const flush = () => {
      if (!group) return;
      const context = `${d.title} | ${d.language} | ${d.publisher}`;
      const contentHash = hash(
        d.id + "|" + d.version + "|" + context + "|" + group,
      );
      if (!chunks.some((chunk) => chunk.hash === contentHash)) chunks.push({
        id: contentHash.slice(0, 24),
        documentId: d.id,
        hash: contentHash,
        text: group,
        context,
      });
      group = "";
    };
    for (const sentence of sentences) {
      if (new TextEncoder().encode(sentence).length > 2400)
        throw Error("RAG_CHUNK_LIMIT");
      if (
        group &&
        new TextEncoder().encode(group + " " + sentence).length > 900
      )
        flush();
      group += (group ? " " : "") + sentence;
    }
    flush();
  }
  if (chunks.length > 400) throw Error("RAG_CORPUS_LIMIT");
  return chunks;
}
const stopwords = new Set(
  "a an the is are was were how what in at of for to and does it do many much last year on och i hur vad var är det en ett för på av som mitä miten on oli ja se että vuonna kuinka paljon в во на и как что сколько было был за по это прошлом году".split(
    " ",
  ),
);
const terms = (text: string): string[] =>
  text
    .normalize("NFKC")
    .toLocaleLowerCase()
    .match(/[\p{L}\p{N}]+/gu) ?? [];
export function retrieveRag(input: {
  query: string;
  language: BrainLanguage;
  topic?: string;
  limit?: number;
  space: string;
  vector: number[];
  index: RagIndex;
  documents: RagDocument[];
  now?: Date;
}) {
  const { query, language, topic, space, vector, index, documents } = input,
    now = input.now ?? new Date();
  if (!query.trim() || query.length > 1500) throw Error("RAG_QUERY_LIMIT");
  if (
    index.schema !== 1 ||
    index.space !== space ||
    index.fingerprint !== corpusFingerprint(documents)
  )
    throw Error("REINDEX_REQUIRED");
  if (new Set(index.chunks.map((c) => c.id)).size !== index.chunks.length)
    throw Error("RAG_DUPLICATE");
  if (
    index.chunks.length > 400 ||
    !vector.length ||
    vector.length > 1536 ||
    vector.some((x) => !Number.isFinite(x)) ||
    !vector.some((x) => x !== 0)
  )
    throw Error("RAG_VECTOR_INVALID");
  const expected = new Map(
    chunkDocuments(documents, now).map((c) => [c.id, c]),
  );
  const docs = new Map(documents.map((d) => [d.id, d]));
  const candidates = index.chunks.filter((c) => {
    const d = docs.get(c.documentId),
      approved = expected.get(c.id);
    return (
      d &&
      eligible(d, now) &&
      d.language === language &&
      (!topic || d.topic === topic) &&
      approved?.hash === c.hash &&
      approved.text === c.text &&
      approved.context === c.context
    );
  });
  if (!candidates.length) return [];
  const tokens = candidates.map((c) => terms(c.context + " " + c.text)),
    q = [...new Set(terms(query))].filter((t) => !stopwords.has(t));
  const avg = tokens.reduce((sum, t) => sum + t.length, 0) / tokens.length;
  const lexical = tokens.map((t) =>
    q.reduce((score, term) => {
      const df = tokens.filter((row) => row.includes(term)).length,
        tf = t.filter((w) => w === term).length;
      const idf = Math.log(1 + (tokens.length - df + 0.5) / (df + 0.5));
      return (
        score + (idf * tf * 2.2) / (tf + 1.2 * (0.25 + (0.75 * t.length) / avg))
      );
    }, 0),
  );
  const norm = Math.sqrt(vector.reduce((s, x) => s + x * x, 0));
  const semantic = candidates.map((c) => {
    if (
      c.vector.length !== vector.length ||
      c.vector.some((x) => !Number.isFinite(x))
    )
      throw Error("RAG_VECTOR_INVALID");
    const n = Math.sqrt(c.vector.reduce((s, x) => s + x * x, 0));
    if (!n) throw Error("RAG_VECTOR_INVALID");
    return c.vector.reduce((s, x, i) => s + x * vector[i], 0) / (n * norm);
  });
  const order = (scores: number[]) =>
    scores
      .map((score, i) => ({ score, i }))
      .sort((a, b) => b.score - a.score || a.i - b.i);
  const lex = order(lexical).filter((x) => x.score > 0),
    sem = order(semantic);
  // Reciprocal rank fusion; scores rank candidates, they are not answer confidence.
  return candidates
    .map((chunk, i) => ({
      chunk,
      document: docs.get(chunk.documentId)!,
      semantic: semantic[i],
      lexical: lexical[i],
      score:
        1 / (60 + sem.findIndex((x) => x.i === i) + 1) +
        (lex.some((x) => x.i === i)
          ? 1 / (60 + lex.findIndex((x) => x.i === i) + 1)
          : 0),
    }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.lexical - a.lexical ||
        b.semantic - a.semantic ||
        a.chunk.id.localeCompare(b.chunk.id),
    )
    .slice(0, Math.max(1, Math.min(8, input.limit ?? 2)));
}
