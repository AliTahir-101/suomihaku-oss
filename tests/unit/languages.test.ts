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

import {
  rankedLanguages,
  type LanguageSnapshot,
} from "../../src/lib/statistics/languages";
import { languagePlan } from "../../src/lib/statistics/language-import";
import metadata from "../fixtures/statfin/languages/metadata.json";
void test("complete capture plans every published category, never a preferred-language list", () => {
  const plan = languagePlan(metadata, true);
  const source = metadata.variables.find(
    (v) => v.code === "kieli_15_20180102",
  )!;
  assert.deepEqual(plan.expected.kieli_15_20180102, source.values);
  assert.ok(source.values.length > 100);
});
void test("top languages use actual unrounded counts, exclude aggregates and suppression, and do not force Urdu/Hindi", () => {
  const snapshot = {
    versionId: "test",
    sourceMode: "fixture",
    sourceUpdatedAt: "2026-01-01",
    retrievedAt: "2026-01-01",
    lastCheckedAt: null,
    years: ["2025"],
    cells: {
      KU091: {
        SSS: [["10000", "observed"]],
        "02": [["9000", "observed"]],
        ...Object.fromEntries(
          Array.from({ length: 16 }, (_, i) => [
            "a" + String.fromCharCode(97 + i),
            [[String(100 + i), "observed"]],
          ]),
        ),
        ur: [["10", "observed"]],
        hi: [[null, "suppressed"]],
        fi: [["5000", "observed"]],
        sv: [["115", "observed"]],
      },
    },
  } as LanguageSnapshot;
  const top = rankedLanguages(snapshot, "KU091", "2025");
  assert.equal(top[0].code, "fi");
  assert.equal(top[0].value, 50);
  assert.ok(
    !top.slice(0, 15).some((l) => ["ur", "hi", "02", "SSS"].includes(l.code)),
  );
  assert.ok(top.some((l) => l.code === "ur"));
  assert.deepEqual(rankedLanguages(snapshot, "KU091", "2024"), []);
  for (let i = 1; i < top.length; i++)
    assert.ok(top[i - 1].value >= top[i].value);
});

void test("streamed language decoding preserves every row and the original semantic hash input", async () => {
  const normal = await prepareLanguages(languageFixture);
  const rows: typeof normal.rows = [];
  let pages = 0;
  const streamed = await prepareLanguages(
    languageFixture,
    false,
    async (page) => {
      pages++;
      rows.push(...page);
    },
  );
  assert.equal(pages, 6);
  assert.equal(streamed.rows.length, 0);
  assert.deepEqual(rows, normal.rows);
  assert.deepEqual(streamed.semantic, normal.semantic);
});
