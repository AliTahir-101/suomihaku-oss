import type { Criterion } from "./criteria-plan";
import { publicQuery } from "./web-policy";

export type PreparedCriterionTask = Readonly<{ id: string; query: string; finnishQuery: string }>;
const invalid = (): never => { throw Error("PREPARED_CRITERION_TASK_INVALID"); };
function ownData(raw: unknown, keys: readonly string[]) {
  if (!raw || typeof raw !== "object" || ![Object.prototype, null].includes(Object.getPrototypeOf(raw))) return invalid();
  const descriptors = Object.getOwnPropertyDescriptors(raw), names = Reflect.ownKeys(raw);
  if (names.length !== keys.length || names.some(key => typeof key !== "string" || !keys.includes(key)) || keys.some(key => !descriptors[key] || !Object.hasOwn(descriptors[key], "value"))) return invalid();
  return Object.fromEntries(keys.map(key => [key, descriptors[key].value])) as Record<string, unknown>;
}

/** A retrieval subtask, never a replacement for original USER intent. Display
 * captions do not cross this boundary or become search/provider fallbacks. */
export function preparedCriterionTask(c: Pick<Criterion, "needIndex" | "query" | "finnishQuery">): PreparedCriterionTask {
  if (!Number.isInteger(c.needIndex) || c.needIndex < 1 || c.needIndex > 4) invalid();
  return Object.freeze({ id: `c${c.needIndex}`, query: publicQuery(c.query), finnishQuery: publicQuery(c.finnishQuery) });
}
export function checkedPreparedCriterionTask(raw: unknown): PreparedCriterionTask {
  const task = ownData(raw, ["id", "query", "finnishQuery"]);
  if (typeof task.id !== "string" || !/^c[1-4]$/.test(task.id) || typeof task.query !== "string" || typeof task.finnishQuery !== "string") invalid();
  return Object.freeze({ id: task.id as string, query: publicQuery(task.query as string), finnishQuery: publicQuery(task.finnishQuery as string) });
}

export const preparedCriterionScopeInstruction = "Review only retrievalTask within full original USER authority. Another requested procedure cannot count here. Both task queries must represent the same permitted task. scopeMatches must match THIS subtask, not merely the whole question. Include exact retrievalTask.id as taskId in passage output; its ID is not semantic proof.";

export function preparedCriterionScopeSchema<T extends { required: readonly string[]; properties: object }>(base: T, task: PreparedCriterionTask) {
  return { ...base, required: [...base.required, "taskId"], properties: { ...base.properties, taskId: { type: "string", const: task.id } } };
}
/** Validate closed own data before projecting the existing passage contract.
 * Missing/wrong IDs and inherited/accessor/extra fields fail closed. */
export function preparedCriterionScopeResult(raw: unknown, task: PreparedCriterionTask, anchored: boolean) {
  const fields = anchored ? ["requestedActors", "requestedTask", "sources"] : ["requestedAudience", "requestedScope", "requestedTask", "sources"];
  const value = ownData(raw, [...fields, "taskId"]);
  if (value.taskId !== task.id) invalid();
  return Object.fromEntries(fields.map(key => [key, value[key]]));
}
