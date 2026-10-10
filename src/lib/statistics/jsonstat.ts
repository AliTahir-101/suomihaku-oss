import { isAgeMeasure } from "./indicators";
import { area, measure, time, object, strings } from "./catalogue";
export function orderedIndex(input: unknown): string[] {
  if (Array.isArray(input)) {
    const values = strings(input);
    if (new Set(values).size !== values.length)
      throw new Error("INDEX_INVALID");
    return values;
  }
  const entries = Object.entries(object(input)).sort(
    (a, b) => Number(a[1]) - Number(b[1]),
  );
  if (entries.some(([, n], i) => n !== i)) throw new Error("INDEX_INVALID");
  return entries.map(([key]) => key);
}
export function decode(
  input: unknown,
  years: string[],
  areas: string[] = ["SSS"],
  measures: string[] = ["vaerak-vaesto"],
) {
  const root = object(input),
    ids = strings(root.id),
    sizes = root.size;
  if (
    root.class !== "dataset" ||
    root.version !== "2.0" ||
    ids.length !== 3 ||
    new Set(ids).size !== 3 ||
    ![area, measure, time].every((id) => ids.includes(id)) ||
    !Array.isArray(sizes) ||
    sizes.length !== 3
  )
    throw new Error("SCHEMA_CHANGED");
  const dimensions = object(root.dimension);
  if (Object.keys(dimensions).length !== 3) throw new Error("SCHEMA_CHANGED");
  const categories = ids.map((id) => object(object(dimensions[id]).category));
  const members = categories.map((c) => orderedIndex(c.index));
  const expected: Record<string, string[]> = {
    [area]: areas,
    [measure]: measures,
    [time]: years,
  };
  ids.forEach((id, i) => {
    if (
      sizes[i] !== members[i].length ||
      [...members[i]].sort().join("|") !== [...expected[id]].sort().join("|")
    )
      throw new Error("COORDINATE_MISMATCH");
  });
  for (const code of measures) {
    const unit = object(object(categories[ids.indexOf(measure)].unit)[code]);
    if (
      unit.base !== (isAgeMeasure(code) ? "per cent" : "number") ||
      unit.decimals !== (isAgeMeasure(code) ? 1 : 0)
    )
      throw Error("UNIT_CHANGED");
  }
  const count = members.reduce((n, v) => n * v.length, 1);
  if (count > 30900) throw Error("CELL_COUNT");
  const values = root.value;
  if (!Array.isArray(values) && (!values || typeof values !== "object"))
    throw new Error("VALUES_INVALID");
  if (Array.isArray(values) && values.length !== count)
    throw new Error("CELL_COUNT");
  const valueMap = values as Record<string, unknown>;
  if (
    Object.keys(valueMap).some(
      (k) => !/^\d+$/.test(k) || String(Number(k)) !== k || Number(k) >= count,
    )
  )
    throw new Error("CELL_COUNT");
  const status = root.status;
  if (Array.isArray(status) && status.length !== count)
    throw new Error("STATUS_UNKNOWN");
  if (
    status !== undefined &&
    typeof status !== "string" &&
    (!status || typeof status !== "object")
  )
    throw new Error("STATUS_UNKNOWN");
  if (
    status &&
    typeof status === "object" &&
    Object.keys(status).some(
      (k) => !/^\d+$/.test(k) || String(Number(k)) !== k || Number(k) >= count,
    )
  )
    throw new Error("STATUS_UNKNOWN");
  const rows = Array.from({ length: count }, (_, offset) => {
    let remainder = offset;
    const coordinate: Record<string, string> = {};
    for (let i = ids.length - 1; i >= 0; i--) {
      coordinate[ids[i]] = members[i][remainder % members[i].length];
      remainder = Math.floor(remainder / members[i].length);
    }
    const value = valueMap[String(offset)] ?? null;
    const flag =
      typeof status === "string"
        ? status
        : status
          ? (status as Record<string, unknown>)[String(offset)]
          : undefined;
    if (flag !== undefined && flag !== "" && flag !== ".")
      throw new Error("STATUS_UNKNOWN");
    let normalized: string | null = null;
    if (value !== null) {
      const percent = isAgeMeasure(coordinate[measure]);
      // Percentages must arrive as preserved decimal tokens, never parsed floats.
      if (
        flag === "." ||
        (percent && typeof value !== "string") ||
        (!percent && typeof value !== "number" && typeof value !== "string")
      )
        throw Error("VALUE_INVALID");
      const token = String(value);
      if (
        !(percent ? /^(?:0|[1-9]\d*)(?:\.\d)?$/ : /^(?:0|[1-9]\d*)$/).test(
          token,
        )
      )
        throw Error("VALUE_INVALID");
      const numeric = Number(token);
      if (percent ? numeric > 100 : !Number.isSafeInteger(numeric))
        throw Error("VALUE_INVALID");
      normalized = percent
        ? token.includes(".")
          ? token
          : token + ".0"
        : token;
    }
    return {
      period: coordinate[time],
      coordinate: JSON.stringify(
        Object.entries(coordinate).sort(([a], [b]) => a.localeCompare(b)),
      ),
      value: normalized,
      status: value === null ? "missing" : "observed",
    };
  }).sort((a, b) => a.period.localeCompare(b.period));
  const updated =
    typeof root.updated === "string" ? new Date(root.updated) : null;
  if (!updated || !Number.isFinite(updated.getTime()))
    throw new Error("REVISION_INVALID");
  // Immutable source metadata is stored as data, never rendered as HTML.
  const semantic = {
    dimensions: root.dimension,
    note: root.note ?? [],
    source: root.source ?? "",
    label: root.label ?? "",
    extension: root.extension ?? {},
    requestedLanguage: "en",
    classification: area,
    definitionVersion: 1,
  };
  return { rows, semantic, updated };
}
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value && typeof value === "object")
    return (
      "{" +
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => JSON.stringify(k) + ":" + canonical(v))
        .join(",") +
      "}"
    );
  return JSON.stringify(value) ?? "null";
}
