import test from "node:test";
import assert from "node:assert/strict";
import { planCriteriaTurn } from "../../src/lib/brain/criteria-planner";
import { constraintFields } from "../../src/lib/brain/criteria-agreement";
import { criteriaAgreementDiagnostic, rememberCriteriaAgreementDiagnostic } from "../../src/lib/brain/criteria-agreement-diagnostics";
import { criteriaPlanDiagnostic, rememberCriteriaPlanDiagnostic } from "../../src/lib/brain/criteria-plan-diagnostics";
import { safeSearchErrorEvent, logSafeSearchError } from "../../src/lib/brain/safe-search-error";
import { requestErrorFrame } from "../../src/lib/brain/search-failure";
import { semanticCatalogueVersion } from "../../src/lib/brain/semantic-catalogue";
import type { CriteriaPlan, Criterion } from "../../src/lib/brain/criteria-plan";

const PRIVATE = "PRIVATE_DIAGNOSTIC_SENTINEL@example.fi";
const CAPTION = "A public caption that must not enter diagnostic logs";
const ID = "6f81edb3-4608-4ea6-aea2-d0e9324f5b99";
const guidance: Criterion = { needIndex: 1, need: CAPTION, concept: "guidance.saved", operation: "explain", direction: "none", areas: [], year: "latest", detail: "", limit: 5, timeComparison: "same-period", rankBy: "value", query: "Public application instructions", finnishQuery: "Julkiset hakemusohjeet" };
const plan: CriteriaPlan = { version: semanticCatalogueVersion, goal: PRIVATE, criteria: [guidance] };
const audit = (criteria: Criterion[]) => ({ criteria: criteria.map(c => Object.fromEntries(constraintFields.map(key => [key, c[key]]))) });
type Generate = NonNullable<Parameters<typeof planCriteriaTurn>[5]>;
function fixture(draft: (attempt: number) => unknown = () => plan, expected: (attempt: number) => unknown = () => audit([{ ...guidance, need: PRIVATE, concept: "unmapped" }])) {
  let drafts = 0, audits = 0; const order: string[] = [];
  const generate: Generate = async system => {
    if (system.startsWith("Identify Finnish")) { order.push("places"); return { matches: [] }; }
    if (system.startsWith("Audit")) { order.push("audit"); return expected(++audits); }
    assert.ok(system.startsWith("Identify every distinct need")); order.push("draft"); return draft(++drafts);
  };
  return { generate, order };
}
async function rejected(generate: Generate, language: "en" | "fi" | "sv" | "ru" = "en") {
  let error: unknown;
  try { await planCriteriaTurn([{ role: "user", content: "Explain my application steps and my employer's responsibilities." }], language, new AbortController().signal, true, undefined, generate); }
  catch (caught) { error = caught; }
  assert.ok(error instanceof Error); assert.equal(error.message, "CRITERIA_PLAN"); return error;
}
const single = { version: 1, kind: "single-atom", proposedAtoms: 1, expectedAtoms: 1, sharedAtoms: 0, fieldMask: 1 } as const;

for (const language of ["en", "fi", "sv", "ru"] as const) void test(`final semantic rejection adds closed server metadata without changing the five-call path: ${language}`, async () => {
  const f = fixture(), error = await rejected(f.generate, language);
  assert.deepEqual(f.order, ["places", "draft", "audit", "draft", "audit"]);
  assert.deepEqual(criteriaPlanDiagnostic(error), { phase: "semantic-agreement", attempt: 2, reason: "SEMANTIC_CONSTRAINT_MISMATCH" });
  assert.deepEqual(criteriaAgreementDiagnostic(error), single);
  const event = safeSearchErrorEvent(error, ID);
  assert.deepEqual(event.agreementDiagnostic, single); assert.equal(event.requestId, ID);
  assert.equal(JSON.stringify(event).includes(PRIVATE), false);
  assert.equal(JSON.stringify(event).includes(CAPTION), false);
  assert.equal(Object.isFrozen(event.agreementDiagnostic), true);
  assert.ok(Buffer.byteLength(JSON.stringify(event)) < 512);
  for (const admin of [false, true]) assert.deepEqual(requestErrorFrame(admin, false, undefined), { type: "error", code: "request" });
});

