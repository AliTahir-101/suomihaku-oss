import { test } from "node:test";
import assert from "node:assert/strict";
import { economyPlan, economyMetadata } from "../../src/lib/statistics/economy";

type Variable = {
  code: string;
  text: string;
  values: string[];
  valueTexts: string[];
  time?: boolean;
};
const base = () =>
  JSON.parse(JSON.stringify(economyMetadata["rent-distribution"])) as {
    variables: Variable[];
  };
const content = (m: { variables: Variable[] }) =>
  m.variables.find((v) => v.code === "contentscode")!;

void test("economyPlan accepts StatFin reordering variables and members", () => {
  const meta = base();
  // StatFin swapped Area and Number of rooms and moved the count member last.
  meta.variables.reverse();
  const c = content(meta);
  const pairs = c.values.map((v, i) => [v, c.valueTexts[i]] as const).reverse();
  c.values = pairs.map((p) => p[0]);
  c.valueTexts = pairs.map((p) => p[1]);
  const plan = economyPlan(meta, "rent-distribution");
  assert.deepEqual([...plan.expected.contentscode].sort(), [
    "asvu_jakauma_lkm",
    "asvu_mediaani",
    "asvu_q1",
    "asvu_q3",
  ]);
});

void test("economyPlan rejects an added member code", () => {
  const meta = base();
  const c = content(meta);
  c.values.push("asvu_extra");
  c.valueTexts.push("Extra");
  assert.throws(() => economyPlan(meta, "rent-distribution"), /SCHEMA_CHANGED/);
});

void test("economyPlan rejects a removed member code", () => {
  const meta = base();
  const c = content(meta);
  c.values.pop();
  c.valueTexts.pop();
  assert.throws(() => economyPlan(meta, "rent-distribution"), /SCHEMA_CHANGED/);
});

void test("economyPlan rejects a renamed or mis-paired label", () => {
  const meta = base();
  const c = content(meta);
  // Codes are unchanged but two labels are swapped, so each code now carries
  // the wrong label: a silent classification rename must still be rejected.
  [c.valueTexts[0], c.valueTexts[1]] = [c.valueTexts[1], c.valueTexts[0]];
  assert.throws(() => economyPlan(meta, "rent-distribution"), /SCHEMA_CHANGED/);
});

void test("economyPlan rejects a duplicated member code", () => {
  const meta = base();
  const c = content(meta);
  c.values[1] = c.values[0];
  assert.throws(() => economyPlan(meta, "rent-distribution"), /SCHEMA_CHANGED/);
});

void test("economyPlan rejects an added dimension", () => {
  const meta = base();
  meta.variables.push({
    code: "extra_dim",
    text: "Extra",
    values: ["1"],
    valueTexts: ["One"],
  });
  assert.throws(() => economyPlan(meta, "rent-distribution"), /SCHEMA_CHANGED/);
});

void test("economyPlan rejects a removed dimension", () => {
  const meta = base();
  meta.variables.pop();
  assert.throws(() => economyPlan(meta, "rent-distribution"), /SCHEMA_CHANGED/);
});
