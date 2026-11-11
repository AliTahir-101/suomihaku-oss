import { serializedChatBody, type ModelEnv } from "./model-provider";
import type { ChatMessage } from "./chat-contract";
import { shareStatementSupportText, statementSupportReferencePolicy } from "./statement-support-packing";
import type { ModelCallPurpose } from "./model-call-budget";

type EvidenceText = { id: number; text: string };
type SharedText<T extends EvidenceText> = T | (Omit<T, "text"> & { sameTextAsEvidence: number });
const referencePolicy = "\nEvidence text encoding: sameTextAsEvidence names an earlier evidence ID with byte-for-byte identical text. Resolve only its text; keep this packet's own ID, kind, snapshot, tables and need ownership. Shared text never transfers another packet's authorized needs or provenance.\n";
const invalid = () => { throw Error("EVIDENCE_PACKING_INVALID"); };
function data(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== "object" || ![Object.prototype, null].includes(Object.getPrototypeOf(raw))) return invalid();
  const descriptors = Object.getOwnPropertyDescriptors(raw), keys = Reflect.ownKeys(raw);
  if (keys.some(key => typeof key !== "string" || !["id", "kind", "text", "sameTextAsEvidence", "needs", "snapshot", "tables", "guidance"].includes(key) || !Object.hasOwn(descriptors[key], "value"))) return invalid();
  return Object.fromEntries(keys.map(key => [key, descriptors[key as string].value]));
}
/** Only exact repeated strings are shared. Packet identities and every other field stay separate. */
export function shareEvidenceText<T extends EvidenceText>(rows: readonly T[]): SharedText<T>[] {
  if (!Array.isArray(rows) || rows.length > 8) return invalid();
  const seen = new Map<string, number>(), ids = new Set<number>();
  const original = Array.from({ length: rows.length }, (_, index) => {
    const descriptor = Object.getOwnPropertyDescriptor(rows, String(index));
    if (!descriptor || !Object.hasOwn(descriptor, "value")) return invalid();
    const row = data(descriptor.value);
    if (Object.hasOwn(row, "sameTextAsEvidence") || !Number.isInteger(row.id) || (row.id as number) < 1 || (row.id as number) > 8 || ids.has(row.id as number) || typeof row.text !== "string" || row.text.length > 24000) return invalid();
    ids.add(row.id as number);
    return row as T;
  });
  const packed = original.map(row => {
    const first = seen.get(row.text);
    if (first === undefined) { seen.set(row.text, row.id); return row; }
    const { text: _text, ...metadata } = row;
    void _text;
    return { ...metadata, sameTextAsEvidence: first };
  });
  const restored = restoreEvidenceText(packed);
  if (original.some((row, index) => {
    const other = restored[index];
    return Object.keys(row).length !== Object.keys(other).length || Object.keys(row).some(key => !Object.is(row[key as keyof T], other[key as keyof T]));
  })) return invalid();
  return packed;
}
/** Closed backward references; no chains, missing IDs, mixed text/reference or inferred equivalence. */
export function restoreEvidenceText<T extends EvidenceText>(rows: readonly SharedText<T>[]): T[] {
  if (!Array.isArray(rows) || rows.length > 8) return invalid();
  const texts = new Map<number, string>(), ids = new Set<number>();
  return Array.from({ length: rows.length }, (_, index) => {
    const descriptor = Object.getOwnPropertyDescriptor(rows, String(index));
    if (!descriptor || !Object.hasOwn(descriptor, "value")) return invalid();
    const row = data(descriptor.value);
    if (!Number.isInteger(row.id) || (row.id as number) < 1 || (row.id as number) > 8 || ids.has(row.id as number)) return invalid();
    ids.add(row.id as number);
    if (Object.hasOwn(row, "sameTextAsEvidence")) {
      if (Object.hasOwn(row, "text") || !Number.isInteger(row.sameTextAsEvidence) || !texts.has(row.sameTextAsEvidence as number)) return invalid();
      const { sameTextAsEvidence, ...metadata } = row;
      return { ...metadata, text: texts.get(sameTextAsEvidence as number)! } as T;
    }
    if (typeof row.text !== "string") return invalid();
    texts.set(row.id as number, row.text);
    return row as T;
  });
}
export class EvidenceRequestLimit extends Error {
  constructor() { super("CONTEXT_LIMIT"); }
}
/** Uses the same trust/schema/model serialization and unchanged cap as real dispatch. */
export function evidenceModelRequest<T extends EvidenceText>(
  env: ModelEnv,
  system: string,
  input: { evidence: T[]; [key: string]: unknown },
  schema: object,
  tail: ChatMessage[] = [],
  purpose: ModelCallPurpose = "structured",
) {
  const build = (text: string, body: Record<string, unknown>) => {
    const messages: ChatMessage[] = [{ role: "user", content: JSON.stringify(body) }, ...tail];
    serializedChatBody(env, [{ role: "system", content: text }, ...messages], schema, purpose);
    return { system: text, messages };
  };
  try { return build(system, input); }
  catch (error) { if (!(error instanceof Error) || error.message !== "CONTEXT_LIMIT") throw error; }
  const packed = shareEvidenceText(input.evidence);
  const sharedEvidence = packed.some(row => Object.hasOwn(row, "sameTextAsEvidence"));
  const packedInput = sharedEvidence ? { ...input, evidence: packed } : input;
  const packedSystem = system + (sharedEvidence ? referencePolicy : "");
  if (sharedEvidence) {
    try { return build(packedSystem, packedInput); }
    catch (error) { if (!(error instanceof Error) || error.message !== "CONTEXT_LIMIT") throw error; }
  }
  if (!Array.isArray(input.statements) || !input.statements.some(row => row && Object.hasOwn(row, "support"))) throw new EvidenceRequestLimit();
  const statements = shareStatementSupportText(input.statements);
  if (!statements.some(row => row.support.some(support => Object.hasOwn(support, "sameTextAsSupport")))) throw new EvidenceRequestLimit();
  try { return build(packedSystem + statementSupportReferencePolicy, { ...packedInput, statements }); }
  catch (error) { if (!(error instanceof Error) || error.message !== "CONTEXT_LIMIT") throw error; throw new EvidenceRequestLimit(); }
}
