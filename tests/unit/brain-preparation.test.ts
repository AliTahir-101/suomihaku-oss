import { test } from "node:test";
import assert from "node:assert/strict";
import {
  checkedRun,
  candidateUrl,
  assertBinding,
  checkedVectors,
  contentInvariant,
  type Preparation,
} from "../../scripts/brain-preparation";
const url = "postgresql://local:local@127.0.0.1:5433/suomihaku_local";
const database = "suomihaku_test_" + "a".repeat(32);
const binding: Preparation = {
  version: 1,
  run: "test",
  archive: "fixture",
  database,
  manifestHash: "a",
  codeHash: "b",
  space: "ollama/model/revision/768",
  mode: "reuse",
};
void test("preparation cannot target a remote or source database", () => {
  assert.throws(() =>
    candidateUrl(url.replace("127.0.0.1", "example.com"), database),
  );
  assert.throws(() => candidateUrl(url, "suomihaku_local"));
  assert.throws(() =>
    candidateUrl(url.replace("suomihaku_local", database), database),
  );
  assert.equal(new URL(candidateUrl(url, database)).pathname, "/" + database);
});
void test("run names cannot escape artifact directory or enter SQL", () => {
  for (const v of ["../x", "x/y", "x'--", "", "x".repeat(65)])
    assert.throws(() => checkedRun(v));
  assert.equal(checkedRun("local-review-1"), "local-review-1");
});
void test("every binding dimension is immutable across resume", () => {
  assert.doesNotThrow(() => assertBinding(binding, { ...binding }));
  for (const key of [
    "run",
    "archive",
    "database",
    "manifestHash",
    "codeHash",
    "space",
    "mode",
  ] as const)
    assert.throws(
      () => assertBinding(binding, { ...binding, [key]: "different" }),
      /INPUT_CHANGED/,
    );
});
void test("reject partial, wrong-sized, zero and non-finite embeddings", () => {
  const good = Array.from({ length: 768 }, (_, i) => (i === 0 ? 1 : 0));
  assert.doesNotThrow(() => checkedVectors([good], 1));
  for (const bad of [[], [1], Array(768).fill(0), [...good.slice(1), NaN]])
    assert.throws(() => checkedVectors([bad], 1));
  assert.throws(() => checkedVectors([good], 2));
});
void test("re-embedding can change only derived fields, never source text or dates", () => {
  const row = { text: "saved", fetchedAt: "2026-10-20", embedding: "old" };
  assert.equal(
    contentInvariant(row, "webChunks"),
    contentInvariant({ ...row, embedding: "new" }, "webChunks"),
  );
  assert.notEqual(
    contentInvariant(row, "webChunks"),
    contentInvariant({ ...row, text: "changed" }, "webChunks"),
  );
  assert.notEqual(
    contentInvariant(row, "webChunks"),
    contentInvariant({ ...row, fetchedAt: "today" }, "webChunks"),
  );
  const doc = {
    status: "pending",
    error: null,
    indexedAt: null,
    space: "old",
    sections: ["original"],
    snapshotPublishedAt: "old",
  };
  assert.equal(
    contentInvariant(doc, "ptvDocuments"),
    contentInvariant(
      { ...doc, status: "ready", indexedAt: "now", space: "new" },
      "ptvDocuments",
    ),
  );
  assert.notEqual(
    contentInvariant({ ...doc, status: "held" }, "ptvDocuments"),
    contentInvariant({ ...doc, status: "ready" }, "ptvDocuments"),
  );
});
