import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import type { Client } from "pg";
import {
  canonicalPreparation, preparedRead, preparedCatalogueContext,
} from "../../src/lib/brain/prepared-catalogue";
import {
  preparedCorpusDependencies, preparedConceptDependencies, preparedPlanDependencies,
  checkedPreparedDependencies, type PreparedDependencies,
} from "../../src/lib/brain/prepared-dependencies";
import { preparedStatistics } from "../../src/lib/brain/prepared-session";
import { semanticCatalogueVersion } from "../../src/lib/brain/semantic-catalogue";
import datasets from "../../src/lib/brain/public-datasets.json";

const hash = (v: unknown) => createHash("sha256").update(canonicalPreparation(v)).digest("hex");
const envelope = (payload: unknown) => JSON.stringify({ payload, hash: hash(payload) });
function fixture() {
  const generation = "qwen-" + "a".repeat(24);
  const original = {
    datasets: Object.keys(datasets).sort().map(key => ({ key, version: key + "-version", mode: "live", fingerprint: key + "-hash" })),
    weather: [{ build_id: "same-weather-build", start_day: "2020-01-01", end_day: "2026-11-03", published_at: "2026-11-04T01:00:00.000Z" }],
    ptv: [{ key: "finland-v1-live", id: "ptv-v1", status: "published", publishedAt: "2026-11-01T00:00:00.000Z" }],
  };
  const binding = { version: 1, generation, space: "fixture-space", archiveHash: "fixture-archive", snapshot: original };
  const id = hash(binding).slice(0, 24), prefix = `brain-preparation:${generation}:${id}`;
  const ready = { id, generation, status: "prepared-for-review", semanticCatalogueVersion };
  const corpus = { counts: { webSources: 1, ptvDocuments: 1 }, publishers: [], ptv: { state: "frozen-v1" }, notice: "frozen" };
  const current = structuredClone(original);
  const records = new Map<string, string>([[prefix + ":binding", envelope(binding)], [prefix + ":ready", envelope(ready)], [prefix + ":corpus", envelope(corpus)], [prefix + ":weather", envelope({ publication: original.weather[0], coverage: [], notice: "old-profile" })]]);
  for (const row of original.datasets) records.set(prefix + ":dataset:" + row.key, envelope({ dataset: row.key, version: row.version, status: "profiled", rows: 2, coverage: [] }));
  const queries: { text: string; values?: unknown[] }[] = [];
  const actualReads: unknown[][] = [];
  const g = { id: generation, space: binding.space, archiveHash: binding.archiveHash, state: "indexed" };
  let onQuery: ((sql: string) => void) | undefined;
  const db = { query: async (text: string, values?: unknown[]) => {
    queries.push({ text, values }); onQuery?.(text);
    if (text.includes("octet_length")) return { rows: records.has(String(values?.[0])) ? [{ value: records.get(String(values?.[0])) }] : [] };
    if (text.includes('FROM "StatisticDataset"')) {
      const selected = values?.[0] as string[] | undefined;
      return { rows: structuredClone(current.datasets.filter(row => !selected || selected.includes(row.key))) };
    }
    if (text.includes("FROM brain.weather_publication")) return { rows: structuredClone(current.weather) };
    if (text.includes('FROM "PtvCatalogue"')) return { rows: structuredClone(current.ptv) };
    if (text.includes('FROM "BrainCorpusGeneration"')) return { rows: [structuredClone(g)] };
    if (text.includes("FROM brain.population AS p")) {
      actualReads.push(structuredClone(values!));
      return { rows: (values![0] as string[]).map(code => ({ version_id: "population-municipalities-2026-version", classification: "alue_23_20260101", area_code: code, period: (values![1] as string[])[0], value: code === "KU091" ? 684018 : 320931, status: "observed", source_updated_at: "2026-05-29T05:00:00.000Z", retrieved_at: "2026-10-10T00:00:00.000Z" })) };
    }
    if (/^(BEGIN|SET LOCAL|COMMIT|ROLLBACK)/.test(text)) return { rows: [] };
    throw Error("UNEXPECTED_FIXTURE_QUERY");
  } } as unknown as Client;
  return { generation, id, prefix, binding, ready, records, original, current, g, db, queries, actualReads, setHook: (hook: typeof onQuery) => { onQuery = hook; } };
}
const ref = (f: ReturnType<typeof fixture>) => ({ generation: f.generation, id: f.id });
function driftWeather(f: ReturnType<typeof fixture>) { f.current.weather[0].end_day = "2026-11-04"; f.current.weather[0].published_at = "2026-11-05T01:00:00.000Z"; }
const population = () => ({ topic: "population", areas: ["KU091", "KU049"], year: "2025" });

