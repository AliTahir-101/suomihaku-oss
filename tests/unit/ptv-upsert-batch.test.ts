import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ptvUpsertBatch } from "../../src/lib/ptv/national-reconcile";
import { inboxProgress } from "../../src/lib/ptv/national-import";
import { entities } from "../../src/lib/ptv/national-contract";

void test("catch-up upserts apply 100 inbox rows per step, never more than the stored lookup", () => {
  assert.equal(ptvUpsertBatch, 100);
  const source = readFileSync("src/lib/ptv/national-reconcile.ts", "utf8");
  // The upsert inbox read and the stored-content lookup share the same bound,
  // so semantic change detection always sees every row of the batch.
  assert.equal(source.match(/take: ptvUpsertBatch/g)?.length, 2);
  assert.doesNotMatch(source, /take: 10,/);
});

type CountArgs = { where: Record<string, unknown> };
const fakeDb = (rows: number, seen: CountArgs[] = [], fail = false) =>
  ({
    ptvChange: {
      count: (args: CountArgs) => {
        seen.push(args);
        return fail ? Promise.reject(new Error("db down")) : Promise.resolve(rows);
      },
    },
  }) as unknown as Parameters<typeof inboxProgress>[0];

void test("run result exposes the upsert cursor and rows left after it", async () => {
  const seen: CountArgs[] = [];
  const progress = await inboxProgress(fakeDb(1780, seen), {
    id: "b1",
    entityIndex: entities.length,
    syncState: {
      index: 3,
      phase: "catchup",
      delta: { step: "upsert", page: 75, after: "c3ca98f5", changed: true, retries: 0 },
    },
  });
  assert.deepEqual(progress, { deltaAfter: "c3ca98f5", rowsLeft: 1780 });
  assert.deepEqual(seen[0].where, {
    buildId: "b1",
    entity: "service-channel",
    kind: "published",
    contentId: { gt: "c3ca98f5" },
  });
});

void test("remove step counts archived rows; first step has no cursor", async () => {
  const seen: CountArgs[] = [];
  const progress = await inboxProgress(fakeDb(40, seen), {
    id: "b1",
    entityIndex: entities.length,
    syncState: { index: 4, delta: { step: "remove", page: 2, changed: false, retries: 0 } },
  });
  assert.deepEqual(progress, { rowsLeft: 40 });
  assert.deepEqual(seen[0].where, { buildId: "b1", entity: "connection", kind: "archived" });
});

void test("feed steps, census and count failures add nothing to the result", async () => {
  const feed = await inboxProgress(fakeDb(5), {
    id: "b1",
    entityIndex: entities.length,
    syncState: { index: 0, delta: { step: "published", page: 3, changed: false, retries: 0 } },
  });
  assert.deepEqual(feed, {});
  const census = await inboxProgress(fakeDb(5), {
    id: "b1",
    entityIndex: 2,
    syncState: { index: 0, delta: { step: "upsert", page: 1, after: "x", changed: false, retries: 0 } },
  });
  assert.deepEqual(census, {});
  const failed = await inboxProgress(fakeDb(5, [], true), {
    id: "b1",
    entityIndex: entities.length,
    syncState: { index: 3, delta: { step: "upsert", page: 75, after: "abc", changed: true, retries: 0 } },
  });
  assert.deepEqual(failed, { deltaAfter: "abc" });
});
