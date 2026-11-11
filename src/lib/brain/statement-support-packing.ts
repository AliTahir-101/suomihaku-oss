type Support = Record<string, unknown>;
type Statement = Record<string, unknown> & { support: Support[] };
function invalid(): never { throw Error("EVIDENCE_PACKING_INVALID"); }
const supportKeys = new Set(["id", "kind", "text", "sources", "snapshot", "needs", "tables", "guidance", "sameTextAsSupport"]);
const statementKeys = new Set(["kind", "headers", "cells", "evidence", "needs", "claimMode", "claimRefs", "support"]);

// Validate bounded plain data without invoking accessors, iterators or toJSON.
function checked(raw: unknown): Statement[] {
  let remaining = 20000, textUnits = 0;
  const visit = (value: unknown, depth: number): void => {
    if (--remaining < 0 || depth > 20) invalid();
    if (typeof value === "string") { textUnits += value.length; if (textUnits > 1048576) invalid(); return; }
    if (value === null || value === undefined || typeof value === "boolean") return;
    if (typeof value === "number") { if (!Number.isFinite(value)) invalid(); return; }
    if (typeof value !== "object") invalid();
    const array = Array.isArray(value);
    if (array ? value.length > 512 || Object.getPrototypeOf(value) !== Array.prototype : ![Object.prototype, null].includes(Object.getPrototypeOf(value))) invalid();
    const descriptors = Object.getOwnPropertyDescriptors(value), keys = Reflect.ownKeys(value);
    if (array && keys.length !== value.length + 1) invalid();
    for (const key of keys) {
      if (array && key === "length") continue;
      if (typeof key !== "string" || key === "toJSON" || key === "__proto__" || !Object.hasOwn(descriptors[key], "value") || !descriptors[key].enumerable) invalid();
      if (array && (!/^(0|[1-9]\d*)$/.test(key) || Number(key) >= value.length)) invalid();
      visit(descriptors[key].value, depth + 1);
    }
  };
  visit(raw, 0);
  // The checked answer can expand trusted table blocks to 48 total rows.
  if (!Array.isArray(raw) || raw.length > 48) invalid();
  for (const statement of raw) {
    if (!statement || typeof statement !== "object" || Array.isArray(statement) || Object.keys(statement).some(key => !statementKeys.has(key)) || !Array.isArray(statement.support) || statement.support.length > 3) invalid();
    for (const support of statement.support) {
      if (!support || typeof support !== "object" || Array.isArray(support) || Object.keys(support).some(key => !supportKeys.has(key))) invalid();
      if (!Number.isInteger(support.id) || support.id < 1 || support.id > 8) invalid();
    }
  }
  return raw as Statement[];
}

/** References address zero-based statement/support positions with explicit original text only. */
export function restoreStatementSupportText(raw: unknown): Statement[] {
  const statements = checked(raw), explicit = new Map<string, string>();
  return statements.map((statement, statementIndex) => ({ ...statement, support: statement.support.map((support, supportIndex) => {
    if (Object.hasOwn(support, "sameTextAsSupport")) {
      const ref = support.sameTextAsSupport;
      if (Object.hasOwn(support, "text") || !Array.isArray(ref) || ref.length !== 2 || ref.some(n => !Number.isSafeInteger(n) || n < 0) || !explicit.has(ref.join(":"))) invalid();
      const { sameTextAsSupport: _reference, ...metadata } = support;
      void _reference;
      return { ...metadata, text: explicit.get(ref.join(":"))! };
    }
    if (typeof support.text !== "string" || support.text.length > 24000) invalid();
    explicit.set(`${statementIndex}:${supportIndex}`, support.text);
    return support;
  }) }));
}

/** Only exact strings are shared; every row keeps its own complete support metadata. */
export function shareStatementSupportText(raw: unknown): Statement[] {
  const statements = checked(raw), first = new Map<string, [number, number]>();
  const packed = statements.map((statement, statementIndex) => ({ ...statement, support: statement.support.map((support, supportIndex) => {
    if (Object.hasOwn(support, "sameTextAsSupport") || typeof support.text !== "string" || support.text.length > 24000) invalid();
    const previous = first.get(support.text);
    if (!previous) { first.set(support.text, [statementIndex, supportIndex]); return support; }
    const { text: _text, ...metadata } = support;
    void _text;
    return { ...metadata, sameTextAsSupport: previous };
  }) }));
  const restored = restoreStatementSupportText(packed);
  const sameFields = (a: Record<string, unknown>, b: Record<string, unknown>, except?: string) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(key => key === except || Object.hasOwn(b, key) && Object.is(a[key], b[key]));
  if (statements.some((statement, i) => !sameFields(statement, restored[i], "support") || statement.support.some((support, j) => !sameFields(support, restored[i].support[j])))) invalid();
  return packed;
}

export const statementSupportReferencePolicy = "\nSupport text encoding: sameTextAsSupport [statementIndex,supportIndex] uses zero-based positions to copy ONLY the exact text from an earlier explicit statement.support entry. References never chain. Keep the referring entry's own ID, sources, needs, guidance, claims, actors, recipients, conditions and ranges; never copy the target's metadata or another row's authority. Resolve this text encoding before evaluating each row independently.\n";
