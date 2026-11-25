import type { ExportRow } from "@/lib/statistics/comparison-export";
import type { WeatherComparisonData } from "./read-comparison";
import { weatherMetrics, weatherCell } from "./comparison";
import places from "./places-2026.json" with { type: "json" };
export function weatherExport(
  codes: string[],
  names: Record<string, string>,
  year: string,
  measures: string[],
  data: WeatherComparisonData,
): ExportRow[] {
  return codes.flatMap((code) =>
    weatherMetrics
      .filter((m) => measures.includes(m.code))
      .flatMap((metric) => {
        const region = places.find((p) => p.code === code)?.name;
        const current = data?.rows.find(
            (r) => r.region === region && r.period === year,
          ),
          previous = data?.rows.find(
            (r) => r.region === region && r.period === String(Number(year) - 1),
          );
        const cell = weatherCell(
          metric,
          current,
          previous,
          data?.window.days ?? 0,
          data?.window.previousDays ?? 0,
        );
        const base = {
          section: "weather",
          municipality_code: code,
          municipality: names[code] ?? code,
          period: data ? data.window.start + "/" + data.window.end : year,
          unit: metric.unit,
          classification:
            "FMI station municipality label; not a municipality average",
          source: "https://en.ilmatieteenlaitos.fi/open-data",
          source_updated: data?.revision ?? "",
          snapshot: data?.buildId ?? "",
          data_mode: "live",
          note: `Station: ${current?.name ?? "unavailable"} (${current?.stationId ?? ""}); reporting days ${cell.count}/${data?.window.days ?? 0}; previous ${previous?.[metric.count] ?? 0}/${data?.window.previousDays ?? 0} (${data?.window.previousStart ?? ""}/${data?.window.previousEnd ?? ""}). Missing is not zero. Trace precipitation makes the total a lower bound. FMI CC BY 4.0.`,
        };
        return [
          {
            ...base,
            measure: metric.code,
            measure_label: metric.label,
            value: cell.value === null ? null : String(cell.value),
            status:
              cell.value === null
                ? "unavailable"
                : cell.complete
                  ? "observed"
                  : "incomplete",
          },
          {
            ...base,
            measure: metric.code + "-change",
            measure_label: metric.label + " change",
            value: cell.delta === null ? null : String(cell.delta),
            status: cell.delta === null ? "unavailable" : "derived",
          },
        ];
      }),
  );
}
