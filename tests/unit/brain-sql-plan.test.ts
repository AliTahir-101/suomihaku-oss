import test from "node:test";
import assert from "node:assert/strict";
import {
  compilePopulationPlan,
  populationFields,
} from "../../src/lib/brain/sql-plan";
const plan = {
  view: "population",
  areas: ["KU179"],
  years: ["2025", "2024"],
  fields: populationFields,
};
void test("SQL plan generates a bounded parameterized read", () => {
  const query = compilePopulationPlan(plan);
  assert.ok(query.text.includes("LIMIT 9"));
  assert.ok(!query.text.includes("KU179"));
  assert.deepEqual(query.values, [["KU179"], ["2025", "2024"]]);
});
void test("reject SQL injection, private fields, unsupported relations and unbounded plans", () => {
  for (const invalid of [
    { ...plan, fields: ["value; DROP TABLE x"] },
    { ...plan, areas: ["KU179' OR 1=1"] },
    { ...plan, view: "User" },
    { ...plan, fields: ["email"] },
    { ...plan, sql: "SELECT 1" },
    { ...plan, years: ["2025", "2024", "2023"] },
    { ...plan, areas: [] },
    { ...plan, years: ["latest"] },
  ])
    assert.throws(() => compilePopulationPlan(invalid), /INVALID_SQL_PLAN/);
});
