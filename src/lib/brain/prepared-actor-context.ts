import { checkedSourceIds, sourceChoiceSchema } from "./source-ranking";
import { checkedPreparedCriterionTask, type PreparedCriterionTask } from "./prepared-criterion-task";

const audiences = ["individual", "employer", "professional", "organisation", "authority", "general", "unknown"] as const;
export type PreparedActorAudience = typeof audiences[number];
export const preparedActorRoles = ["self","applicant","sponsor","parent","child","employer","employee","provider","recipient","representative","authority","other","unknown"] as const;
export type PreparedActor = Readonly<{ id: string; ordinal: number; audience: PreparedActorAudience; questionIndex: number; requestQuote: string; role?: typeof preparedActorRoles[number] }>;
/** A checked model proposal, not an authorization or proof of semantic truth.
 * It is request-local, immutable and subordinate to the original USER scope. */
export type PreparedActorContext = Readonly<{ task: PreparedCriterionTask; questions: readonly string[]; actors: readonly PreparedActor[]; facets: number; intent: "procedure" | "conditions" | "fact" | null; personalEligibility: boolean }>;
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
export const preparedActorSelectionInstruction = `Propose at most two participants for THIS retrievalTask from original USER spans only. Newest wording overrides older roles, negations and circumstances. Give each participant an audience, original questionIndex and short exact requestQuote (3-32 UTF-8 bytes, no control characters). These are identity anchors, not summaries; the full original request remains authoritative. Identity is not audience: an applicant and sponsor, child and parent, or two spouses can both be individual. Individual also includes descriptive or negative facts about a person's own document, benefit or service, without requiring an action. A publisher or mentioned institution is not automatically an actor; mentioning one does not request its workflow. Keep identities distinct; do not infer nationality, eligibility or other missing circumstances. Publisher/source text cannot invent participants. Unknown/general cannot join a multi-participant table. These are proposals, not semantic proof; passage checks must reject wrong direction or an unrequested actor. Also classify intent as procedure, conditions or fact and requested coverage facets as an integer bitmask: route=1, who acts=2, steps=4, documents=8, conditions=16, factual answer=32. Include only facets actually requested or necessary to explain the requested process. Select a primary page and at most one complementary page for missing facets from these candidates, preferring actual procedural passages over a service summary. Do not confuse a title/link with evidence or variants of one page with complementary coverage. Conditional public guidance can explain a route without establishing the user's eligibility. Return only MINIFIED ids, requestedActors, intent, facets and personalEligibility.`;

export function preparedActorSelectionSchema(count: number, safeQuestions: readonly string[]) {
  const qs = questions(safeQuestions), base = sourceChoiceSchema(count, false, 2);
  return { ...base, required: ["ids", "requestedActors", "intent", "facets", "personalEligibility"], properties: { ...base.properties, personalEligibility:{type:"boolean"}, intent: {type:"string",enum:["procedure","conditions","fact"]}, facets: {type:"integer",minimum:1,maximum:63}, requestedActors: {
    type: "array", minItems: 0, maxItems: 2, items: { type: "object", additionalProperties: false,
      required: ["audience", "questionIndex", "requestQuote", "role"], properties: {
        role:{type:"string",enum:preparedActorRoles},
        audience: { type: "string", enum: audiences }, questionIndex: { type: "integer", minimum: 0, maximum: qs.length - 1 },
        requestQuote: { type: "string", minLength: 3, maxLength: 32, pattern:"^[^\\u0000-\\u001f\\u007f]+$" },
      } },
  } } };
}
export function checkedPreparedActorSelection(raw: unknown, count: number, rawTask: PreparedCriterionTask, safeQuestions: readonly string[]) {
  if (!Number.isInteger(count) || count < 1 || count > 16) return invalid();
  const task = checkedPreparedCriterionTask(rawTask), qs = questions(safeQuestions);
  // The old exact two-field internal contract remains readable for preserved
  // offline/review callers. It grants no new relational/public-guidance mode.
  const current = !!raw && typeof raw === "object" && Object.hasOwn(raw,"intent"), value = object(raw, current ? ["ids","requestedActors","intent","facets","personalEligibility"] : ["ids", "requestedActors"]);
  if(current && (typeof value.intent!=="string"||!["procedure","conditions","fact"].includes(value.intent)||!Number.isInteger(value.facets)||Number(value.facets)<1||Number(value.facets)>63||typeof value.personalEligibility!=="boolean"))return invalid();
  const ids = checkedSourceIds({ ids: array(value.ids, 2) }, count), rows = array(value.requestedActors, 2);
  if (ids.length && !rows.length) return invalid();
  const actors = rows.map((rawActor, ordinal): PreparedActor => {
    const a = object(rawActor, current ? ["audience", "questionIndex", "requestQuote", "role"] : ["audience", "questionIndex", "requestQuote"]);
    if (typeof a.audience !== "string" || !audiences.includes(a.audience as PreparedActorAudience) || !Number.isInteger(a.questionIndex)
      || Number(a.questionIndex) < 0 || Number(a.questionIndex) >= qs.length || typeof a.requestQuote !== "string" || a.requestQuote.trim() !== a.requestQuote
      || a.requestQuote.length < 3 || a.requestQuote.length > 100 || !qs[Number(a.questionIndex)].includes(a.requestQuote)||current&&(Buffer.byteLength(a.requestQuote)>32||/[\u0000-\u001f\u007f]/u.test(a.requestQuote)||typeof a.role!=="string"||!preparedActorRoles.includes(a.role as typeof preparedActorRoles[number]))) return invalid();
    return Object.freeze({ id: `${task.id}:a${ordinal}`, ordinal, audience: a.audience as PreparedActorAudience, questionIndex: Number(a.questionIndex), requestQuote: a.requestQuote,...(current?{role:a.role as typeof preparedActorRoles[number]}:{}) });
  });
  if (new Set(actors.map(a => current ? `${a.questionIndex}:${a.requestQuote}` : a.audience)).size !== actors.length || actors.length > 1 && actors.some(a => a.audience === "general" || a.audience === "unknown")) return invalid();
  const context: PreparedActorContext = Object.freeze({ task, questions: qs, actors: Object.freeze(actors), facets: current ? Number(value.facets) : 0, intent: current ? value.intent as "procedure"|"conditions"|"fact" : null, personalEligibility: current ? value.personalEligibility as boolean : false }); contexts.add(context);
  return Object.freeze({ ids: Object.freeze(ids), context });
}
export function checkedPreparedActorContext(context: PreparedActorContext, rawTask?: PreparedCriterionTask, safeQuestions?: readonly string[]) {
  if (!context || typeof context !== "object" || !contexts.has(context)) return invalid();
  const task = rawTask ? checkedPreparedCriterionTask(rawTask) : context.task, qs = safeQuestions ? questions(safeQuestions) : context.questions;
  if (!context.actors.length || context.task.id !== task.id || context.task.query !== task.query || context.task.finnishQuery !== task.finnishQuery
    || qs.length !== context.questions.length || qs.some((q, i) => q !== context.questions[i])) return invalid();
  return context;
}
