import test from "node:test";
import assert from "node:assert/strict";
import captured from "../fixtures/brain-guidance-query-boundary.json";
import { planCriteriaTurn } from "../../src/lib/brain/criteria-planner";
import { canonicalCriteriaPlan, type CriteriaPlan, type Criterion } from "../../src/lib/brain/criteria-plan";
import { constraintFields } from "../../src/lib/brain/criteria-agreement";
import { criteriaPlanDiagnostic } from "../../src/lib/brain/criteria-plan-diagnostics";
import { semanticCatalogueVersion } from "../../src/lib/brain/semantic-catalogue";
import { publicQuery } from "../../src/lib/brain/web-policy";

type Generate = NonNullable<Parameters<typeof planCriteriaTurn>[5]>;
const audit = (criteria: Record<string, unknown>[]) => ({ criteria: criteria.map(c => Object.fromEntries(constraintFields.map(key => [key, c[key]]))) });
const indexed = (value: { criteria: object[] }) => canonicalCriteriaPlan({ ...value, criteria: value.criteria.map((criterion, index) => ({ ...criterion, needIndex: index + 1 })) });

void test("captured Finnish EU:n search phrase receives field-specific repair within the same two-attempt bound", async () => {
  const fixture = captured.cases["diag-fi-two-procedures"];
  const first = structuredClone(fixture.plans[1]), repaired = structuredClone(first);
  assert.throws(() => publicQuery(first.criteria[0].finnishQuery), /WEB_QUERY/);
  assert.doesNotThrow(() => publicQuery(first.criteria[0].query));
  repaired.criteria[0].finnishQuery = fixture.fixtureOnlyRepairedFinnishQuery;
  const order: string[] = []; let drafts = 0; let repairFeedback: Record<string, unknown> | undefined;
  const generate: Generate = async (system, messages) => {
    if (system.startsWith("Identify Finnish")) { order.push("place"); return { matches: [] }; }
    if (system.startsWith("Audit")) { order.push("audit"); return audit(repaired.criteria); }
    order.push("draft");
    if (++drafts === 2) repairFeedback = JSON.parse(messages[1].content).feedback;
    return drafts === 1 ? first : repaired;
  };
  const actual = await planCriteriaTurn(fixture.input.messages as { role: "user"; content: string }[], "fi", new AbortController().signal, true, undefined, generate);
  assert.deepEqual(actual.plan, indexed(repaired));
  assert.deepEqual(order, ["place", "draft", "draft", "audit"]);
  assert.equal(repairFeedback?.queryField, "finnishQuery"); assert.equal(repairFeedback?.criterionIndex, 1);
  assert.deepEqual(Object.keys(repairFeedback!).sort(), ["correction", "criterionIndex", "queryField", "reason"]);
  assert.equal(JSON.stringify(repairFeedback).includes(first.criteria[0].finnishQuery), false);
  assert.ok(actual.plan.criteria[0].need.includes("EU:n"), "display caption is retained, not sanitized into query text");
  assert.equal(first.criteria[0].finnishQuery, fixture.plans[1].criteria[0].finnishQuery, "rejected phrase is never mutated");
});

void test("captured Russian colon/slash caption is allowed while each actual query remains validated", async () => {
  const fixture = captured.cases["diag-ru-actors"], plan = structuredClone(fixture.plans[1]);
  assert.throws(() => publicQuery(plan.criteria[0].need), /WEB_QUERY/);
  for (const criterion of plan.criteria) { publicQuery(criterion.query); publicQuery(criterion.finnishQuery); }
  let drafts = 0, audits = 0;
  const generate: Generate = async system => {
    if (system.startsWith("Identify Finnish")) return { matches: [] };
    if (system.startsWith("Audit")) { audits++; return audit(plan.criteria); }
    drafts++; return plan;
  };
  const actual = await planCriteriaTurn(fixture.input.messages as { role: "user"; content: string }[], "ru", new AbortController().signal, true, undefined, generate);
  assert.deepEqual(actual.plan, indexed(plan)); assert.equal(drafts, 1); assert.equal(audits, 1);
  assert.equal(actual.plan.criteria[0].need, fixture.plans[1].criteria[0].need);
  assert.deepEqual(actual.messages, fixture.input.messages);
});

const safe: Criterion = { needIndex: 1, need: "Public task caption: applicant/employer", concept: "guidance.saved", operation: "explain", direction: "none", areas: [], year: "latest", detail: "", limit: 5, timeComparison: "same-period", rankBy: "value", query: "Public application instructions", finnishQuery: "Julkiset hakemusohjeet" };
const plan = (criteria: Criterion[]): CriteriaPlan => ({ version: semanticCatalogueVersion, goal: "Public instructions", criteria: criteria.map((c, i) => ({ ...c, needIndex: i + 1 })) });
for (const field of ["query", "finnishQuery"] as const) void test(`unsafe actual ${field} still fails closed without reflecting rejected text`, async () => {
  const rejected = "synthetic-person@example.fi";
  const value = plan([safe, { ...safe, need: "Another public task: human caption", [field]: rejected }]);
  const feedback: Record<string, unknown>[] = []; let drafts = 0, audits = 0;
  const generate: Generate = async (system, messages) => {
    if (system.startsWith("Identify Finnish")) return { matches: [] };
    if (system.startsWith("Audit")) { audits++; return audit(value.criteria); }
    if (++drafts === 2) feedback.push(JSON.parse(messages[1].content).feedback);
    return structuredClone(value);
  };
  let caught: unknown;
  try { await planCriteriaTurn([{ role: "user", content: "Explain these public procedures." }], "en", new AbortController().signal, true, undefined, generate); }
  catch (error) { caught = error; }
  assert.deepEqual(criteriaPlanDiagnostic(caught), { phase: "guidance-query", attempt: 2, reason: "WEB_QUERY" });
  assert.equal(drafts, 2); assert.equal(audits, 0);
  assert.equal(feedback[0].queryField, field); assert.equal(feedback[0].criterionIndex, 2);
  assert.equal(JSON.stringify(feedback).includes(rejected), false); assert.equal("draft" in feedback[0], false);
});

void test("actual-query privacy/operator/digit bounds are unchanged; captions are never used to sanitize them", async () => {
  for (const value of ["EU:n hakemus", "https://example.fi/procedure", "private id123", "public token", "scope/path", "query=value", "[operator]", "x".repeat(161)]) {
    assert.throws(() => publicQuery(value), /WEB_QUERY/);
    const draft = plan([{ ...safe, query: value }]); let calls = 0;
    const generate: Generate = async system => {
      if (system.startsWith("Identify Finnish")) return { matches: [] };
      calls++; assert.ok(!system.startsWith("Audit")); return draft;
    };
    await assert.rejects(() => planCriteriaTurn([{ role: "user", content: "Public application instructions" }], "en", new AbortController().signal, true, undefined, generate), /CRITERIA_PLAN/);
    assert.equal(calls, 2);
  }
});
