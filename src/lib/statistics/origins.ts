import { object, strings, area, measure, time } from "./catalogue";
import { orderedIndex, canonical } from "./jsonstat";
import arrivals from "../../../tests/fixtures/statfin/origins/arrivals-metadata.json";
import regions from "../../../tests/fixtures/statfin/origins/birth-regions-metadata.json";
import municipalities from "../../../tests/fixtures/statfin/origins/birth-municipalities-metadata.json";
export const originScopes = [
  "arrivals",
  "birth-regions",
  "birth-municipalities",
] as const;
export type OriginScope = (typeof originScopes)[number];
export const isOrigin = (v: string): v is OriginScope =>
  (originScopes as readonly string[]).includes(v);
export const country = "valtio_19_20190101",
  ageDimension = "ikaryhma_10_20180101";
export const originTables = {
  arrivals: "11a9",
  "birth-regions": "11rp",
  "birth-municipalities": "11rq",
} as const;
export const originMetadata = {
  arrivals,
  "birth-regions": regions,
  "birth-municipalities": municipalities,
};
export const originYears = ["2020", "2021", "2022", "2023", "2024", "2025"];
export const originKey = (scope: OriginScope, year: string, mode: string) =>
  `origins-${scope}-${year}-${mode}`;
export const originJob = (scope: OriginScope) => "statfin-origins-" + scope;
const aggregateCodes = new Set([
  "SSS",
  "ULK",
  "EUR",
  "AFR",
  "AME",
  "AAS",
  "OSE",
  "X",
]);
export function originMembers(scope: OriginScope, code: string) {
  const v = originMetadata[scope].variables.find((v) => v.code === code);
  return v
    ? v.values.map((value, i) => ({ code: value, label: v.valueTexts[i] }))
    : [];
}
// Reviewed against captured classification: no newly introduced category is ranked implicitly.
export function rankedCountries(scope: OriginScope) {
  return originMembers(scope, country).filter(
    (v) => !aggregateCodes.has(v.code),
  );
}
export function originPlan(input: unknown, scope: OriginScope, year: string) {
  if (!originYears.includes(year)) throw Error("PERIOD_POLICY");
  const variables = object(input).variables;
  if (!Array.isArray(variables)) throw Error("SCHEMA_CHANGED");
  const entries = variables.map(object),
    reference = originMetadata[scope].variables;
  if (
    entries.length !== reference.length ||
    new Set(entries.map((e) => e.code)).size !== reference.length
  )
    throw Error("SCHEMA_CHANGED");
  const expected: Record<string, string[]> = {};
  for (const ref of reference) {
    const v = entries.find((v) => v.code === ref.code);
    const values = strings(v?.values);
    if (ref.code === time) {
      if (!values.includes(year)) throw Error("PERIOD_POLICY");
      expected[ref.code] = [year];
      continue;
    }
    if (
      canonical(values) !== canonical(ref.values) ||
      canonical(v?.valueTexts) !== canonical(ref.valueTexts)
    )
      throw Error("SCHEMA_CHANGED");
    expected[ref.code] =
      ref.code === "sukupuoli_9_20180101"
        ? ["SSS"]
        : ref.code === measure
          ? [scope === "arrivals" ? "muutl-vm41" : "vaerak-vaesto"]
          : ref.code === area
            ? values.filter((v) => !["MA1", "MA2"].includes(v))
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
export function decodeOrigins(
  input: unknown,
  scope: OriginScope,
  year: string,
) {
  const expected = originPlan(originMetadata[scope], scope, year).expected,
    root = object(input),
    ids = strings(root.id),
    sizes = root.size;
  if (
    root.class !== "dataset" ||
    root.version !== "2.0" ||
    ids.length !== Object.keys(expected).length ||
    new Set(ids).size !== ids.length ||
    !Array.isArray(sizes) ||
    sizes.length !== ids.length ||
    ids.some((id) => !expected[id])
  )
    throw Error("SCHEMA_CHANGED");
  const dimensions = object(root.dimension);
  const members = ids.map((id, i) => {
    const values = orderedIndex(object(object(dimensions[id]).category).index);
    if (
      values.length !== sizes[i] ||
      canonical([...values].sort()) !== canonical([...expected[id]].sort())
    )
      throw Error("COORDINATE_MISMATCH");
    return values;
  });
  const unit = object(
    object(object(object(dimensions[measure]).category).unit)[
      expected[measure][0]
    ],
  );
  if (unit.base !== "number" || unit.decimals !== 0)
    throw Error("UNIT_CHANGED");
  const count = members.reduce((n, v) => n * v.length, 1),
    values = root.value;
  if (count > 100000 || !Array.isArray(values) || values.length !== count)
    throw Error("CELL_COUNT");
  const flags = root.status === undefined ? {} : object(root.status);
  if (
    Object.keys(flags).some(
      (k) => !/^\d+$/.test(k) || String(Number(k)) !== k || Number(k) >= count,
    )
  )
    throw Error("STATUS_UNKNOWN");
  const rows = values.map((value, offset) => {
    const coordinate: Record<string, string> = {};
    let rest = offset;
    for (let i = ids.length - 1; i >= 0; i--) {
      coordinate[ids[i]] = members[i][rest % members[i].length];
      rest = Math.floor(rest / members[i].length);
    }
    const flag = flags[String(offset)];
    if (flag !== undefined && !["", ".", "..."].includes(String(flag)))
      throw Error("STATUS_UNKNOWN");
    if (
      value !== null &&
      ((flag !== undefined && flag !== "") ||
        !["number", "string"].includes(typeof value) ||
        !/^(0|[1-9]\d*)$/.test(String(value)) ||
        !Number.isSafeInteger(Number(value)))
    )
      throw Error("VALUE_INVALID");
    return {
      coordinate: canonical(
        Object.entries(coordinate).sort(([a], [b]) => a.localeCompare(b)),
      ),
      period: year,
      countryCode: coordinate[country],
      ageCode: coordinate[ageDimension] ?? "SSS",
      value: value === null ? null : String(value),
      status:
        value === null
          ? flag === "..."
            ? "suppressed"
            : "missing"
          : "observed",
    };
  });
  const countryCodes = new Set([
    ...rankedCountries(scope).map((c) => c.code),
    "X",
  ]);
  const totals = new Map<
    string,
    { total: number | null; sum: number; complete: boolean }
  >();
  for (const row of rows) {
    const coordinates = Object.fromEntries(
      JSON.parse(row.coordinate),
    ) as Record<string, string>;
    const key = coordinates[area] + "|" + row.ageCode;
    const group = totals.get(key) ?? { total: null, sum: 0, complete: true };
    if (row.countryCode === "SSS")
      group.total = row.value === null ? null : Number(row.value);
    if (countryCodes.has(row.countryCode)) {
      if (row.value === null) group.complete = false;
      else group.sum += Number(row.value);
    }
    totals.set(key, group);
  }
  for (const group of totals.values())
    if (group.complete && group.total !== null && group.sum !== group.total)
      throw Error("GROUP_TOTAL_INVALID");
  const updated = new Date(
    typeof root.updated === "string" ? root.updated : "",
  );
  if (!Number.isFinite(updated.getTime())) throw Error("REVISION_INVALID");
  return {
    rows,
    updated,
    semantic: {
      table: originTables[scope],
      definitionVersion: 1,
      metadata: originMetadata[scope],
      note: root.note ?? [],
      year,
      sex: "SSS",
      geographyVersion: "2026",
    },
  };
}
export async function prepareOrigins(
  read: (query?: unknown) => Promise<unknown>,
  scope: OriginScope,
  year: string,
) {
  const before = await read(),
    spec = originPlan(before, scope, year),
    decoded = decodeOrigins(await read(spec.query), scope, year);
  if (canonical(before) !== canonical(await read()))
    throw Error("SCHEMA_CHANGED");
  return decoded;
}