void test("undefined scope and empty catalogue stay strict ALL: same-build weather drift rejects", async () => {
  for (const catalogue of [false, true]) {
    const f = fixture(); driftWeather(f); let read = false;
    await assert.rejects(() => catalogue ? preparedCatalogueContext(f.db, f.generation, f.id, []) : preparedRead(f.db, ref(f), async () => { read = true; }), /PREPARATION_PUBLICATION_CHANGED/);
    assert.equal(read, false); assert.equal(f.queries.at(-1)?.text, "ROLLBACK");
    assert.ok(f.queries.some(q => q.text.includes("LIMIT 1001")));
  }
});
void test("frozen guidance skips unrelated weather/dataset/live-PTV drift and labels frozen PTV", async () => {
  const f = fixture(); driftWeather(f); f.current.datasets[0].version = "new-version"; f.current.ptv[0].id = "new-live-ptv";
  const context = await preparedCatalogueContext(f.db, f.generation, f.id, ["guidance.saved"]);
  assert.equal((context["guidance.saved"] as { ptvSource: string }).ptvSource, "frozen-generation");
  assert.equal(f.queries.filter(q => /StatisticDataset|weather_publication|PtvCatalogue/.test(q.text)).length, 0);
  assert.ok(f.queries.some(q => q.text.includes("BrainCorpusGeneration")));
});
void test("catalogue freezes selected concepts before BEGIN; later caller mutation cannot expose weather", async () => {
  const f = fixture(); driftWeather(f); const concepts = ["guidance.saved"];
  f.setHook(sql => { if (sql.startsWith("BEGIN")) concepts[0] = "weather.mean"; });
  const context = await preparedCatalogueContext(f.db, f.generation, f.id, concepts);
  assert.deepEqual(Object.keys(context), ["guidance.saved"]);
  assert.equal(f.queries.filter(q => q.values?.[0] === f.prefix + ":weather").length, 0);
});
void test("actual typed population read succeeds despite unrelated weather and PTV drift", async () => {
  const f = fixture(); driftWeather(f); f.current.ptv[0].id = "new-live-ptv";
  f.current.datasets.find(row => row.key === "economy-rents-live")!.fingerprint = "new-rent";
  const result = await preparedStatistics(f.db, ref(f), population(), "en", AbortSignal.timeout(5000));
  assert.ok(result.sources.length > 0); assert.match(result.markdown, /Helsinki/);
  assert.deepEqual(f.actualReads[0][0], ["KU091", "KU049"]);
  const check = f.queries.find(q => q.text.includes('FROM "StatisticDataset"'))!;
  assert.deepEqual(check.values, [["population-municipalities-2026"]]); assert.match(check.text, /LIMIT 2$/);
  assert.match(f.queries[0].text, /REPEATABLE READ READ ONLY/); assert.equal(f.queries.at(-1)?.text, "COMMIT");
});
void test("required dataset version, mode, fingerprint and disappearance each fail before numeric read", async () => {
  for (const field of ["version", "mode", "fingerprint", "missing"] as const) {
    const f = fixture(), row = f.current.datasets.find(row => row.key === "population-municipalities-2026")!;
    if (field === "missing") f.current.datasets = f.current.datasets.filter(item => item !== row); else row[field] = "changed";
    await assert.rejects(() => preparedStatistics(f.db, ref(f), population(), "en", AbortSignal.timeout(5000)), /PREPARATION_PUBLICATION_CHANGED/);
    assert.equal(f.actualReads.length, 0);
  }
});
void test("required weather checks full mutable publication tuple, including unchanged build ID", async () => {
  for (const field of ["end_day", "published_at", "start_day", "build_id"] as const) {
    const f = fixture(); f.current.weather[0][field] = "changed";
    await assert.rejects(() => preparedRead(f.db, ref(f), async () => "not-read", preparedConceptDependencies(["weather.mean"])), /PREPARATION_PUBLICATION_CHANGED/);
  }
});
void test("actual live service dependency rejects PTV drift; frozen corpus is not treated as live directory", async () => {
  const f = fixture(); f.current.ptv[0].id = "new-live-ptv";
  const { dependencies } = preparedPlanDependencies({ topic: "services", areas: ["KU091"], year: "latest", detail: "health" });
  assert.equal(dependencies?.ptv, true);
  await assert.rejects(() => preparedRead(f.db, ref(f), async () => "not-read", dependencies), /PREPARATION_PUBLICATION_CHANGED/);
  assert.equal(await preparedRead(f.db, ref(f), async () => "frozen-only", preparedCorpusDependencies()), "frozen-only");
});
void test("scoped reads still enforce corpus space, archive and eligible state", async () => {
  for (const field of ["space", "archiveHash", "state"] as const) {
    const f = fixture(); f.g[field] = "changed";
    await assert.rejects(() => preparedRead(f.db, ref(f), async () => "not-read", preparedCorpusDependencies()), /PREPARATION_CORPUS_CHANGED/);
  }
});
void test("scoped reads cannot bypass binding hash, ready identity or semantic catalogue version", async () => {
  for (const kind of ["hash", "identity", "catalogue"] as const) {
    const f = fixture();
    if (kind === "hash") f.records.set(f.prefix + ":binding", JSON.stringify({ payload: f.binding, hash: "0".repeat(64) }));
    else f.records.set(f.prefix + ":ready", envelope({ ...f.ready, ...(kind === "identity" ? { id: "b".repeat(24) } : { semanticCatalogueVersion: "other" }) }));
    await assert.rejects(() => preparedRead(f.db, ref(f), async () => "not-read", preparedCorpusDependencies()), /PREPARATION_RECORD_HASH|PREPARATION_BINDING/);
  }
});
void test("unknown, extra-field, cloned and accessor scopes cannot narrow publication checking", async () => {
  const good = preparedCorpusDependencies(); let accessed = 0;
  const getter = Object.defineProperty({}, "datasets", { enumerable: true, get() { accessed++; return []; } });
  for (const scope of [{}, { ...good }, { ...good, extra: true }, { ...good, datasets: ["secret"] }, getter, null]) {
    const f = fixture();
    await assert.rejects(() => preparedRead(f.db, ref(f), async () => "not-read", scope as PreparedDependencies), /PREPARATION_DEPENDENCIES/);
    assert.equal(f.queries.length, 0);
  }
  assert.equal(accessed, 0); assert.equal(checkedPreparedDependencies(good), good);
});
void test("unknown concepts, duplicates and request-supplied scope fields fail closed", () => {
  assert.throws(() => preparedConceptDependencies(["unknown"]), /PREPARATION_CONCEPTS/);
  assert.throws(() => preparedConceptDependencies(["guidance.saved", "guidance.saved"]), /PREPARATION_CONCEPTS/);
  assert.throws(() => preparedPlanDependencies({ ...population(), dependencies: { weather: false } }), /PLAN/);
  assert.throws(() => preparedPlanDependencies({ topic: "national-population", areas: [], year: "2025" }), /PLAN/);
});
void test("mixed concepts protect every exposed dependency and reject relevant drift", async () => {
  const f = fixture(); driftWeather(f);
  const scope = preparedConceptDependencies(["guidance.saved", "population.total", "weather.mean"]);
  assert.deepEqual(scope?.datasets, ["population-municipalities-2026"]); assert.equal(scope?.weather, true);
  await assert.rejects(() => preparedCatalogueContext(f.db, f.generation, f.id, ["guidance.saved", "population.total", "weather.mean"]), /PREPARATION_PUBLICATION_CHANGED/);
});
void test("origins latest and migration comparisons protect ALL candidate-year dataset pointers", async () => {
  for (const topic of ["arrivals", "birth-municipalities", "migration-ranking"] as const) {
    const raw = { topic, areas: topic === "migration-ranking" ? [] : ["KU091"], year: "latest", detail: topic === "migration-ranking" ? "top:3" : "SSS" };
    const { dependencies } = preparedPlanDependencies(raw);
    const family = topic === "migration-ranking" ? "arrivals" : topic;
    const all = Object.keys(datasets).filter(key => key.startsWith(`origins-${family}-`)).sort();
    assert.deepEqual(dependencies?.datasets, all); assert.equal(all.length, 6);
    const f = fixture(); f.current.datasets.find(row => row.key === all[0])!.version = "changed-earliest-candidate";
    await assert.rejects(() => preparedRead(f.db, ref(f), async () => "not-read", dependencies), /PREPARATION_PUBLICATION_CHANGED/);
  }
});
void test("canonical typed plan is detached before any guard await and the reader consumes that exact clone", async () => {
  const f = fixture(), raw = population();
  f.setHook(sql => { if (sql.startsWith("BEGIN")) { raw.areas[0] = "KU049"; raw.year = "2024"; } });
  await preparedStatistics(f.db, ref(f), raw, "en", AbortSignal.timeout(5000));
  assert.deepEqual(f.actualReads[0], [["KU091", "KU049"], ["2025", "2024"]]);
  const { plan, dependencies } = preparedPlanDependencies(population());
  assert.ok(Object.isFrozen(plan)); assert.ok("areas" in plan && Object.isFrozen(plan.areas)); assert.ok(Object.isFrozen(dependencies?.datasets));
});
void test("unavailable concepts including mixed selections and non-reader plans retain strict ALL fallback", async () => {
  for (const ids of [["weather.sunshine"], ["jobs.prospects"], ["guidance.saved", "weather.sunshine"]]) {
    const f = fixture(); driftWeather(f); assert.equal(preparedConceptDependencies(ids), undefined);
    await assert.rejects(() => preparedCatalogueContext(f.db, f.generation, f.id, ids), /PREPARATION_PUBLICATION_CHANGED/);
  }
  for (const topic of ["clarify", "unsupported", "population-definition", "weather-definition"]) {
    const { dependencies } = preparedPlanDependencies(topic.endsWith("definition") ? { topic, areas: [], year: "" } : { topic });
    assert.equal(dependencies, undefined);
  }
});
