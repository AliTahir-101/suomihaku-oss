import assert from "node:assert/strict";
import test from "node:test";
import {
  checkedCriteriaAgreementDiagnostic, criteriaAgreementDiagnostic, rememberCriteriaAgreementDiagnostic,
  summarizeCriteriaAgreement, type CriteriaAgreementDiagnostic,
} from "../../src/lib/brain/criteria-agreement-diagnostics";
import { checkedSemanticConstraints, sameSemanticConstraints } from "../../src/lib/brain/criteria-agreement";
import type { CriteriaPlan, Criterion } from "../../src/lib/brain/criteria-plan";

const PRIVATE = "PRIVATE_CANARY_NEVER_RETAIN";
type Constraints = Omit<Criterion, "needIndex" | "query" | "finnishQuery">;
const c = { need: "Published housing comparison", concept: "housing.rent", operation: "compare", direction: "none", areas: ["KU049"], year: "2024", detail: "2", limit: 5, timeComparison: "same-period", rankBy: "value" } satisfies Constraints;
const w = { ...c, concept: "weather.mean", direction: "lowest", areas: [], detail: "" } satisfies Constraints;
const g = { ...c, concept: "guidance.saved", operation: "explain", areas: [] } satisfies Constraints;
const plan = (criteria: object[]) => checkedSemanticConstraints({ criteria });
const base = plan([c]);
const valid: CriteriaAgreementDiagnostic = { version: 1, kind: "single-atom", proposedAtoms: 1, expectedAtoms: 1, sharedAtoms: 0, fieldMask: 4 };

void test("identical, reordered and split/combined equivalent atoms produce no diagnostic", () => {
  assert.equal(summarizeCriteriaAgreement(base, base), undefined);
  const a = plan([c, { ...c, areas: ["KU092"] }]), b = plan([{ ...c, areas: ["KU049", "KU092"] }]);
  assert.equal(sameSemanticConstraints(a, b), true);
  assert.equal(summarizeCriteriaAgreement(a, b), undefined);
  const reordered = structuredClone(a); reordered.criteria.reverse();
  assert.equal(summarizeCriteriaAgreement(a, reordered), undefined);
});

void test("normalization ignores captions/queries and unused text fields without changing the guard", () => {
  const proposed = plan([g]), expected = plan([{ ...g, need: PRIVATE, year: "2025", direction: "highest", detail: "3+", limit: 20, timeComparison: "previous-year", rankBy: "percent-change" }]);
  assert.equal(sameSemanticConstraints(proposed, expected), true);
  assert.equal(summarizeCriteriaAgreement(proposed, expected), undefined);
  const named = plan([{ ...w, areas: ["KU049"], direction: "none", limit: 5 }]);
  const normalized = plan([{ ...w, areas: ["KU049"], direction: "lowest", limit: 20 }]);
  assert.equal(summarizeCriteriaAgreement(named, normalized), undefined);
  const changedQuery = structuredClone(base); changedQuery.goal = PRIVATE; changedQuery.criteria[0].query = PRIVATE; changedQuery.criteria[0].finnishQuery = PRIVATE;
  assert.equal(summarizeCriteriaAgreement(base, changedQuery), undefined);
});

void test("numeric atom deduplication is reused while duplicate text requirements keep multiplicity", () => {
  const duplicateNumeric = structuredClone(base); duplicateNumeric.criteria.push({ ...duplicateNumeric.criteria[0], needIndex: 2 });
  // Diagnostics reuse signature semantics; they do not authorize this draft or
  // replace the existing earlier duplicate-criterion validation.
  assert.equal(summarizeCriteriaAgreement(base, duplicateNumeric), undefined);
  assert.deepEqual(summarizeCriteriaAgreement(plan([g, g]), plan([g])), { version: 1, kind: "cardinality", proposedAtoms: 2, expectedAtoms: 1, sharedAtoms: 1, fieldMask: 0 });
});

void test("each unambiguous numeric field uses exactly its normalized signature-order bit", () => {
  for (const [before, patch, bit] of [
    [w, { concept: "weather.minimum" }, 0], [w, { operation: "rank" }, 1],
    [c, { areas: ["KU092"] }, 2], [c, { year: "2025" }, 3], [c, { detail: "3+" }, 4],
    [w, { direction: "highest" }, 5], [w, { limit: 10 }, 6],
    [w, { timeComparison: "previous-year" }, 7], [w, { rankBy: "change" }, 8],
  ] as const) {
    const a = plan([before]), b = plan([{ ...before, ...patch }]);
    assert.equal(sameSemanticConstraints(a, b), false);
    assert.deepEqual(summarizeCriteriaAgreement(a, b), { version: 1, kind: "single-atom", proposedAtoms: 1, expectedAtoms: 1, sharedAtoms: 0, fieldMask: 1 << bit });
  }
  const text = summarizeCriteriaAgreement(plan([g]), plan([{ ...g, concept: "unmapped", operation: "compare", areas: ["KU049"] }]));
  assert.equal(text?.fieldMask, 7);
});

