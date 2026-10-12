import map from "./municipalities-2026.json";
import { demographicLayers } from "./demographics";
import { namedLanguages } from "./languages";
const areas = new Set(["SSS", ...map.areas.map((a) => a.code)]);
const measures = new Set([
  "growth",
  "population",
  ...demographicLayers.map((l) => l.id),
  ...namedLanguages.map((l) => "named:" + l.code),
]);
/** URL values select only published options; arbitrary values never reach readers. */
export function statisticsFilters(
  query: { get(key: string): string | null },
  years: string[],
  languageCatalogue: ReadonlyArray<{ code: string }> = namedLanguages,
) {
  const code = query.get("municipality") ?? "";
  const metric = query.get("measure") ?? "";
  const year = query.get("year") ?? "";
  return {
    code: areas.has(code) ? code : "KU091",
    metric:
      measures.has(metric) ||
      languageCatalogue.some((l) => metric === "named:" + l.code)
        ? metric
        : "growth",
    year: years.includes(year) ? year : years.at(-1)!,
  };
}
