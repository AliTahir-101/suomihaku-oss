import { sqlExamples } from "./sql-examples";
import dictionary from "./data-dictionary.json";
export const allowed = {
  compare_population: { StatisticDataset: ["currentVersionId"], StatisticVersion: ["sourceUpdatedAt", "metadata"], StatisticObservation: ["period", "areaCode", "measureCode", "value", "status"] },
  compare_weather: { WeatherHistoryBuild: ["start", "end", "metadata"], WeatherHistoryStation: ["stationId", "latitude", "longitude", "periods"], WeatherHistoryDay: ["day", "mean", "minimum", "maximum", "rain", "snow"] },
} as const;
// A public classification alone never authorizes a new table or SQL tool.
export function toolDataContext(tool: keyof typeof allowed) {
  if (!Object.hasOwn(allowed, tool)) throw Error("UNSUPPORTED_TOOL");
  return Object.entries(allowed[tool]).map(([name, columns], index) => {
    const table = dictionary.tables[name as keyof typeof dictionary.tables];
    if (table.access !== "public") throw Error("PRIVATE_CONTEXT");
    const fields = table.columns as Record<string, { description: string }>;
    return { table: name, description: table.description, queryExamples: index === 0 ? sqlExamples.filter((example) => example.tool === tool).map((example) => ({ id: example.id, description: example.description, complexity: example.complexity, sql: example.sql, parameters: example.parameters, maxRows: example.maxRows })) : [], columns: Object.fromEntries(columns.map((column: string) => [column, fields[column].description])) };
  });
}
