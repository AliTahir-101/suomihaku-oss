import { chatPlan } from "./chat-contract";
import { semanticCatalogue } from "./semantic-catalogue";
import datasets from "./public-datasets.json";

export type PreparedDependencies = Readonly<{
  version: 1; datasets: readonly string[]; weather: boolean; ptv: boolean;
  corpus: "frozen-generation";
}>;
const issued = new WeakSet<object>();
const datasetKeys = Object.keys(datasets);
function make(keys: string[], weather = false, ptv = false): PreparedDependencies {
  const selected = [...new Set(keys)].sort();
  if (selected.length > datasetKeys.length || selected.some(key => !Object.hasOwn(datasets, key))) throw Error("PREPARATION_DEPENDENCIES");
  const value = Object.freeze({ version: 1 as const, datasets: Object.freeze(selected), weather, ptv, corpus: "frozen-generation" as const });
  issued.add(value);
  return value;
}
/** A scope is server-derived and cannot be recreated by JSON input, a model,
 * an unchecked caller object or a loose field such as {weather:false}. */
export function checkedPreparedDependencies(value: unknown): PreparedDependencies {
  if (!value || typeof value !== "object" || !issued.has(value) ||
    Object.keys(value).sort().join() !== "corpus,datasets,ptv,version,weather") throw Error("PREPARATION_DEPENDENCIES");
  const v = value as PreparedDependencies;
  if (v.version !== 1 || v.corpus !== "frozen-generation" || typeof v.weather !== "boolean" || typeof v.ptv !== "boolean" ||
    !Array.isArray(v.datasets) || v.datasets.some(key => !Object.hasOwn(datasets, key)) || new Set(v.datasets).size !== v.datasets.length) throw Error("PREPARATION_DEPENDENCIES");
  return v;
}
export function preparedCorpusDependencies(): PreparedDependencies { return make([]); }
function topic(topic: string | null): { datasets: string[]; weather: boolean; ptv: boolean } {
  if (topic === "weather" || topic === "weather-ranking") return { datasets: [], weather: true, ptv: false };
  if (topic === "services") return { datasets: [], weather: false, ptv: true };
  const selected = Object.entries(datasets).filter(([, row]) => row.topic === topic || topic === "migration-ranking" && row.topic === "arrivals").map(([key]) => key);
  if (!selected.length) throw Error("PREPARATION_DEPENDENCIES");
  return { datasets: selected, weather: false, ptv: false };
}
/** Empty catalogue selection keeps strict ALL validation for compatibility. */
export function preparedConceptDependencies(concepts: readonly string[]): PreparedDependencies | undefined {
  if (!Array.isArray(concepts) || concepts.length > semanticCatalogue.length || new Set(concepts).size !== concepts.length || concepts.some(id => typeof id !== "string" || !semanticCatalogue.some(cap => cap.id === id))) throw Error("PREPARATION_CONCEPTS");
  if (!concepts.length) return;
  const selected: string[] = []; let weather = false, ptv = false;
  for (const id of concepts) {
    const cap = semanticCatalogue.find(row => row.id === id)!;
    if (cap.scope === "unavailable") return;
    if (cap.scope === "text") continue;
    const dependencies = topic(cap.topic);
    selected.push(...dependencies.datasets); weather ||= dependencies.weather; ptv ||= dependencies.ptv;
  }
  return make(selected, weather, ptv);
}
function freezePlan<T>(value: T): T {
  if (value && typeof value === "object") { Object.values(value).forEach(freezePlan); Object.freeze(value); }
  return value;
}
/** Canonicalize through the existing typed plan validator, detach, revalidate,
 * and execute this exact immutable plan after checking its dependencies. */
export function preparedPlanDependencies(raw: unknown) {
  const candidate = raw && typeof raw === "object" && Object.keys(raw).join() === "topic" ? { ...raw, areas: [], year: "" } : raw;
  const first = chatPlan(candidate);
  const detached: unknown = JSON.parse(JSON.stringify(first));
  const normalized = detached && typeof detached === "object" && Object.keys(detached).join() === "topic" ? { ...detached, areas: [], year: "" } : detached;
  const plan = freezePlan(chatPlan(normalized));
  const dependencies = ["clarify", "unsupported", "population-definition", "weather-definition"].includes(plan.topic)
    ? undefined : (() => { const d = topic(plan.topic); return make(d.datasets, d.weather, d.ptv); })();
  return Object.freeze({ plan, dependencies });
}
