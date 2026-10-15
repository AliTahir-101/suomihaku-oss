import test from "node:test";
import assert from "node:assert/strict";
import {
  economyScopes,
  economyPlan,
  economyMetadata,
  economyFixture,
  prepareEconomy,
  decodeEconomy,
} from "../../src/lib/statistics/economy";
void test("economy captures preserve coverage, missing values, units and source geography", async () => {
  const counts = [3080, 1872, 1008];
  for (const [i, scope] of economyScopes.entries()) {
    const result = await prepareEconomy(economyFixture(scope), scope);
    assert.equal(result.rows.length, counts[i]);
    assert.equal(new Set(result.rows.map((r) => r.coordinate)).size, counts[i]);
    if (scope === "employment") {
      assert.equal(result.rows.filter((r) => r.value === null).length, 2);
      assert.equal(result.semantic.classification, "alue_23_20250101");
    } else
      assert.ok(
        result.rows.every(
          (r) =>
            Object.fromEntries(JSON.parse(r.coordinate)).alue_23_20260101 !==
            "KU049",
        ),
      );
  }
});
void test("reject changed area identities and units; do not publish incompatible revisions", async () => {
  const m = structuredClone(economyMetadata.rents);
  m.variables.find((v) => v.text === "Area")!.valueTexts[0] = "changed";
  assert.throws(() => economyPlan(m, "rents"), /SCHEMA_CHANGED/);
  const p = economyPlan(economyMetadata.employment, "employment");
  const source = (await economyFixture("employment")(p.query)) as {
    dimension: Record<
      string,
      { category: { unit: Record<string, { base: string }> } }
    >;
  };
  const bad = structuredClone(source);
  bad.dimension.contentscode.category.unit["tyokay-tyollisyysaste"].base =
    "number";
  assert.throws(
    () => decodeEconomy(bad, "employment", p.expected),
    /UNIT_CHANGED/,
  );
});

void test("reject removed intermediate periods instead of silently joining broken trends", () => {
  const metadata = structuredClone(economyMetadata.rents);
  const time = metadata.variables.find((v) => v.text === "Quarter")!;
  time.values = time.values.filter((v) => v !== "2025Q2");
  assert.throws(() => economyPlan(metadata, "rents"), /PERIOD_POLICY/);
});
