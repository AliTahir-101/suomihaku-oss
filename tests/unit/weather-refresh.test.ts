import test from "node:test";
import assert from "node:assert/strict";
import {
  createLocalFetchBudget,
  createReader,
} from "../../src/lib/weather/read";
import { historyRefreshPlan } from "../../src/lib/weather/history-policy";
void test("location refresh attempts share a budget and retain last-good data when exhausted", async () => {
  let now = 0,
    calls = 0;
  const reserve = createLocalFetchBudget(2, () => now);
  const read = createReader(
    async () => {
      reserve();
      return ++calls;
    },
    1000,
    () => now,
  );
  assert.equal((await read()).data, 1);
  assert.equal((await read()).data, 1);
  now = 1000;
  assert.equal((await read()).data, 2);
  now = 2000;
  assert.deepEqual(await read(), { data: 2, checked: 1000, failed: true });
  now = 62000;
  assert.equal((await read()).data, 3);
});
void test("history runs overnight in Helsinki across DST, excludes current UTC day and revisits corrections", () => {
  for (const [now, expected] of [
    ["2026-03-28T03:00:00Z", "2026-03-29T01:00:00.000Z"],
    ["2026-10-24T02:00:00Z", "2026-10-25T02:00:00.000Z"],
    ["2026-10-15T19:00:00Z", "2026-10-16T01:00:00.000Z"],
  ])
    assert.equal(historyRefreshPlan(Date.parse(now)).nextRun, expected);
  const plan = historyRefreshPlan(Date.parse("2026-10-15T19:00:00Z"));
  assert.equal(plan.end, "2026-10-14");
  assert.equal(plan.correctionStart, "2026-09-10");
  assert.deepEqual(plan.requests, [
    { start: "2026-09-10", end: "2026-10-10" },
    { start: "2026-10-11", end: "2026-10-14" },
  ]);
  assert.throws(() => historyRefreshPlan(NaN));
});
