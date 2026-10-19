import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

void test("free-text search does not bypass model routing with a keyword journey", () => {
  const route = readFileSync("src/app/api/search/route.ts", "utf8");
  assert.doesNotMatch(route, /movingJourney|moving-journey/);
  assert.match(route, /maybeResearchLoop/);
  assert.match(route, /maybeOfficialWeb/);
});
