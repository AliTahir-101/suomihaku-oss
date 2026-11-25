import { getTranslator, serverLocale } from "@/lib/i18n-server";
import { weatherMetrics, weatherCell } from "@/lib/weather/comparison";
import type { WeatherComparisonData } from "@/lib/weather/read-comparison";
import places from "@/lib/weather/places-2026.json" with { type: "json" };
export async function WeatherComparisonRows({
  codes,
  year,
  measures,
  data,
}: {
  codes: string[];
  year: string;
  measures: string[];
  data: WeatherComparisonData;
}) {
  const tr = await getTranslator(),
    locale = await serverLocale();
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const changeNumber = new Intl.NumberFormat(locale, {
    maximumSignificantDigits: 2,
  });
  return (
    <>
      {weatherMetrics
        .filter((m) => measures.includes(m.code))
        .map((metric) => (
          <tr key={metric.code} data-weather-measure={metric.code}>
            <th scope="row">
              {tr(metric.label)}
              <small>
                {data ? `${data.window.start} – ${data.window.end}` : year}
                {" · "}
                {metric.unit === "days" ? tr("Days") : metric.unit}
              </small>
            </th>
            {codes.map((code) => {
              const region = places.find((p) => p.code === code)?.name;
              const row = data?.rows.find(
                  (r) => r.region === region && r.period === year,
                ),
                prior = data?.rows.find(
                  (r) =>
                    r.region === region &&
                    r.period === String(Number(year) - 1),
                );
              const cell = weatherCell(
                metric,
                row,
                prior,
                data?.window.days ?? 0,
                data?.window.previousDays ?? 0,
              );
              return (
                <td key={code}>
                  <strong>
                    {cell.value === null
                      ? tr("Unavailable")
                      : number.format(cell.value) +
                        " " +
                        (metric.unit === "days" ? tr("Days") : metric.unit)}
                  </strong>
                  {cell.value !== null && !cell.complete && (
                    <small>
                      {tr("Incomplete")}{" "}
                      {tr("{count}/{total} reporting days", {
                        count: cell.count,
                        total: data?.window.days ?? 0,
                      })}
                    </small>
                  )}
                  <small
                    className={`comparison-change ${cell.delta === null || cell.delta === 0 ? "unchanged" : cell.delta > 0 ? "increase" : "decrease"}`}
                  >
                    {cell.delta === null ? (
                      tr("Annual change unavailable")
                    ) : (
                      <>
                        <span aria-hidden="true">
                          {cell.delta > 0 ? "↗" : cell.delta < 0 ? "↘" : "→"}
                        </span>{" "}
                        {cell.delta > 0 ? "+" : ""}
                        {changeNumber.format(cell.delta)}{" "}
                        {metric.unit === "days" ? tr("Days") : metric.unit}
                        {" · "}
                        {tr("Compared with {year}", {
                          year: String(Number(year) - 1),
                        })}
                      </>
                    )}
                  </small>
                  <details className="weather-cell-details">
                    <summary>{tr("Station and coverage")}</summary>
                    <small>
                      {row
                        ? row.name
                        : tr("No matching station in the published history")}
                    </small>
                    {data && (
                      <small>
                        {tr("{count}/{total} reporting days", {
                          count: cell.count,
                          total: data.window.days,
                        })}
                        {!cell.complete ? " · " + tr("Incomplete") : ""}
                      </small>
                    )}
                    {data && (
                      <small>
                        {tr("Previous period: {start} to {end}", {
                          start: data.window.previousStart,
                          end: data.window.previousEnd,
                        })}
                        {" · "}
                        {tr("{count}/{total} reporting days", {
                          count: prior?.[metric.count] ?? 0,
                          total: data.window.previousDays,
                        })}
                      </small>
                    )}
                    {metric.value === "rain" && !!row?.traceDays && (
                      <small>
                        {tr(
                          "Includes trace precipitation; total is a lower bound.",
                        )}
                      </small>
                    )}
                  </details>
                </td>
              );
            })}
          </tr>
        ))}
    </>
  );
}
