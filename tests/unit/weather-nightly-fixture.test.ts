import { test } from "node:test";
import assert from "node:assert/strict";
import {
  initialHistoryChunks,
  nightlyChunk,
} from "../fixtures/weather-history-nightly";
import { historyRefreshPlan } from "../../src/lib/weather/history-policy";

void test("270 historical stations alone cannot establish a 95% overlap regression", () => {
  const plan = historyRefreshPlan(Date.parse("2026-10-17T02:00:00Z"));
  for (const count of [242, 270]) {
    const chunks = initialHistoryChunks(count);
    assert.equal(
      new Set(chunks.flatMap((c) => c.stations.map((s) => s.id))).size,
      270,
    );
    const range = plan.requests[0];
    const before = chunks
      .flatMap((c) => c.rows)
      .filter((r) => r.day >= range.start && r.day <= range.end).length;
    const received = nightlyChunk(range.start, range.end).rows.length;
    assert.equal(received < before * 0.95, count === 270);
  }
});
