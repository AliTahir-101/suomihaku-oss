import assert from "node:assert/strict";
import { test } from "node:test";
import { hasNewPublication } from "../../src/lib/statistics/publications";
await test("update notice requires changed published dependencies, never a scheduled check", () => {
  const displayed = { municipalities: "p1", age: "a1", languages: null };
  for (const response of [
    null,
    [],
    {},
    { error: "Unavailable" },
    {
      municipalities: "p1",
      age: "a1",
      lastCheckedAt: "tomorrow",
      services: "unrelated-new",
    },
    { municipalities: null, age: "" },
  ])
    assert.equal(hasNewPublication(displayed, response), false);
  assert.equal(hasNewPublication(displayed, { age: "a2" }), true);
  assert.equal(
    hasNewPublication(displayed, { languages: "first-publication" }),
    true,
  );
});
