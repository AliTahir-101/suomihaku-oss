import assert from "node:assert/strict";
import { test } from "node:test";
import {
  classifySnapshots,
  type Snapshot,
} from "../../src/lib/operations/snapshot-policy";
const now = new Date("2026-10-14T00:00:00Z");
const row = (id: string, overrides: Partial<Snapshot> = {}): Snapshot => ({
  family: "statistics",
  id,
  catalogue: "population",
  mode: "live",
  current: false,
  complete: true,
  createdAt: new Date("2025-01-01"),
  ...overrides,
});
await test("preserves current, two rollback snapshots and incomplete work", () => {
  const rows = [
    row("current", { current: true, createdAt: new Date("2026-01-01") }),
    row("a"),
    row("b"),
    row("c"),
    row("capture", { complete: false }),
  ];
  const result = classifySnapshots(rows, now);
  assert.deepEqual(
    result.filter((r) => r.reviewCandidate).map((r) => r.id),
    ["c"],
  );
  assert.equal(result.at(-1)?.reason, "incomplete-or-recoverable");
  assert.deepEqual(
    classifySnapshots([...rows].reverse(), now)
      .filter((r) => r.reviewCandidate)
      .map((r) => r.id),
    ["c"],
  );
});
await test("isolates source modes and requires a valid current publication", () => {
  const result = classifySnapshots(
    [
      row("live", { current: true }),
      row("fixture", { mode: "fixture" }),
      row("other", { catalogue: "other" }),
      row("broken", { catalogue: "broken", current: true, complete: false }),
      row("old", { catalogue: "broken" }),
    ],
    now,
  );
  assert.equal(
    result.some((r) => r.reviewCandidate),
    false,
  );
});
await test("protects recent, future and newer-than-current snapshots", () => {
  const result = classifySnapshots(
    [
      row("current", { current: true }),
      row("recent", { createdAt: new Date("2026-10-13") }),
      row("future", { createdAt: new Date("2027-01-01") }),
      row("failed", { family: "ptv", complete: false }),
    ],
    now,
  );
  assert.equal(
    result.some((r) => r.reviewCandidate),
    false,
  );
});
await test("30-day review boundary retains recent history beyond rollback slots", () => {
  const result = classifySnapshots(
    [
      row("current", { current: true, createdAt: now }),
      row("rollback-one", { createdAt: new Date(now.getTime() - 86400000) }),
      row("rollback-two", {
        createdAt: new Date(now.getTime() - 2 * 86400000),
      }),
      row("recent", { createdAt: new Date(now.getTime() - 29 * 86400000) }),
      row("boundary", { createdAt: new Date(now.getTime() - 30 * 86400000) }),
    ],
    now,
  );
  assert.equal(
    result.find((r) => r.id === "recent")?.reason,
    "within-30-day-window",
  );
  assert.deepEqual(
    result.filter((r) => r.reviewCandidate).map((r) => r.id),
    ["boundary"],
  );
});
