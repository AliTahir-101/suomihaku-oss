"use client";
import { useTranslation, useLocale } from "@/components/language-provider";

import { useState } from "react";
import { SeriesChart } from "./series-chart";
import {
  demographicShare,
  type DemographicSnapshot,
} from "@/lib/statistics/demographics";

const patterns = ["", "8 4", "2 4", "10 3 2 3"];
export function CompareShares({
  snapshot,
  area,
  name,
  items,
  digits,
}: {
  snapshot: DemographicSnapshot;
  area: string;
  name: string;
  items: readonly { code: string; label: string }[];
  digits: number;
}) {
  const tr = useTranslation();
  const uiLocale = useLocale();
  const format = (value: number | null, digits: number) =>
    value === null
      ? tr("Unavailable")
      : value.toLocaleString(uiLocale, {
          minimumFractionDigits: digits,
          maximumFractionDigits: digits,
        }) + "%";

  const [focused, setFocused] = useState(false);
  const series = items.map((item) => ({
    ...item,
    values: snapshot.years.map((year) =>
      demographicShare(snapshot, area, year, item.code),
    ),
  }));
  const values = series.flatMap((s) =>
    s.values.filter((v): v is number => v !== null),
  );
  const low =
    focused && values.length
      ? Math.max(0, Math.floor(Math.min(...values) - 1))
      : 0;
  const high =
    focused && values.length
      ? Math.min(100, Math.max(low + 1, Math.ceil(Math.max(...values) + 1)))
      : 100;
  return (
    <div className="comparison-trends">
      <h3>{tr("How is the community changing?")}</h3>
      <p className="chart-description">
        {name} {tr("· Share of residents (%) ·")} {snapshot.years[0]}–
        {snapshot.years.at(-1)}{" "}
        {tr(
          ". Compare changes in share, not changes in the number of people. Missing values remain gaps.",
        )}
      </p>
      <label>
        <input
          type="checkbox"
          checked={focused}
          onChange={(e) => setFocused(e.target.checked)}
        />{" "}
        {tr("Focus the scale on these values")}
      </label>
      <p className="chart-description">
        {tr("Scale:")} {low}
        {tr("% to")} {high}%
        {focused ? tr(" (focused range)") : tr(" (full percentage range)")}.
      </p>
      <ul className="comparison-legend" aria-label={tr("Line key")}>
        {series.map((s, i) => (
          <li key={s.code}>
            <svg width="32" height="12" aria-hidden="true">
              <line
                x1="0"
                x2="32"
                y1="6"
                y2="6"
                stroke={`var(--demographic-${i + 1})`}
                strokeWidth="3"
                strokeDasharray={patterns[i]}
              />
            </svg>
            {s.label}
          </li>
        ))}
      </ul>
      <SeriesChart
        label={tr("Compare group shares over time")}
        periods={snapshot.years}
        series={series.map((s) => ({ name: s.label, values: s.values }))}
        percent
        digits={digits}
        minimum={low}
        maximum={high}
      />
      <details>
        <summary>{tr("Compare groups: exact yearly values")}</summary>
        <div className="comparison-table">
          <table>
            <caption>
              {name} {tr("· Share of residents (%)")}
            </caption>
            <thead>
              <tr>
                <th scope="col">{tr("Year")}</th>
                {series.map((s) => (
                  <th key={s.code} scope="col">
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {snapshot.years.map((year, i) => (
                <tr key={year}>
                  <th scope="row">{year}</th>
                  {series.map((s) => (
                    <td key={s.code}>{format(s.values[i], digits)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