void test("the final mismatch replaces a previous mismatch instead of retaining stale dimensions", async () => {
  const two = { ...plan, criteria: [guidance, { ...guidance, needIndex: 2, need: "Employer responsibilities" }] };
  const f = fixture(attempt => attempt === 1 ? plan : two, attempt => attempt === 1 ? audit([{ ...guidance, concept: "unmapped" }]) : audit([guidance]));
  const error = await rejected(f.generate);
  assert.deepEqual(criteriaAgreementDiagnostic(error), { version: 1, kind: "cardinality", proposedAtoms: 2, expectedAtoms: 1, sharedAtoms: 1, fieldMask: 0 });
  assert.deepEqual(f.order, ["places", "draft", "audit", "draft", "audit"]);
});

void test("later query or structural rejection clears the earlier agreement observation", async () => {
  for (const final of [() => ({ ...plan, criteria: [{ ...guidance, query: "token secret" }] }), () => ({ ...plan, criteria: [] })]) {
    const f = fixture(attempt => attempt === 1 ? plan : final()), error = await rejected(f.generate);
    assert.equal(criteriaAgreementDiagnostic(error), undefined);
    assert.equal(safeSearchErrorEvent(error, ID).agreementDiagnostic, undefined);
    assert.notEqual(criteriaPlanDiagnostic(error)?.phase, "semantic-agreement");
    assert.deepEqual(f.order, ["places", "draft", "audit", "draft"]);
  }
});

void test("later malformed audit clears the earlier agreement observation", async () => {
  const f = fixture(undefined, attempt => attempt === 1 ? audit([{ ...guidance, concept: "unmapped" }]) : ({ criteria: [], arbitrary: PRIVATE }));
  const error = await rejected(f.generate);
  assert.equal(criteriaAgreementDiagnostic(error), undefined);
  assert.equal(safeSearchErrorEvent(error, ID).agreementDiagnostic, undefined);
  assert.equal(criteriaPlanDiagnostic(error)?.phase, "constraint-validation");
});

void test("a successful repair still returns the checked plan and creates no reusable error diagnostic", async () => {
  const f = fixture(undefined, attempt => audit([attempt === 1 ? { ...guidance, concept: "unmapped" } : guidance]));
  const actual = await planCriteriaTurn([{ role: "user", content: "Where are public application instructions?" }], "en", new AbortController().signal, true, undefined, f.generate);
  assert.deepEqual(actual.plan, plan);
  assert.deepEqual(f.order, ["places", "draft", "audit", "draft", "audit"]);
  assert.equal(criteriaAgreementDiagnostic(Error("CRITERIA_PLAN")), undefined);
});

void test("server projection requires the same final semantic-error identity and fixed phase/reason", () => {
  for (const code of ["PROVIDER", "REQUEST_FAILED", "CRITERIA_PLAN"]) {
    const error = Error(code); rememberCriteriaAgreementDiagnostic(error, single);
    assert.equal(safeSearchErrorEvent(error, ID).agreementDiagnostic, undefined);
    rememberCriteriaPlanDiagnostic(error, { phase: "guidance-query", attempt: 2, reason: "WEB_QUERY" });
    assert.equal(safeSearchErrorEvent(error, ID).agreementDiagnostic, undefined);
  }
  const spoof = Object.assign(Error("CRITERIA_PLAN"), { agreementDiagnostic: single, plannerDiagnostic: { phase: "semantic-agreement", attempt: 2, reason: "SEMANTIC_CONSTRAINT_MISMATCH" } });
  assert.equal(safeSearchErrorEvent(spoof, ID).agreementDiagnostic, undefined);
});

void test("throwing output and arbitrary exception fields cannot leak or alter client frames", async () => {
  const f = fixture(), error = await rejected(f.generate);
  Object.assign(error, { raw: PRIVATE, cause: { prompt: PRIVATE }, agreementDiagnostic: PRIVATE });
  let calls = 0;
  assert.equal(logSafeSearchError(error, ID, undefined, event => { calls++; assert.equal(JSON.stringify(event).includes(PRIVATE), false); throw Error(PRIVATE); }), false);
  assert.equal(calls, 1); assert.equal(error.message, "CRITERIA_PLAN");
  for (const admin of [false, true]) assert.deepEqual(requestErrorFrame(admin, false, undefined), { type: "error", code: "request" });
  assert.deepEqual(criteriaAgreementDiagnostic(error), single);
});

void test("provider and cancellation errors preserve their original identity without agreement metadata", async () => {
  for (const original of [Error("PROVIDER"), new DOMException("Cancelled", "AbortError")]) {
    const f = fixture(() => { throw original; });
    await assert.rejects(planCriteriaTurn([{ role: "user", content: "Public application instructions" }], "en", new AbortController().signal, true, undefined, f.generate), error => error === original);
    assert.equal(criteriaAgreementDiagnostic(original), undefined);
    assert.deepEqual(f.order, ["places", "draft"]);
  }
});
