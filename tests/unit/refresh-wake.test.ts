import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseIdleHint,
  shouldSkipIdle,
  saveIdleHint,
  heartbeatStale,
  idleLimitMs,
} from "../../src/lib/refresh-wake";
const now = 1_800_000_000_000;
const hint = { checkedAt: now, nextCheckAt: now + idleLimitMs };

void test("idle hints expire at a fixed deadline, including stale replicas", async () => {
  const store = { get: async () => JSON.stringify(hint) };
  assert.equal(await shouldSkipIdle(store, now + 1000), true);
  assert.equal(await shouldSkipIdle(store, now + idleLimitMs), false);
  assert.equal(await shouldSkipIdle(store, now + idleLimitMs + 1), false);
});
void test("missing, malformed, oversized, future and unbounded hints cannot suspend work", async () => {
  for (const value of [
    null,
    "bad",
    "null",
    "{}",
    "x".repeat(257),
    JSON.stringify({ checkedAt: now + 1, nextCheckAt: now + 500 }),
    JSON.stringify({ ...hint, nextCheckAt: now + idleLimitMs + 1 }),
    JSON.stringify({ ...hint, nextCheckAt: now }),
  ]) {
    assert.equal(parseIdleHint(value, now), null);
    assert.equal(await shouldSkipIdle({ get: async () => value }, now), false);
  }
});
void test("KV failure permits database checks and cannot undo successful import", async () => {
  assert.equal(
    await shouldSkipIdle(
      {
        get: async () => {
          throw Error("offline");
        },
      },
      now,
    ),
    false,
  );
  await saveIdleHint(
    {
      put: async () => {
        throw Error("offline");
      },
    },
    hint,
  );
});
void test("intentional idle is healthy, but a stopped runner still becomes stale", () => {
  const heartbeat = { updatedAt: new Date(now), value: JSON.stringify(hint) };
  assert.equal(heartbeatStale(heartbeat, now + 14 * 60_000), false);
  assert.equal(heartbeatStale(heartbeat, now + 26 * 60_000), true);
  assert.equal(heartbeatStale(null, now), true);
  assert.equal(
    heartbeatStale(
      { updatedAt: new Date(now), value: "{}" },
      now + 11 * 60_000,
    ),
    true,
  );
  assert.equal(
    heartbeatStale(
      {
        ...heartbeat,
        value: JSON.stringify({ ...hint, nextCheckAt: now + 99 * 60_000 }),
      },
      now + 11 * 60_000,
    ),
    true,
  );
});

void test("slow heartbeat writes do not mistake intentional idle for an outage", () => {
  const heartbeat = {
    updatedAt: new Date(now + 8000),
    value: JSON.stringify(hint),
  };
  assert.equal(heartbeatStale(heartbeat, now + 14 * 60_000), false);
  assert.equal(heartbeatStale(heartbeat, now + 26 * 60_000), true);
});
