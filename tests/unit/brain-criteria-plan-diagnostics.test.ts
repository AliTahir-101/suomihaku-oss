import assert from "node:assert/strict";
import test from "node:test";
import {
  checkedCriteriaPlanDiagnostic, criteriaPlanDiagnostic, criteriaPlanRejectionReason,
  rememberCriteriaPlanDiagnostic, type CriteriaPlanDiagnostic,
} from "../../src/lib/brain/criteria-plan-diagnostics";
import { planCriteriaTurn } from "../../src/lib/brain/criteria-planner";
import { constraintFields } from "../../src/lib/brain/criteria-agreement";
import { semanticCatalogueVersion } from "../../src/lib/brain/semantic-catalogue";
import type { CriteriaPlan, Criterion } from "../../src/lib/brain/criteria-plan";
import { MeasureClarification } from "../../src/lib/brain/measure-selection";
import { logSafeSearchError, safeSearchErrorEvent } from "../../src/lib/brain/safe-search-error";
import { requestErrorFrame } from "../../src/lib/brain/search-failure";

const ID = "6f81edb3-4608-4ea6-aea2-d0e9324f5b99";
const PRIVATE = "PRIVATE_ARBITRARY_REJECTION_TEXT";
const valid: CriteriaPlanDiagnostic = { phase: "guidance-query", attempt: 2, reason: "WEB_QUERY" };
const guidance: Criterion = {
  needIndex: 1, need: "Public application instructions", concept: "guidance.saved",
  operation: "explain", direction: "none", areas: [], year: "latest", detail: "",
  limit: 5, timeComparison: "same-period", rankBy: "value",
  query: "Public application instructions", finnishQuery: "Julkiset hakemusohjeet",
};
const plan: CriteriaPlan = { version: semanticCatalogueVersion, goal: "Public instructions", criteria: [guidance] };
const constraints = (criterion: Criterion) => ({ criteria: [Object.fromEntries(constraintFields.map(key => [key, criterion[key]]))] });
type Generate = NonNullable<Parameters<typeof planCriteriaTurn>[5]>;
function fixture(draft: (attempt: number) => unknown = () => plan, audit: (attempt: number) => unknown = () => constraints(guidance)) {
  const order: string[] = []; let drafts = 0, audits = 0;
  const generate: Generate = async system => {
    if (system.startsWith("Identify Finnish")) { order.push("places"); return { matches: [] }; }
    if (system.startsWith("Audit")) { order.push("audit"); return audit(++audits); }
    assert.ok(system.startsWith("Identify every distinct need"));
    order.push("draft"); return draft(++drafts);
  };
  return { generate, order, counts: () => ({ drafts, audits }) };
}
function run(generate: Generate, trace?: Parameters<typeof planCriteriaTurn>[6]) {
  return planCriteriaTurn([{ role: "user", content: "Where are public application instructions?" }], "en",
    new AbortController().signal, true, undefined, generate, trace);
}
async function rejected(generate: Generate, trace?: Parameters<typeof planCriteriaTurn>[6]) {
  let caught: unknown;
  try { await run(generate, trace); } catch (error) { caught = error; }
  assert.ok(caught instanceof Error); assert.equal(caught.message, "CRITERIA_PLAN");
  return caught;
}

void test("closed planner projection rejects accessor, coercible, extra and hostile values without reading them", () => {
  assert.deepEqual(checkedCriteriaPlanDiagnostic(valid), valid);
  assert.equal(Object.isFrozen(checkedCriteriaPlanDiagnostic(valid)), true);
  let reads = 0;
  const accessor = { ...valid };
  Object.defineProperty(accessor, "reason", { get() { reads++; throw Error(PRIVATE); } });
  for (const value of [null, [valid], { ...valid, attempt: "2" }, { ...valid, phase: [valid.phase] },
    { ...valid, reason: PRIVATE }, { ...valid, draft: PRIVATE }, { ...valid, [Symbol("extra")]: PRIVATE }, accessor,
    new Proxy({}, { getPrototypeOf() { throw Error(PRIVATE); } }),
    new Proxy({ ...valid }, { ownKeys() { throw Error(PRIVATE); } })]) {
    assert.equal(checkedCriteriaPlanDiagnostic(value), undefined);
  }
  assert.equal(reads, 0);
  assert.equal(criteriaPlanRejectionReason(PRIVATE), "OTHER");
  assert.equal(criteriaPlanRejectionReason({ toString() { reads++; throw Error(PRIVATE); } }), "OTHER");
  assert.equal(reads, 0);
});

