import test from "node:test";
import assert from "node:assert/strict";
import fixture from "../fixtures/statfin/languages/2025.json";
import {
  decodeLanguages,
  prepareLanguages,
  languageFixture,
} from "../../src/lib/statistics/language-import";
void test("named languages preserve exact national counts and suppression", async () => {
  const result = await prepareLanguages(languageFixture);
  assert.equal(result.rows.length, 31518);
  const cell = (code: string) =>
    result.rows.find(
      (r) =>
        r.period === "2025" &&
        r.languageCode === code &&
        r.coordinate.includes('"SSS"') &&
        JSON.parse(r.coordinate).some(
          ([k, v]: string[]) => k === "alue_23_20260101" && v === "SSS",
        ),
    );
  assert.equal(cell("en")?.value, "39100");
  assert.equal(cell("ur")?.value, "9512");
  assert.ok(Number(cell("hi")?.value) > 0);
  assert.ok(
    result.rows.some(
      (r) =>
        r.languageCode === "ur" &&
        r.status === "suppressed" &&
        r.value === null,
    ),
  );
});
void test("language parser rejects disclosure flags on numeric counts and unknown units", () => {
  const bad = structuredClone(fixture);
  const i = bad.value.findIndex((v) => v !== null);
  (bad.status as Record<string, string>)[String(i)] = "...";
  assert.throws(() => decodeLanguages(bad, "2025"), /VALUE_INVALID/);
  const wrong = structuredClone(fixture);
  wrong.dimension.contentscode.category.unit["vaerak-vaesto"].base = "percent";
  assert.throws(() => decodeLanguages(wrong, "2025"), /UNIT_CHANGED/);
});
void test("a revision across language year slices cannot publish", async () => {
  let calls = 0;
  await assert.rejects(
    prepareLanguages(async (q) => {
      const value = structuredClone(await languageFixture(q));
      if (q && ++calls === 2)
        (value as { updated: string }).updated = "2026-10-10T00:00:00Z";
      return value;
    }),
    /REVISION_INVALID/,
  );
});
