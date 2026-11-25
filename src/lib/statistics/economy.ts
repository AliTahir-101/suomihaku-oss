import employmentData from "../../../tests/fixtures/statfin/economy/115x-data.json";
import rentData from "../../../tests/fixtures/statfin/economy/15fa-data.json";
import distributionData from "../../../tests/fixtures/statfin/economy/15fc-data.json";
import { object, strings, area, measure } from "./catalogue";
import { orderedIndex, canonical } from "./jsonstat";
import employment from "../../../tests/fixtures/statfin/economy/115x-metadata.json";
import rents from "../../../tests/fixtures/statfin/economy/15fa-metadata.json";
import distributions from "../../../tests/fixtures/statfin/economy/15fc-metadata.json";
export const economyScopes = [
  "employment",
  "rents",
  "rent-distribution",
] as const;
export type EconomyScope = (typeof economyScopes)[number];
export const isEconomy = (v: string): v is EconomyScope =>
  (economyScopes as readonly string[]).includes(v);
export const economyTables = {
  employment: "115x",
  rents: "15fa",
  "rent-distribution": "15fc",
} as const;
export const economyJob = (scope: EconomyScope) =>
  "statfin-" + scope + "-import";
export const economyKey = (scope: EconomyScope, mode: string) =>
  `economy-${scope}-${mode}`;