void test("diagnostic belongs only to the exact Error, is frozen and cannot inherit from properties or another error", () => {
  const error = Error("CRITERIA_PLAN");
  rememberCriteriaPlanDiagnostic(error, valid);
  assert.deepEqual(criteriaPlanDiagnostic(error), valid);
  assert.equal(Object.isFrozen(criteriaPlanDiagnostic(error)), true);
  rememberCriteriaPlanDiagnostic(error, { ...valid, reason: "OTHER" });
  assert.deepEqual(criteriaPlanDiagnostic(error), valid);
  assert.equal(criteriaPlanDiagnostic(Object.assign(Error("CRITERIA_PLAN"), { plannerDiagnostic: valid })), undefined);
  assert.equal(criteriaPlanDiagnostic({ message: "CRITERIA_PLAN", plannerDiagnostic: valid }), undefined);
  assert.equal(criteriaPlanDiagnostic(Error("CRITERIA_PLAN")), undefined);
  let reads = 0;
  const hostile = Error(); Object.defineProperty(hostile, "message", { get() { reads++; throw Error(PRIVATE); } });
  rememberCriteriaPlanDiagnostic(hostile, valid);
  assert.deepEqual(criteriaPlanDiagnostic(hostile), valid);
  assert.equal(safeSearchErrorEvent(hostile, ID).plannerDiagnostic, undefined);
  assert.equal(reads, 0);
});

void test("both public-query rejections retain attempt2 without auditing or widening the two-attempt cap", async () => {
  const f = fixture(() => ({ ...plan, criteria: [{ ...guidance, query: "token secret" }] }));
  const error = await rejected(f.generate);
  assert.deepEqual(criteriaPlanDiagnostic(error), valid);
  assert.deepEqual(f.order, ["places", "draft", "draft"]);
  assert.deepEqual(f.counts(), { drafts: 2, audits: 0 });
  assert.deepEqual(safeSearchErrorEvent(error, ID), { event: "brain-search-failure", schema: 1,
    requestId: ID, code: "CRITERIA_PLAN", plannerDiagnostic: valid });
});

void test("semantic mismatch continue is diagnosed and still blocks both otherwise valid drafts", async () => {
  const f = fixture(undefined, () => constraints({ ...guidance, concept: "unmapped" }));
  const error = await rejected(f.generate);
  assert.deepEqual(criteriaPlanDiagnostic(error), { phase: "semantic-agreement", attempt: 2, reason: "SEMANTIC_CONSTRAINT_MISMATCH" });
  assert.deepEqual(f.order, ["places", "draft", "audit", "draft", "audit"]);
});

void test("second public-query rejection replaces an earlier semantic mismatch without changing call order", async () => {
  const f = fixture(attempt => attempt === 1 ? plan : ({ ...plan, criteria: [{ ...guidance, query: "token secret" }] }),
    () => constraints({ ...guidance, concept: "unmapped" }));
  const error = await rejected(f.generate);
  assert.deepEqual(criteriaPlanDiagnostic(error), valid);
  assert.deepEqual(f.order, ["places", "draft", "audit", "draft"]);
});

void test("second semantic mismatch replaces an earlier public-query rejection", async () => {
  const f = fixture(attempt => attempt === 1 ? ({ ...plan, criteria: [{ ...guidance, query: "token secret" }] }) : plan,
    () => constraints({ ...guidance, concept: "unmapped" }));
  const error = await rejected(f.generate);
  assert.deepEqual(criteriaPlanDiagnostic(error), { phase: "semantic-agreement", attempt: 2, reason: "SEMANTIC_CONSTRAINT_MISMATCH" });
  assert.deepEqual(f.order, ["places", "draft", "draft", "audit"]);
});

