import { object, strings, area, measure } from "./catalogue";
import { canonical, orderedIndex } from "./jsonstat";
import {
  safetyMetrics,
  safetySource,
  safetyClassification,
  safetyYears,
  type SafetyScope,
} from "./safety";
export function safetyPlan(input: unknown, scope: SafetyScope) {
  const variables = object(input).variables;
  if (!Array.isArray(variables)) throw Error("SCHEMA_CHANGED");
  const entries = variables.map(object);
  const expected: Record<string, string[]> = {
    [safetyClassification(scope)]: [],
    timeperiod_y: safetyYears,
    contentscode:
      scope === "crime"
        ? ["rikokset_lkm", "rik_1000"]
        : ["konn", "ton-louk", "ton-kuol"],
    ...(scope === "crime"
      ? {
          rikokset_74_20211209: safetyMetrics
            .filter((m) => m.scope === scope)
            .map((m) => m.sourceCode),
        }
      : { tieluokka_2_20200101: ["SSS"], tienkayttaja_2_20200101: ["SSS"] }),
  };
  if (
    entries.length !== Object.keys(expected).length ||
    new Set(entries.map((v) => v.code)).size !== entries.length
  )
    throw Error("SCHEMA_CHANGED");
  for (const [code, selection] of Object.entries(expected)) {
    const v = entries.find((v) => v.code === code);
    const values = strings(v?.values);
    if (code === safetyClassification(scope)) {
      expected[code] = values.filter((c) => /^KU\d{3}$/.test(c));
      if (expected[code].length < 290 || expected[code].length > 320)
        throw Error("AREA_COVERAGE");
    } else if (selection.some((c) => !values.includes(c)))
      throw Error("COORDINATE_MISMATCH");
  }
  return {
    expected,
    query: {
      query: Object.entries(expected).map(([code, values]) => ({
        code,
        selection: { filter: "item", values },
      })),
      response: { format: "json-stat2" },
    },
  };
}
export function decodeSafety(
  input: unknown,
  scope: SafetyScope,
  expected: Record<string, string[]>,
) {
  const root = object(input),
    ids = strings(root.id),
    dim = object(root.dimension),
    sizes = root.size;
  if (
    root.class !== "dataset" ||
    root.version !== "2.0" ||
    !Array.isArray(sizes) ||
    ids.length !== Object.keys(expected).length ||
    new Set(ids).size !== ids.length ||
    Object.keys(dim).length !== ids.length
  )
    throw Error("SCHEMA_CHANGED");
  const members = ids.map((id) =>
    orderedIndex(object(object(dim[id]).category).index),
  );
  ids.forEach((id, i) => {
    if (
      !expected[id] ||
      sizes[i] !== members[i].length ||
      canonical([...members[i]].sort()) !== canonical([...expected[id]].sort())
    )
      throw Error("COORDINATE_MISMATCH");
  });
  const units = object(object(object(dim.contentscode).category).unit);
  for (const code of expected.contentscode) {
    const u = object(units[code]);
    // Rate units are confirmed by the published table; raw numbers use exact strings.
    if (u.base !== "number" || u.decimals !== (code === "rik_1000" ? 2 : 0))
      throw Error("UNIT_CHANGED");
  }
  const informationLabels = object(
    object(object(dim.contentscode).category).label,
  );
  if (
    scope === "crime" &&
    informationLabels.rik_1000 !== "Offences per 1,000 population in the area"
  )
    throw Error("UNIT_CHANGED");
  const count = members.reduce((n, m) => n * m.length, 1),
    values = root.value;
  if (
    count > 20000 ||
    !values ||
    typeof values !== "object" ||
    (Array.isArray(values) && values.length !== count)
  )
    throw Error("CELL_COUNT");
  const checkKeys = (v: object) => {
    if (
      Object.keys(v).some(
        (k) => !/^(0|[1-9]\d*)$/.test(k) || Number(k) >= count,
      )
    )
      throw Error("CELL_COUNT");
  };
  checkKeys(values);
  if (root.status && typeof root.status === "object") checkKeys(root.status);
  else if (root.status !== undefined && typeof root.status !== "string")
    throw Error("STATUS_UNKNOWN");
  const years = object(object(dim.timeperiod_y).category),
    labels = object(years.label);
  const rows = Array.from({ length: count }, (_, i) => {
    let n = i;
    const c: Record<string, string> = {};
    for (let d = ids.length - 1; d >= 0; d--) {
      c[ids[d]] = members[d][n % members[d].length];
      n = Math.floor(n / members[d].length);
    }
    const raw = (values as Record<string, unknown>)[String(i)] ?? null;
    const flag =
      typeof root.status === "string"
        ? root.status
        : root.status
          ? (root.status as Record<string, unknown>)[String(i)]
          : undefined;
    if (flag !== undefined && !["", ".", "..", "..."].includes(String(flag)))
      throw Error("STATUS_UNKNOWN");
    let value: string | null = null;
    if (raw !== null) {
      if (
        typeof raw !== "string" ||
        (flag && flag !== "") ||
        !/^(0|[1-9]\d*)(\.\d{1,2})?$/.test(raw) ||
        Number(raw) > 1e9 ||
        (c.contentscode !== "rik_1000" && !Number.isInteger(Number(raw)))
      )
        throw Error("VALUE_INVALID");
      value = raw;
    }
    const metric = safetyMetrics.find(
      (m) =>
        m.scope === scope &&
        m.sourceCode ===
          (scope === "crime" ? c.rikokset_74_20211209 : c.contentscode),
    );
    if (!metric) throw Error("SCHEMA_CHANGED");
    const normalized =
      metric.code + (c.contentscode === "rikokset_lkm" ? "-count" : "");
    const preliminary = String(labels[c.timeperiod_y]).includes("*");
    return {
      period: c.timeperiod_y,
      coordinate: canonical(
        Object.entries({
          ...c,
          [area]: c[safetyClassification(scope)],
          [measure]: normalized,
        }).sort(([a], [b]) => a.localeCompare(b)),
      ),
      value,
      status:
        value === null
          ? flag === "..."
            ? "suppressed"
            : "missing"
          : preliminary
            ? "preliminary"
            : "observed",
    };
  }).sort((a, b) => a.coordinate.localeCompare(b.coordinate));
  const updated = new Date(String(root.updated));
  if (
    !Number.isFinite(updated.getTime()) ||
    updated.getTime() > Date.now() + 86400000
  )
    throw Error("REVISION_INVALID");
  return {
    rows,
    updated,
    semantic: {
      scope,
      definitionVersion: 1,
      classification: safetyClassification(scope),
      periods: expected.timeperiod_y,
      dimensions: root.dimension,
      note: root.note ?? [],
      source: safetySource(scope),
      coverage: expected[safetyClassification(scope)],
      geographyPolicy: "source-boundaries; never impute missing municipalities",
    },
  };
}
export async function prepareSafety(
  read: (query?: unknown) => Promise<unknown>,
  scope: SafetyScope,
) {
  const plan = safetyPlan(await read(), scope);
  return decodeSafety(await read(plan.query), scope, plan.expected);
}
