import { test } from "node:test";
import assert from "node:assert/strict";
import { nextScheduledRun } from "../../src/lib/job-schedule";
await test("late and missed weekly ticks preserve the overnight slot without backlog", () => {
  const due = new Date("2026-10-16T00:00:00Z");
  assert.equal(
    nextScheduledRun(
      due,
      168,
      Date.parse("2026-10-16T00:16:00Z"),
    ).toISOString(),
    "2026-10-23T00:00:00.000Z",
  );
  assert.equal(
    nextScheduledRun(
      due,
      168,
      Date.parse("2026-11-06T08:00:00Z"),
    ).toISOString(),
    "2026-11-13T00:00:00.000Z",
  );
  const clock = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Helsinki",
    hour: "2-digit",
    minute: "2-digit",
  });
  assert.equal(clock.format(due), "03:00");
  assert.equal(clock.format(new Date("2026-11-13T00:00:00Z")), "02:00");
  assert.throws(() => nextScheduledRun(new Date("invalid"), 168));
});
