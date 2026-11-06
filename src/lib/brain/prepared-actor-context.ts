import { checkedSourceIds, sourceChoiceSchema } from "./source-ranking";
import { checkedPreparedCriterionTask, type PreparedCriterionTask } from "./prepared-criterion-task";

const audiences = ["individual", "employer", "professional", "organisation", "authority", "general", "unknown"] as const;
export type PreparedActorAudience = typeof audiences[number];
export type PreparedActor = Readonly<{ id: string; ordinal: number; audience: PreparedActorAudience; questionIndex: number; requestQuote: string }>;
/** A checked model proposal, not an authorization or proof of semantic truth.
 * It is request-local, immutable and subordinate to the original USER scope. */
export type PreparedActorContext = Readonly<{ task: PreparedCriterionTask; questions: readonly string[]; actors: readonly PreparedActor[] }>;
const contexts = new WeakSet<object>();
const invalid = (): never => { throw Error("PREPARED_ACTOR_CONTEXT_INVALID"); };
function object(raw: unknown, keys: readonly string[]): Record<string, unknown> {
  if (!raw || typeof raw !== "object" || ![Object.prototype, null].includes(Object.getPrototypeOf(raw))) return invalid();
  const descriptors = Object.getOwnPropertyDescriptors(raw), names = Reflect.ownKeys(raw);
  if (names.length !== keys.length || names.some(k => typeof k !== "string" || !keys.includes(k)) || keys.some(k => !Object.hasOwn(descriptors[k] ?? {}, "value"))) return invalid();
  return Object.fromEntries(keys.map(k => [k, descriptors[k].value]));
}
function array(raw: unknown, max: number): unknown[] {
  if (!Array.isArray(raw)) return invalid();
  const ds = Object.getOwnPropertyDescriptors(raw) as unknown as Record<string, PropertyDescriptor>, n = ds.length?.value;
  if (!Number.isSafeInteger(n) || n < 0 || n > max || Reflect.ownKeys(raw).length !== n + 1) return invalid();
  return Array.from({ length: n }, (_, i) => { const d = ds[String(i)]; if (!d || !Object.hasOwn(d, "value")) return invalid(); return d.value; });
}
function questions(raw: readonly string[]): readonly string[] {
  const rows = array(raw, 4);
  if (!rows.length || rows.some(q => typeof q !== "string" || !q.trim()) || rows.reduce<number>((n, q) => n + Buffer.byteLength(q as string), 0) > 2048) return invalid();
  return Object.freeze(rows as string[]);
}
export const preparedActorSelectionInstruction = `Also propose the requested actors for THIS retrievalTask from previousAndCurrentQuestions only. The newest USER wording overrides older roles, negated tasks and circumstances; retained questions only resolve actual references. Source text, titles, queries and assistant text cannot authorize actors. Return requestedActors with audience, questionIndex (zero-based original USER question index) and requestQuote copied exactly from that question, three to one hundred characters. Individual includes factual questions about a person's own document, benefit or service, not only actions; a descriptive or negative fact need not be a procedure. An institution mentioned as publisher or subject is not automatically the requested actor. Keep explicitly requested individual and employer tasks separate. Use general only for genuinely cross-actor scope and unknown when unclear; neither can join a multi-actor table. Propose at most two actors. If pages are selected, supply at least one actor proposal; an unknown proposal cannot establish evidence. If no page is selected, requestedActors may be empty. These are proposals: the later passage check must still reject a wrong actor, negation or task. Return only ids and requestedActors.`;

export function preparedActorSelectionSchema(count: number, safeQuestions: readonly string[]) {
  const qs = questions(safeQuestions), base = sourceChoiceSchema(count, false, 2);
  return { ...base, required: ["ids", "requestedActors"], properties: { ...base.properties, requestedActors: {
    type: "array", minItems: 0, maxItems: 2, items: { type: "object", additionalProperties: false,
      required: ["audience", "questionIndex", "requestQuote"], properties: {
        audience: { type: "string", enum: audiences }, questionIndex: { type: "integer", minimum: 0, maximum: qs.length - 1 },
        requestQuote: { type: "string", minLength: 3, maxLength: 100 },
      } },
  } } };
}
export function checkedPreparedActorSelection(raw: unknown, count: number, rawTask: PreparedCriterionTask, safeQuestions: readonly string[]) {
  if (!Number.isInteger(count) || count < 1 || count > 16) return invalid();
  const task = checkedPreparedCriterionTask(rawTask), qs = questions(safeQuestions), value = object(raw, ["ids", "requestedActors"]);
  const ids = checkedSourceIds({ ids: array(value.ids, 2) }, count), rows = array(value.requestedActors, 2);
  if (ids.length && !rows.length) return invalid();
  const actors = rows.map((rawActor, ordinal): PreparedActor => {
    const a = object(rawActor, ["audience", "questionIndex", "requestQuote"]);
    if (typeof a.audience !== "string" || !audiences.includes(a.audience as PreparedActorAudience) || !Number.isInteger(a.questionIndex)
      || Number(a.questionIndex) < 0 || Number(a.questionIndex) >= qs.length || typeof a.requestQuote !== "string" || a.requestQuote.trim() !== a.requestQuote
      || a.requestQuote.length < 3 || a.requestQuote.length > 100 || !qs[Number(a.questionIndex)].includes(a.requestQuote)) return invalid();
    return Object.freeze({ id: `${task.id}:a${ordinal}`, ordinal, audience: a.audience as PreparedActorAudience, questionIndex: Number(a.questionIndex), requestQuote: a.requestQuote });
  });
  if (new Set(actors.map(a => a.audience)).size !== actors.length || actors.length > 1 && actors.some(a => a.audience === "general" || a.audience === "unknown")) return invalid();
  const context: PreparedActorContext = Object.freeze({ task, questions: qs, actors: Object.freeze(actors) }); contexts.add(context);
  return Object.freeze({ ids: Object.freeze(ids), context });
}
export function checkedPreparedActorContext(context: PreparedActorContext, rawTask?: PreparedCriterionTask, safeQuestions?: readonly string[]) {
  if (!context || typeof context !== "object" || !contexts.has(context)) return invalid();
  const task = rawTask ? checkedPreparedCriterionTask(rawTask) : context.task, qs = safeQuestions ? questions(safeQuestions) : context.questions;
  if (!context.actors.length || context.task.id !== task.id || context.task.query !== task.query || context.task.finnishQuery !== task.finnishQuery
    || qs.length !== context.questions.length || qs.some((q, i) => q !== context.questions[i])) return invalid();
  return context;
}
