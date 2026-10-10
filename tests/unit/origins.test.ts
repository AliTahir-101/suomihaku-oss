import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import manifest from "../fixtures/statfin/origins/manifest.json";
import { test } from "node:test";
import assert from "node:assert/strict";
import { originFixture } from "../../src/lib/statistics/origin-fixtures";
import {
  originScopes,
  prepareOrigins,
  originPlan,
  originMetadata,
  decodeOrigins,
  rankedCountries,
} from "../../src/lib/statistics/origins";
void test("origin annual cubes reconcile totals and enforce source dimensions", async () => {
  for (const scope of originScopes) {
    const result = await prepareOrigins(
      originFixture(scope, "2025"),
      scope,
      "2025",
    );
    assert.ok(result.rows.length > 30000);
    assert.ok(
      result.rows
        .filter((r) => r.value === null)
        .every((r) => r.status !== "observed"),
    );
    assert.ok(
      result.rows.every(
        (r) => scope !== "birth-municipalities" || r.ageCode === "SSS",
      ),
    );
    assert.ok(
      rankedCountries(scope).every(
        (c) => !["SSS", "ULK", "EUR", "X"].includes(c.code),
      ),
    );
  }
  assert.throws(
    () => originPlan(originMetadata.arrivals, "arrivals", "2019"),
    /PERIOD_POLICY/,
  );
  const changed = structuredClone(originMetadata.arrivals);
  changed.variables[1].values.push("NEW");
  assert.throws(
    () => originPlan(changed, "arrivals", "2025"),
    /SCHEMA_CHANGED/,
  );
});
void test("origin missing and suppressed cells remain absent; malformed values and coordinates fail", async () => {
  const input = (await originFixture("arrivals", "2025")({})) as {
    value: unknown[];
    status?: Record<string, string>;
    size: number[];
  };
  const missing = structuredClone(input);
  missing.value[0] = null;
  missing.status = { "0": "..." };
  assert.equal(
    decodeOrigins(missing, "arrivals", "2025").rows[0].status,
    "suppressed",
  );
  const invalid = structuredClone(input);
  invalid.value[0] = -1;
  assert.throws(
    () => decodeOrigins(invalid, "arrivals", "2025"),
    /VALUE_INVALID/,
  );
  const wrong = structuredClone(input);
  wrong.size[0]++;
  assert.throws(
    () => decodeOrigins(wrong, "arrivals", "2025"),
    /COORDINATE_MISMATCH/,
  );
  const incorrect = structuredClone(input);
  incorrect.value[0] = Number(incorrect.value[0]) + 1;
  assert.throws(
    () => decodeOrigins(incorrect, "arrivals", "2025"),
    /GROUP_TOTAL_INVALID/,
  );
});

void test("published 2025 national source cells match the reviewed official totals", async () => {
  const arrivals = await prepareOrigins(
    originFixture("arrivals", "2025"),
    "arrivals",
    "2025",
  );
  const get = (rows: typeof arrivals.rows, code: string) =>
    rows.find(
      (r) =>
        r.countryCode === code &&
        r.ageCode === "SSS" &&
        r.coordinate.includes('["alue_23_20260101","SSS"]'),
    )?.value;
  assert.equal(get(arrivals.rows, "SSS"), "51121");
  assert.equal(get(arrivals.rows, "804"), "8120");
  assert.equal(get(arrivals.rows, "356"), "2191");
  const residents = await prepareOrigins(
    originFixture("birth-regions", "2025"),
    "birth-regions",
    "2025",
  );
  assert.equal(get(residents.rows, "SSS"), "5652881");
  assert.equal(get(residents.rows, "586"), "9229");
  const municipal = await prepareOrigins(
    originFixture("birth-municipalities", "2025"),
    "birth-municipalities",
    "2025",
  );
  assert.equal(get(municipal.rows, "586"), get(residents.rows, "586"));
});

void test("origin capture hashes remain reproducible across Windows and Linux", async () => {
  for (const [name, expected] of Object.entries(manifest.files)) {
    const text = await readFile(
      new URL(`../fixtures/statfin/origins/${name}`, import.meta.url),
      "utf8",
    );
    assert.equal(
      createHash("sha256").update(text.replace(/\r\n/g, "\n")).digest("hex"),
      expected,
      name,
    );
  }
});
