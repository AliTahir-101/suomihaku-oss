"use client";
import { useTranslation, useLocale } from "@/components/language-provider";

import { useState } from "react";
import { ChartTooltip } from "./chart-tooltip";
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
  const x = (i: number) =>
    44 + (i * 480) / Math.max(1, snapshot.years.length - 1);
  const y = (v: number) => 160 - ((v - low) / (high - low)) * 125;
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
      <ChartTooltip
        describe={(year) => ({
          name,
          year,
          metric: tr("Share of residents"),
          value: series
            .map(
              (s) =>
                s.label +
                ": " +
                format(s.values[snapshot.years.indexOf(year)], digits),
            )
            .join(" · "),
        })}
      >
        <svg
          className="population-chart"
          viewBox="0 0 560 195"
          role="group"
          aria-label={tr("Compare group shares over time")}
        >
          {[low, (low + high) / 2, high].map((v) => (
            <g key={v}>
              <line
                className="chart-grid"
                x1="44"
                x2="524"
                y1={y(v)}
                y2={y(v)}
              />
              <text x="38" y={y(v) + 4} textAnchor="end">
                {v}%
              </text>
            </g>
          ))}
          {series.map((s, index) => {
            let path = "",
              connected = false;
            for (let i = 0; i < s.values.length; i++) {
              const v = s.values[i];
              if (v === null) {
                connected = false;
                continue;
              }
              path += (connected ? "L" : "M") + x(i) + "," + y(v);
              connected = true;
            }
            return (
              <g
                key={s.code}
                style={{ color: `var(--demographic-${index + 1})` }}
              >
                <path
                  d={path}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeDasharray={patterns[index]}
                />
                {s.values.map((v, i) =>
                  v === null ? null : (
                    <circle
                      key={snapshot.years[i]}
                      cx={x(i)}
                      cy={y(v)}
                      r="3"
                      fill="currentColor"
                    />
                  ),
                )}
              </g>
            );
          })}
          {snapshot.years.map((year, i) => (
            <g key={year}>
              <rect
                className="comparison-year"
                x={x(i) - 14}
                y="30"
                width="28"
                height="135"
                fill="transparent"
                data-point={year}
                tabIndex={0}
                role="img"
                aria-label={
                  year +
                  ": " +
                  series
                    .map((s) => s.label + " " + format(s.values[i], digits))
                    .join(", ")
                }
              />
              <text x={x(i)} y="184" textAnchor="middle">
                {year}
              </text>
            </g>
          ))}
        </svg>
      </ChartTooltip>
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