void test("one residual pair can combine exact mask bits after canceling shared atoms", () => {
  const unchanged = { ...c, areas: ["KU092"] };
  const result = summarizeCriteriaAgreement(plan([c, unchanged]), plan([{ ...c, year: "2025", detail: "3+" }, unchanged]));
  assert.deepEqual(result, { version: 1, kind: "single-atom", proposedAtoms: 2, expectedAtoms: 2, sharedAtoms: 1, fieldMask: 24 });
});

void test("mixed text/numeric residual shapes never guess comparable field bits", () => {
  assert.deepEqual(summarizeCriteriaAgreement(plan([g]), plan([w])), { version: 1, kind: "atom-shape", proposedAtoms: 1, expectedAtoms: 1, sharedAtoms: 0, fieldMask: 0 });
});

void test("all unequal residual cardinalities, including nonempty one-versus-two, use cardinality", () => {
  for (const [a, b, shared] of [[plan([g]), plan([g, g]), 1], [plan([g]), plan([{ ...g, concept: "unmapped" }, { ...g, concept: "unmapped" }]), 0], [plan([g, g, g]), plan([{ ...g, concept: "unmapped" }, { ...g, concept: "unmapped" }]), 0]] as const) {
    const result = summarizeCriteriaAgreement(a, b);
    assert.equal(result?.kind, "cardinality"); assert.equal(result.fieldMask, 0); assert.equal(result.sharedAtoms, shared);
  }
});

void test("multiple residual atoms and swapped associations never guess a pairing or mask", () => {
  const a = plan([c, { ...c, areas: ["KU092"], year: "2025" }]);
  const b = plan([{ ...c, year: "2025" }, { ...c, areas: ["KU092"] }]);
  assert.deepEqual(summarizeCriteriaAgreement(a, b), { version: 1, kind: "multiple-atoms", proposedAtoms: 2, expectedAtoms: 2, sharedAtoms: 0, fieldMask: 0 });
});

void test("maximum normalized expansion is sixteen; out-of-bound and malformed input is omitted", () => {
  const a = plan(["weather.mean", "weather.minimum", "weather.maximum", "weather.frost"].map(concept => ({ ...w, concept, areas: ["KU049", "KU092", "KU091", "KU837"] })));
  const b = structuredClone(a); b.criteria[3].year = "2025";
  assert.deepEqual(summarizeCriteriaAgreement(a, b), { version: 1, kind: "multiple-atoms", proposedAtoms: 16, expectedAtoms: 16, sharedAtoms: 12, fieldMask: 0 });
  const tooMany = structuredClone(a); tooMany.criteria.push({ ...a.criteria[0], needIndex: 5, concept: "weather.precipitation", areas: ["KU049", "KU092", "KU091", "KU837"] });
  assert.equal(summarizeCriteriaAgreement(tooMany, b), undefined);
  assert.equal(summarizeCriteriaAgreement(null as unknown as CriteriaPlan, b), undefined);
  assert.equal(summarizeCriteriaAgreement({ criteria: [] } as unknown as CriteriaPlan, b), undefined);
  const malformed = structuredClone(a); (malformed.criteria[0] as unknown as { year: unknown }).year = { private: PRIVATE };
  assert.equal(summarizeCriteriaAgreement(malformed, b), undefined);
  const hostile = new Proxy({}, { get() { throw Error(PRIVATE); } }) as CriteriaPlan;
  assert.equal(summarizeCriteriaAgreement(hostile, b), undefined);
});

void test("strict checker enforces every count/kind relationship and fixed mask bounds", () => {
  assert.deepEqual(checkedCriteriaAgreementDiagnostic(valid), valid);
  for (const value of [
    { ...valid, version: 2 }, { ...valid, kind: "unknown" }, { ...valid, fieldMask: 0 }, { ...valid, fieldMask: 512 }, { ...valid, fieldMask: 1.5 },
    { ...valid, proposedAtoms: 0 }, { ...valid, expectedAtoms: 17 }, { ...valid, sharedAtoms: -1 }, { ...valid, sharedAtoms: 2 },
    { ...valid, proposedAtoms: "1" }, { ...valid, expectedAtoms: NaN }, { ...valid, sharedAtoms: 1 },
    { ...valid, proposedAtoms: 2 }, { ...valid, kind: "atom-shape", fieldMask: 1 },
    { ...valid, kind: "cardinality", fieldMask: 0 }, { ...valid, kind: "multiple-atoms", fieldMask: 0 },
    { ...valid, kind: "atom-shape", fieldMask: 0, proposedAtoms: 2 },
    { ...valid, kind: "multiple-atoms", fieldMask: 0, proposedAtoms: 2, expectedAtoms: 3 },
  ]) assert.equal(checkedCriteriaAgreementDiagnostic(value), undefined);
  for (const value of [
    { ...valid, kind: "atom-shape", fieldMask: 0 },
    { ...valid, kind: "cardinality", proposedAtoms: 2, fieldMask: 0 },
    { ...valid, kind: "multiple-atoms", proposedAtoms: 3, expectedAtoms: 3, sharedAtoms: 1, fieldMask: 0 },
  ]) assert.ok(checkedCriteriaAgreementDiagnostic(value));
});

