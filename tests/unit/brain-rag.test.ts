import test from "node:test";
import assert from "node:assert/strict";
import {
  chunkDocuments,
  corpusFingerprint,
  retrieveRag,
  type RagDocument,
} from "../../src/lib/brain/rag";
const doc: RagDocument = {
  id: "test",
  version: "1",
  title: "Population",
  text: "Resident population at year end.",
  language: "en",
  topic: "population",
  url: "https://statfin.stat.fi/",
  publisher: "Suomihaku",
  authority: "editorial",
  approved: true,
  use: "full",
  reviewedAt: "2026-01-01",
  reviewDue: "2027-01-01",
};
const now = new Date("2026-10-16");
const docs = [doc];
const index = {
  schema: 1 as const,
  space: "local/test/1",
  fingerprint: corpusFingerprint(docs),
  chunks: chunkDocuments(docs, now).map((c) => ({ ...c, vector: [1, 0] })),
};
const input = {
  query: "resident population",
  language: "en" as const,
  space: index.space,
  vector: [1, 0],
  index,
  documents: docs,
  now,
};
void test("retrieval validates revision, content and duplicate identities", () => {
  assert.equal(retrieveRag(input).length, 1);
  assert.throws(() => retrieveRag({ ...input, space: "changed" }), /REINDEX/);
  assert.throws(
    () => retrieveRag({ ...input, documents: [{ ...doc, approved: false }] }),
    /REINDEX/,
  );
  assert.throws(
    () =>
      retrieveRag({
        ...input,
        index: { ...index, chunks: [...index.chunks, ...index.chunks] },
      }),
    /DUPLICATE/,
  );
  assert.equal(
    retrieveRag({
      ...input,
      index: {
        ...index,
        chunks: index.chunks.map((c) => ({ ...c, text: "forged" })),
      },
    }).length,
    0,
  );
  assert.throws(() => retrieveRag({ ...input, vector: [NaN, 0] }), /VECTOR/);
});
void test("expired, quote-only, unapproved and promotional text cannot enter model context", () => {
  for (const change of [
    { approved: false },
    { authority: "promotional" as const },
    { use: "quote-only" as const },
    { use: "link-only" as const },
    { reviewDue: "2026-01-02" },
    { url: "https://attacker.example/" },
  ])
    assert.equal(chunkDocuments([{ ...doc, ...change }], now).length, 0);
  assert.equal(retrieveRag({ ...input, language: "fi" }).length, 0);
  assert.equal(
    retrieveRag({ ...input, now: new Date("2027-02-01") }).length,
    0,
  );
});

void test("repeated identical chunks are indexed once without merging different sources", () => {
  const sentence = "Population data describes registered residents and published source periods ".repeat(8) + ".";
  const repeated = { ...doc, text: sentence + "\n\n" + sentence };
  const chunks = chunkDocuments([repeated], now);
  assert.equal(chunks.length, 1);
  assert.equal(chunkDocuments([repeated, { ...repeated, id: "other-source" }], now).length, 2);
});