void test("structural and audit-contract failures have distinct fixed phases and bounded call counts", async () => {
  const structural = fixture(() => ({ ...plan, criteria: [] }));
  assert.deepEqual(criteriaPlanDiagnostic(await rejected(structural.generate)), { phase: "canonical-plan", attempt: 2, reason: "CRITERIA_PLAN" });
  assert.deepEqual(structural.order, ["places", "draft", "draft"]);
  const audit = fixture(undefined, () => ({ criteria: [], extra: PRIVATE }));
  assert.deepEqual(criteriaPlanDiagnostic(await rejected(audit.generate)), { phase: "constraint-validation", attempt: 2, reason: "SEMANTIC_CONSTRAINTS" });
  assert.deepEqual(audit.order, ["places", "draft", "audit", "draft", "audit"]);
});

void test("arbitrary caught audit reason maps to OTHER without entering logs or changing existing repair", async () => {
  const original = Error(PRIVATE), f = fixture(undefined, () => { throw original; });
  const error = await rejected(f.generate);
  assert.deepEqual(criteriaPlanDiagnostic(error), { phase: "constraint-generation", attempt: 2, reason: "OTHER" });
  const event = safeSearchErrorEvent(error, ID);
  assert.equal(JSON.stringify(event).includes(PRIVATE), false);
  assert.deepEqual(f.order, ["places", "draft", "audit", "draft", "audit"]);
  assert.equal(original.message, PRIVATE);
});

void test("a successful bounded repair preserves the checked plan and creates no unrelated error metadata", async () => {
  const f = fixture(attempt => attempt === 1 ? ({ ...plan, criteria: [{ ...guidance, query: "token secret" }] }) : plan);
  const result = await run(f.generate);
  assert.deepEqual(result.plan, plan);
  assert.deepEqual(f.order, ["places", "draft", "draft", "audit"]);
  assert.equal(criteriaPlanDiagnostic(Error("CRITERIA_PLAN")), undefined);
});

void test("outside-guard provider, abort and trace exceptions retain their exact original identity", async () => {
  for (const original of [Error("PROVIDER"), new DOMException("Aborted fixture", "AbortError"), new MeasureClarification(["synthetic"])]) {
    const f = fixture(() => { throw original; });
    await assert.rejects(run(f.generate), error => error === original);
    assert.deepEqual(f.order, ["places", "draft"]);
    assert.equal(criteriaPlanDiagnostic(original), undefined);
  }
  const original = Error(PRIVATE), f = fixture();
  await assert.rejects(run(f.generate, event => { if (event.stage === "plan") throw original; }), error => error === original);
  assert.equal(criteriaPlanDiagnostic(original), undefined);
});

void test("real measure clarification still escapes immediately without another draft or planner diagnostic", async () => {
  const f = fixture(() => ({ ...plan, criteria: [{ ...guidance, concept: "housing.rent", operation: "compare", areas: ["KU091"], detail: "2" }] }));
  let error: unknown;
  try { await planCriteriaTurn([{ role: "user", content: "Compare rent in Helsinki" }], "en", new AbortController().signal, true, undefined, f.generate); }
  catch (value) { error = value; }
  assert.ok(error instanceof MeasureClarification);
  assert.equal(error.message, "MEASURE_CLARIFICATION");
  assert.deepEqual(f.order, ["places", "draft"]);
  assert.equal(criteriaPlanDiagnostic(error), undefined);
});

void test("WeakMap observation/lookup failures and throwing logging cannot change exceptions or client frames", context => {
  const error = Error("CRITERIA_PLAN");
  const setter = context.mock.method(WeakMap.prototype, "set", () => { throw Error(PRIVATE); });
  rememberCriteriaPlanDiagnostic(error, valid);
  setter.mock.restore();
  assert.equal(criteriaPlanDiagnostic(error), undefined);
  rememberCriteriaPlanDiagnostic(error, valid);
  const getter = context.mock.method(WeakMap.prototype, "get", () => { throw Error(PRIVATE); });
  const event = safeSearchErrorEvent(error, ID);
  getter.mock.restore();
  assert.equal(event.plannerDiagnostic, undefined);
  for (const admin of [false, true]) {
    const before = requestErrorFrame(admin, false, undefined);
    assert.equal(logSafeSearchError(error, ID, undefined, () => { throw Error(PRIVATE); }), false);
    assert.deepEqual(requestErrorFrame(admin, false, undefined), before);
  }
  assert.equal(error.message, "CRITERIA_PLAN");
  assert.deepEqual(criteriaPlanDiagnostic(error), valid);
});
