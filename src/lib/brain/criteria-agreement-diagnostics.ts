import { semanticSignature } from "./criteria-agreement";
import type { CriteriaPlan } from "./criteria-plan";

export type CriteriaAgreementDiagnostic = {
  version: 1;
  kind: "single-atom" | "atom-shape" | "cardinality" | "multiple-atoms";
  proposedAtoms: number;
  expectedAtoms: number;
  sharedAtoms: number;
  fieldMask: number;
};
const fields = ["version", "kind", "proposedAtoms", "expectedAtoms", "sharedAtoms", "fieldMask"];
const finalErrors = new WeakMap<Error, CriteriaAgreementDiagnostic>();

/** Fixed primitives only. A malformed observation is omitted, never repaired. */
export function checkedCriteriaAgreementDiagnostic(input: unknown): CriteriaAgreementDiagnostic | undefined {
  try {
    if (!input || typeof input !== "object" || ![Object.prototype, null].includes(Object.getPrototypeOf(input))) return;
    const keys = Reflect.ownKeys(input);
    if (keys.length !== fields.length || keys.some(key => typeof key !== "string" || !fields.includes(key))) return;
    const descriptors = Object.getOwnPropertyDescriptors(input);
    if (fields.some(key => !Object.hasOwn(descriptors[key], "value"))) return;
    const version: unknown = descriptors.version.value, kind: unknown = descriptors.kind.value,
      proposedAtoms: unknown = descriptors.proposedAtoms.value, expectedAtoms: unknown = descriptors.expectedAtoms.value,
      sharedAtoms: unknown = descriptors.sharedAtoms.value, fieldMask: unknown = descriptors.fieldMask.value;
    if (version !== 1 || !["single-atom", "atom-shape", "cardinality", "multiple-atoms"].includes(kind as string)
      || typeof proposedAtoms !== "number" || !Number.isInteger(proposedAtoms) || proposedAtoms < 1 || proposedAtoms > 16
      || typeof expectedAtoms !== "number" || !Number.isInteger(expectedAtoms) || expectedAtoms < 1 || expectedAtoms > 16
      || typeof sharedAtoms !== "number" || !Number.isInteger(sharedAtoms) || sharedAtoms < 0 || sharedAtoms > Math.min(proposedAtoms, expectedAtoms)
      || typeof fieldMask !== "number" || !Number.isInteger(fieldMask) || fieldMask < 0 || fieldMask > 511) return;
    const proposedRemaining = proposedAtoms - sharedAtoms, expectedRemaining = expectedAtoms - sharedAtoms;
    if (proposedRemaining === 0 && expectedRemaining === 0) return;
    if (kind === "single-atom") {
      if (proposedRemaining !== 1 || expectedRemaining !== 1 || fieldMask === 0) return;
    } else {
      if (fieldMask !== 0) return;
      if (kind === "atom-shape" && (proposedRemaining !== 1 || expectedRemaining !== 1)) return;
      if (kind === "cardinality" && proposedRemaining === expectedRemaining) return;
      if (kind === "multiple-atoms" && (proposedRemaining !== expectedRemaining || proposedRemaining <= 1)) return;
    }
    return Object.freeze({ version: 1, kind: kind as CriteriaAgreementDiagnostic["kind"], proposedAtoms, expectedAtoms, sharedAtoms, fieldMask });
  } catch { return; }
}

/** Uses the unchanged guard's normalized atoms. No criterion values, signatures
 * or hashes escape this function; ambiguous residuals never guess a pairing. */
export function summarizeCriteriaAgreement(proposed: CriteriaPlan, expected: CriteriaPlan): CriteriaAgreementDiagnostic | undefined {
  try {
    const left = semanticSignature(proposed), right = semanticSignature(expected);
    if (!left.length || !right.length || left.length > 16 || right.length > 16) return;
    const readAtoms = (values: string[]) => values.map(value => {
      if (typeof value !== "string" || value.length > 2048) throw Error("AGREEMENT_DIAGNOSTIC_SHAPE");
      const atom: unknown = JSON.parse(value);
      if (!Array.isArray(atom) || (atom.length !== 3 && atom.length !== 9)
        || typeof atom[0] !== "string" || typeof atom[1] !== "string"
        || !Array.isArray(atom[2]) || atom[2].length > 4 || atom[2].some(area => typeof area !== "string")
        || (atom.length === 9 && ([3, 4, 5, 7, 8].some(index => typeof atom[index] !== "string")
          || !(atom[6] === "all-named" || atom[6] === "unused" || Number.isInteger(atom[6]) && atom[6] >= 1 && atom[6] <= 20))))
        throw Error("AGREEMENT_DIAGNOSTIC_SHAPE");
      return { key: value, atom };
    });
    const a = readAtoms(left), b = readAtoms(right), remaining = [...b], unmatched = [];
    let sharedAtoms = 0;
    for (const row of a) {
      const i = remaining.findIndex(other => other.key === row.key);
      if (i >= 0) { remaining.splice(i, 1); sharedAtoms++; }
      else unmatched.push(row);
    }
    if (!unmatched.length && !remaining.length) return;
    let kind: CriteriaAgreementDiagnostic["kind"], fieldMask = 0;
    if (unmatched.length !== remaining.length) kind = "cardinality";
    else if (unmatched.length > 1) kind = "multiple-atoms";
    else if (unmatched[0].atom.length !== remaining[0].atom.length) kind = "atom-shape";
    else {
      kind = "single-atom";
      // Signature order: concept, operation, areas, year, detail, direction,
      // limit, timeComparison, rankBy. Text atoms have only the first three.
      for (let i = 0; i < unmatched[0].atom.length; i++)
        if (JSON.stringify(unmatched[0].atom[i]) !== JSON.stringify(remaining[0].atom[i])) fieldMask |= 1 << i;
    }
    return checkedCriteriaAgreementDiagnostic({ version: 1, kind, proposedAtoms: left.length, expectedAtoms: right.length, sharedAtoms, fieldMask });
  } catch { return; }
}

/** Only the identical final Error can recover this frozen primitive record. */
export function rememberCriteriaAgreementDiagnostic(error: unknown, input: unknown): void {
  try {
    const diagnostic = checkedCriteriaAgreementDiagnostic(input);
    if (error instanceof Error && diagnostic && !finalErrors.has(error)) finalErrors.set(error, diagnostic);
  } catch { /* Observing a failure must not change it. */ }
}

export function criteriaAgreementDiagnostic(error: unknown): CriteriaAgreementDiagnostic | undefined {
  try { return error instanceof Error ? checkedCriteriaAgreementDiagnostic(finalErrors.get(error)) : undefined; }
  catch { return; }
}
