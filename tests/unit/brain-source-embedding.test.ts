import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  embedSourceSections,
  checkedWebChunks,
} from "../../src/lib/brain/source-embedding";
import { sourceChunks } from "../../src/lib/brain/source-extraction";
import { sourceFingerprint } from "../../src/lib/brain/web-cache-policy";
const url = "https://official-search.example.test/example";
const record = (texts: string[], fp: string) =>
  texts.map((text, i) => ({
    id: createHash("sha256")
      .update(url + "|" + i + "|" + fp)
      .digest("hex"),
    text,
  }));
for (const text of [
  "English guidance. ",
  "Suomenkielinen ohje. ",
  "Svenska anvisningar. ",
  "Русские инструкции. ",
]) {
  void test(
    "lossless context retry and archive reconstruction: " + text,
    async () => {
      const sections = [
          {
            heading: "Source",
            text: Array.from(
              { length: 180 },
              (_, i) => String(i) + " " + text,
            ).join(""),
          },
        ],
        fp = sourceFingerprint(sections);
      let calls = 0;
      const result = await embedSourceSections(
        sections,
        "local",
        async (texts) => {
          calls++;
          if (texts.some((t) => Buffer.byteLength(t) > 1400))
            throw Error("EMBEDDING_CONTEXT_LIMIT");
          return { space: "local", vectors: texts.map(() => [1]) };
        },
        new AbortController().signal,
      );
      assert.ok(calls > 1);
      assert.equal(sourceFingerprint(sections), fp);
      assert.deepEqual(
        checkedWebChunks(
          sections,
          record(result.chunks, fp).reverse(),
          url,
          fp,
        ),
        result.chunks,
      );
      assert.deepEqual(
        checkedWebChunks(sections, record(sourceChunks(sections), fp), url, fp),
        sourceChunks(sections),
      );
      const corrupted = record([...result.chunks.slice(0, -1)], fp);
      assert.throws(() => checkedWebChunks(sections, corrupted, url, fp));
      const altered = [...result.chunks];
      altered[0] += " altered";
      assert.throws(() =>
        checkedWebChunks(sections, record(altered, fp), url, fp),
      );
      assert.throws(() =>
        checkedWebChunks(
          sections,
          record([...result.chunks].reverse(), fp),
          url,
          fp,
        ),
      );
    },
  );
}
void test("retry remains bounded, cancellation/provider failures and chunk cap are not bypassed", async () => {
  const sections = [{ heading: "Evidence", text: "a".repeat(6000) }];
  let calls = 0;
  await assert.rejects(
    embedSourceSections(
      sections,
      "x",
      async () => {
        calls++;
        throw Error("EMBEDDING_CONTEXT_LIMIT");
      },
      new AbortController().signal,
    ),
    /EMBEDDING_CONTEXT_LIMIT/,
  );
  assert.equal(calls, 3);
  calls = 0;
  await assert.rejects(
    embedSourceSections(
      sections,
      "x",
      async () => {
        calls++;
        throw Error("PROVIDER");
      },
      new AbortController().signal,
    ),
    /PROVIDER/,
  );
  assert.equal(calls, 1);
  await assert.rejects(
    embedSourceSections(
      sections,
      "x",
      async (texts) => ({ space: "other", vectors: texts.map(() => [1]) }),
      new AbortController().signal,
    ),
    /REINDEX_REQUIRED/,
  );
  const cancel = new AbortController();
  cancel.abort(Error("CANCELLED"));
  await assert.rejects(
    embedSourceSections(
      sections,
      "x",
      async () => {
        throw Error("UNREACHABLE");
      },
      cancel.signal,
    ),
    /CANCELLED/,
  );
  await assert.rejects(
    embedSourceSections(
      [{ heading: "x", text: "a".repeat(140000) }],
      "x",
      async () => {
        throw Error("EMBEDDING_CONTEXT_LIMIT");
      },
      new AbortController().signal,
    ),
    /SOURCE_CHUNK_LIMIT/,
  );
});
void test("integrity rejects duplicated IDs, missing prefixes, excess and navigation chunks", () => {
  const sections = [
      { heading: "One", text: "first" },
      { heading: "Nav", text: "skip", kind: "navigation" as const },
      { heading: "Two", text: "second" },
    ],
    fp = sourceFingerprint(sections),
    chunks = sourceChunks(sections),
    rows = record(chunks, fp);
  assert.deepEqual(checkedWebChunks(sections, rows, url, fp), chunks);
  assert.throws(() => checkedWebChunks(sections, [rows[0], rows[0]], url, fp));
  for (const altered of [
    ["first", chunks[1]],
    [...chunks, "Extra\ntext"],
    [chunks[0], "Nav\nskip", chunks[1]],
  ])
    assert.throws(() =>
      checkedWebChunks(sections, record(altered, fp), url, fp),
    );
});