export const economyMetadata = {
  employment,
  rents,
  "rent-distribution": distributions,
};
export const employmentMeasures = [
  "tyokay-tyollisyysaste",
  "tyokay-tyottomyysaste",
];
export const rentMeasures = [
  "asvu_keskineliovuokra",
  "asvu_keskineliovuokra_lkm",
  "asvu_keskineliovuokra_u",
  "asvu_keskineliovuokra_u_lkm",
];
export function economyPlan(input: unknown, scope: EconomyScope) {
  const vars = object(input).variables;
  if (!Array.isArray(vars)) throw Error("SCHEMA_CHANGED");
  const entries = vars.map(object),
    reference = economyMetadata[scope].variables;
  if (
    entries.length !== reference.length ||
    new Set(entries.map((v) => v.code)).size !== reference.length
  )
    throw Error("SCHEMA_CHANGED");
  const expected: Record<string, string[]> = {};
  for (const ref of reference) {
    const v = entries.find((v) => v.code === ref.code);
    const values = strings(v?.values);
    if (ref.text === "Year" || ref.text === "Quarter") {
      const pattern = scope === "employment" ? /^20\d{2}$/ : /^20\d{2}Q[1-4]$/;
      const start = scope === "employment" ? "2020" : "2025Q1";
      const periods = values
        .filter((v) => pattern.test(v) && v >= start)
        .sort();
      if (
        !periods.length ||
        periods.length > 40 ||
        periods.some((p, i) => {
          const ordinal = (v: string) =>
            scope === "employment"
              ? Number(v)
              : Number(v.slice(0, 4)) * 4 + Number(v.slice(-1));
          const now = new Date();
          const current =
            scope === "employment"
              ? now.getUTCFullYear()
              : now.getUTCFullYear() * 4 +
                Math.floor(now.getUTCMonth() / 3) +
                1;
          return (
            ordinal(p) > current ||
            (i === 0 ? p !== start : ordinal(p) !== ordinal(periods[i - 1]) + 1)
          );
        })
      )
        throw Error("PERIOD_POLICY");
      expected[ref.code] = periods;
      continue;
    }
    // Classification changes require review, even when numeric codes still match.
    // Members are compared as [code, label] pairs sorted by code, so StatFin
    // reordering variables or members in the live response is tolerated while an
    // added, removed, duplicated, renamed or mismatched code or label still fails.
    const members = (codes: string[], labels: string[]) => {
      if (
        codes.length !== labels.length ||
        new Set(codes).size !== codes.length
      )
        throw Error("SCHEMA_CHANGED");
      return canonical(
        codes
          .map((code, i) => [code, labels[i]])
          .sort(([a], [b]) => String(a).localeCompare(String(b))),
      );
    };
    if (
      members(values, strings(v?.valueTexts)) !==
      members(strings(ref.values), strings(ref.valueTexts))
    )
      throw Error("SCHEMA_CHANGED");
    expected[ref.code] =
      ref.text === "Area"
        ? values.filter((c) =>
            scope === "employment"
              ? /^KU\d{3}$/.test(c)
              : /^\d{3}$/.test(c) && c !== "049",
          )
        : ref.text === "Type of funding"
          ? ["1"]
          : ref.text === "Number of rooms"
            ? ["1", "2", "3"]
            : ref.text === "Information"
              ? scope === "employment"
                ? employmentMeasures
                : scope === "rents"
                  ? rentMeasures
                  : values
              : values;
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
export function decodeEconomy(
  input: unknown,
  scope: EconomyScope,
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
  const units = object(object(object(dim[measure]).category).unit);
  for (const code of expected[measure]) {
    const unit = object(units[code]);
    const count = code.endsWith("_lkm");
    const base =
      scope === "employment"
        ? "per cent"
        : count
          ? "number"
          : scope === "rents"
            ? "EUR/square metre"
            : "euros";
    const digits =
      scope === "employment" ? 1 : scope === "rents" && !count ? 2 : 0;
    if (unit.base !== base || unit.decimals !== digits)
      throw Error("UNIT_CHANGED");
  }
  const count = members.reduce((a, b) => a * b.length, 1);
  if (count > 25000) throw Error("CELL_COUNT");
  const values = root.value;
  if (
    !values ||
    typeof values !== "object" ||
    (Array.isArray(values) && values.length !== count)
  )
    throw Error("CELL_COUNT");
  const check = (v: object) => {
    if (
      Object.keys(v).some(
        (k) =>
          !/^\d+$/.test(k) || String(Number(k)) !== k || Number(k) >= count,
      )
    )
      throw Error("CELL_COUNT");
  };
  check(values);
  const status = root.status;
  if (
    status !== undefined &&
    typeof status !== "string" &&
    (!status || typeof status !== "object")
  )
    throw Error("STATUS_UNKNOWN");
  if (status && typeof status === "object") check(status);
  const areaId = ids.find((k) => k.startsWith("alue_"))!,
    timeId = scope === "employment" ? "timeperiod_y" : "timeperiod_q";
  const rows = Array.from({ length: count }, (_, i) => {
    let n = i;
    const c: Record<string, string> = {};
    for (let d = ids.length - 1; d >= 0; d--) {
      c[ids[d]] = members[d][n % members[d].length];
      n = Math.floor(n / members[d].length);
    }
    const v = (values as Record<string, unknown>)[String(i)] ?? null,
      flag =
        typeof status === "string"
          ? status
          : status
            ? (status as Record<string, unknown>)[String(i)]
            : undefined;
    if (flag !== undefined && !["", ".", "..."].includes(String(flag)))
      throw Error("STATUS_UNKNOWN");
    let value: string | null = null;
    if (v !== null) {
      if (flag === "." || flag === "..." || typeof v !== "string")
        throw Error("VALUE_INVALID");
      const decimals = Number(object(units[c[measure]]).decimals);
      if (
        !new RegExp(
          "^(?:0|[1-9]\\d*)(?:\\.\\d{1," + Math.max(1, decimals) + "})?$",
        ).test(v) ||
        (!decimals && v.includes(".")) ||
        !Number.isFinite(Number(v)) ||
        Number(v) > 1e12 ||
        (scope === "employment" && Number(v) > 100)
      )
        throw Error("VALUE_INVALID");
      value = v;
    }
    const normalizedArea =
        scope === "employment" ? c[areaId] : "KU" + c[areaId],
      normalizedMeasure =
        c[measure] +
        (scope === "employment" ? "" : ":rooms-" + c.huoneluku_5_20260101);
    return {
      period: c[timeId],
      coordinate: canonical(
        Object.entries({
          ...c,
          [area]: normalizedArea,
          [measure]: normalizedMeasure,
        }).sort(([a], [b]) => a.localeCompare(b)),
      ),
      value,
      status:
        value === null
          ? flag === "..."
            ? "suppressed"
            : "missing"
          : "observed",
    };
  }).sort((a, b) => a.coordinate.localeCompare(b.coordinate));
  if (scope === "rent-distribution") {
    const groups = new Map<string, Record<string, number>>();
    for (const r of rows) {
      if (r.value === null) continue;
      const c = Object.fromEntries(JSON.parse(r.coordinate));
      const key = c[area] + r.period + c.huoneluku_5_20260101;
      const group = groups.get(key) ?? {};
      group[c[measure].split(":")[0]] = Number(r.value);
      groups.set(key, group);
    }
    for (const g of groups.values())
      if (
        (g.asvu_q1 !== undefined &&
          g.asvu_mediaani !== undefined &&
          g.asvu_q1 > g.asvu_mediaani) ||
        (g.asvu_mediaani !== undefined &&
          g.asvu_q3 !== undefined &&
          g.asvu_mediaani > g.asvu_q3)
      )
        throw Error("VALUES_INVALID");
  }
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
      dimensions: root.dimension,
      note: root.note ?? [],
      source: root.source ?? "",
      classification: areaId,
      periods: expected[timeId],
      definitionVersion: 1,
      scope,
      requestedLanguage: "en",
      geographyPolicy:
        scope === "employment"
          ? "source-2025-boundaries"
          : "individual-municipalities-only",
      excludedCombinedArea: "049 Espoo-Kauniainen",
    },
  };
}
export async function prepareEconomy(
  read: (query?: unknown) => Promise<unknown>,
  scope: EconomyScope,
) {
  const p = economyPlan(await read(), scope);
  return decodeEconomy(await read(p.query), scope, p.expected);
}

export const economyFixture =
  (scope: EconomyScope) =>
  async (query?: unknown): Promise<unknown> =>
    query
      ? {
          employment: employmentData,
          rents: rentData,
          "rent-distribution": distributionData,
        }[scope]
      : economyMetadata[scope];