void test("closed descriptors reject getters, coercion, symbols, inherited fields and hostile proxies", () => {
  let reads = 0;
  const accessor = { ...valid }; Object.defineProperty(accessor, "kind", { get() { reads++; throw Error(PRIVATE); } });
  const inherited = Object.assign(Object.create({ private: PRIVATE }), valid);
  for (const value of [null, [valid], accessor, inherited, { ...valid, raw: PRIVATE }, { ...valid, [Symbol("extra")]: PRIVATE },
    { ...valid, fieldMask: { valueOf() { reads++; return 4; } } },
    new Proxy({}, { getPrototypeOf() { throw Error(PRIVATE); } }), new Proxy({ ...valid }, { ownKeys() { throw Error(PRIVATE); } }),
  ]) assert.equal(checkedCriteriaAgreementDiagnostic(value), undefined);
  assert.equal(reads, 0);
});

void test("private fields and signature values never escape the primitive frozen result", () => {
  const a = structuredClone(base), b = structuredClone(base);
  b.goal = PRIVATE; b.criteria[0].need = PRIVATE; b.criteria[0].query = PRIVATE; b.criteria[0].finnishQuery = PRIVATE;
  b.criteria[0].year = PRIVATE; b.criteria[0].detail = PRIVATE; b.criteria[0].areas = [PRIVATE];
  const result = summarizeCriteriaAgreement(a, b);
  assert.ok(result); assert.equal(Object.isFrozen(result), true);
  assert.deepEqual(Object.keys(result).sort(), ["version", "kind", "proposedAtoms", "expectedAtoms", "sharedAtoms", "fieldMask"].sort());
  assert.equal(JSON.stringify(result).includes(PRIVATE), false); assert.equal(JSON.stringify(result).includes("KU049"), false); assert.equal(JSON.stringify(result).includes("2024"), false);
  assert.throws(() => { result.fieldMask = 1; }, TypeError);
});

void test("WeakMap summary belongs only to the identical Error and never reads its message", () => {
  const error = Error(PRIVATE); rememberCriteriaAgreementDiagnostic(error, valid);
  assert.deepEqual(criteriaAgreementDiagnostic(error), valid);
  assert.equal(Object.isFrozen(criteriaAgreementDiagnostic(error)), true);
  rememberCriteriaAgreementDiagnostic(error, { ...valid, fieldMask: 8 });
  assert.deepEqual(criteriaAgreementDiagnostic(error), valid);
  assert.equal(criteriaAgreementDiagnostic(Error(PRIVATE)), undefined);
  assert.equal(criteriaAgreementDiagnostic(Object.assign(Error(PRIVATE), { agreementDiagnostic: valid })), undefined);
  let reads = 0; const hostile = Error(); Object.defineProperty(hostile, "message", { get() { reads++; throw Error(PRIVATE); } });
  rememberCriteriaAgreementDiagnostic(hostile, valid); assert.deepEqual(criteriaAgreementDiagnostic(hostile), valid); assert.equal(reads, 0);
  rememberCriteriaAgreementDiagnostic("error", valid); assert.equal(criteriaAgreementDiagnostic("error"), undefined);
});

void test("WeakMap observation and lookup failures omit diagnostics without changing original errors", context => {
  const error = Error("CRITERIA_PLAN");
  const setter = context.mock.method(WeakMap.prototype, "set", () => { throw Error(PRIVATE); });
  rememberCriteriaAgreementDiagnostic(error, valid); setter.mock.restore(); assert.equal(criteriaAgreementDiagnostic(error), undefined);
  rememberCriteriaAgreementDiagnostic(error, valid);
  const getter = context.mock.method(WeakMap.prototype, "get", () => { throw Error(PRIVATE); });
  assert.equal(criteriaAgreementDiagnostic(error), undefined); getter.mock.restore();
  assert.equal(error.message, "CRITERIA_PLAN"); assert.deepEqual(criteriaAgreementDiagnostic(error), valid);
});
