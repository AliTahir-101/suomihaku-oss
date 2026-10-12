import {
  area,
  measure,
  time,
  object,
  strings,
  municipalityCodes,
} from "./catalogue";
import { orderedIndex, canonical } from "./jsonstat";
import { languageCodes } from "./languages";
import metadata from "../../../tests/fixtures/statfin/languages/metadata.json";
import y2020 from "../../../tests/fixtures/statfin/languages/2020.json";
import y2021 from "../../../tests/fixtures/statfin/languages/2021.json";
import y2022 from "../../../tests/fixtures/statfin/languages/2022.json";
import y2023 from "../../../tests/fixtures/statfin/languages/2023.json";
import y2024 from "../../../tests/fixtures/statfin/languages/2024.json";
import y2025 from "../../../tests/fixtures/statfin/languages/2025.json";
const language = "kieli_15_20180102",
  sex = "sukupuoli_9_20180101";
const fixtures: Record<string, unknown> = {
  "2020": y2020,
  "2021": y2021,
  "2022": y2022,
  "2023": y2023,
  "2024": y2024,
  "2025": y2025,
};
export async function languageFixture(query?: unknown) {
  if (!query) return metadata;
  const entries = object(query).query as Array<{
    code: string;
    selection: { values: string[] };
  }>;
  const year = entries.find((e) => e.code === time)?.selection.values[0];
  if (!year || !fixtures[year]) throw Error("PERIOD_POLICY");
  return fixtures[year];
}
export function languagePlan(input: unknown, all = false) {
  const variables = object(input).variables;
  if (!Array.isArray(variables) || variables.length !== 5)
    throw Error("SCHEMA_CHANGED");
  const entries = variables.map(object);
  if (new Set(entries.map((e) => e.code)).size !== 5)
    throw Error("SCHEMA_CHANGED");
  const values = (code: string) =>
    strings(entries.find((e) => e.code === code)?.values);
  const years = values(time)
    .filter((v) => /^\d{4}$/.test(v) && Number(v) >= 2020)
    .sort();
  if (
    years.length < 6 ||
    years.length > 20 ||
    years.some(
      (y, i) =>
        Number(y) !== 2020 + i || Number(y) >= new Date().getUTCFullYear(),
    )
  )
    throw Error("PERIOD_POLICY");
  const published = values(language);
  if (published.length > 250 || new Set(published).size !== published.length)
    throw Error("SCHEMA_CHANGED");
  const selected = all ? published : languageCodes;
  const expected: Record<string, string[]> = {
    [area]: municipalityCodes,
    [language]: selected,
    [sex]: ["SSS"],
    [measure]: ["vaerak-vaesto"],
  };
  for (const [code, codes] of Object.entries(expected))
    if (!codes.every((c) => values(code).includes(c)))
      throw Error("SCHEMA_CHANGED");
  return {
    years,
    expected,
    query: (year: string) => ({
      query: Object.entries({ ...expected, [time]: [year] }).map(
        ([code, values]) => ({ code, selection: { filter: "item", values } }),
      ),
      response: { format: "json-stat2" },
    }),
  };
}
export function decodeLanguages(
  input: unknown,
  year: string,
  selected: string[] = languageCodes,
) {
  const root = object(input),
    ids = strings(root.id),
    sizes = root.size;
  const expected: Record<string, string[]> = {
    [area]: municipalityCodes,
    [language]: selected,
    [sex]: ["SSS"],
    [measure]: ["vaerak-vaesto"],
    [time]: [year],
  };
  if (
    root.class !== "dataset" ||
    root.version !== "2.0" ||
    ids.length !== 5 ||
    new Set(ids).size !== 5 ||
    !Array.isArray(sizes) ||
    sizes.length !== 5 ||
    ids.some((id) => !expected[id])
  )
    throw Error("SCHEMA_CHANGED");
  const dimensions = object(root.dimension);
  if (Object.keys(dimensions).length !== 5) throw Error("SCHEMA_CHANGED");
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
    object(object(object(dimensions[measure]).category).unit)["vaerak-vaesto"],
  );
  if (unit.base !== "number" || unit.decimals !== 0)
    throw Error("UNIT_CHANGED");
  const count = members.reduce((n, v) => n * v.length, 1);
  if (
    selected.length > 250 ||
    count !== municipalityCodes.length * selected.length
  )
    throw Error("CELL_COUNT");
  const values = root.value;
  if (!Array.isArray(values) || values.length !== count)
    throw Error("CELL_COUNT");
  const status = root.status;
  if (
    status !== undefined &&
    (typeof status !== "object" || !status || Array.isArray(status))
  )
    throw Error("STATUS_UNKNOWN");
  const statuses = (status ?? {}) as Record<string, unknown>;
  if (
    Object.keys(statuses).some(
      (k) => !/^\d+$/.test(k) || String(Number(k)) !== k || Number(k) >= count,
    )
  )
    throw Error("STATUS_UNKNOWN");
  const rows = values.map((value, offset) => {
    const coordinate: Record<string, string> = {};
    let remaining = offset;
    for (let i = 4; i >= 0; i--) {
      coordinate[ids[i]] = members[i][remaining % members[i].length];
      remaining = Math.floor(remaining / members[i].length);
    }
    const flag = statuses[String(offset)];
    if (flag !== undefined && flag !== "" && flag !== "..." && flag !== ".")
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
      languageCode: coordinate[language],
      value: value === null ? null : String(value),
      status:
        value === null
          ? flag === "..."
            ? "suppressed"
            : "missing"
          : "observed",
    };
  });
  const updated =
    typeof root.updated === "string" ? new Date(root.updated) : null;
  if (!updated || !Number.isFinite(updated.getTime()))
    throw Error("REVISION_INVALID");
  return { rows, updated, note: root.note ?? [] };
}
export async function prepareLanguages(
  read: (query?: unknown) => Promise<unknown>,
  all = false,
  consume?: (rows: ReturnType<typeof decodeLanguages>["rows"]) => Promise<void>,
) {
  const meta = await read(),
    spec = languagePlan(meta, all);
  const rows: Array<ReturnType<typeof decodeLanguages>["rows"][number]> = [];
  let updated: Date | undefined, note: unknown;
  for (const year of spec.years) {
    const page = decodeLanguages(
      await read(spec.query(year)),
      year,
      spec.expected[language],
    );
    if (
      updated &&
      (updated.getTime() !== page.updated.getTime() ||
        canonical(note) !== canonical(page.note))
    )
      throw Error("REVISION_INVALID");
    updated = page.updated;
    note = page.note;
    if (consume) await consume(page.rows);
    else rows.push(...page.rows);
  }
  // Recheck metadata after a multi-request capture; never publish a changed classification/window.
  const after = await read();
  if (canonical(meta) !== canonical(after)) throw Error("SCHEMA_CHANGED");
  return {
    rows,
    updated: updated!,
    semantic: {
      table: "11rm",
      definitionVersion: all ? 2 : 1,
      completeClassification: all,
      metadata: meta,
      note,
      language: "en",
      sex: "SSS",
    },
  };
}
