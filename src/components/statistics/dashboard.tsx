"use client";
import { SearchableSelect } from "@/components/searchable-select";

import { useState } from "react";
import { ChartTooltip } from "./chart-tooltip";
import { MapHover } from "./map-hover";
import { NamedLanguages } from "./named-languages";
import {
  namedLanguages,
  languageShare,
  languageCell,
  type LanguageSnapshot,
} from "@/lib/statistics/languages";
import { DemographicProfiles } from "./demographic-profiles";
import {
  demographicLayers,
  demographicShare,
  shareBand,
  type DemographicSnapshot,
} from "@/lib/statistics/demographics";
import map from "@/lib/statistics/municipalities-2026.json";
import {
  change,
  growthBand,
  growthLabels,
  periodRows,
  type PopulationSnapshot,
} from "@/lib/statistics/dashboard";
const count = (v: string | null | undefined) =>
  v == null
    ? "Unavailable"
    : Number(v).toLocaleString("en-GB", { maximumFractionDigits: 0 });
const percent = (v: number | null | undefined) =>
  v == null ? "Unavailable" : (v > 0 ? "+" : "") + v.toFixed(2) + "%";
export function StatisticsDashboard({
  snapshot,
  age,
  language,
  languages,
}: {
  snapshot: PopulationSnapshot;
  age: DemographicSnapshot | null;
  language: DemographicSnapshot | null;
  languages: LanguageSnapshot | null;
}) {
  const [code, setCode] = useState("KU091"),
    [metric, setMetric] = useState("growth"),
    [year, setYear] = useState(
      snapshot.rows
        .map((r) => r.period)
        .sort()
        .at(-1)!,
    );
  const years = [...new Set(snapshot.rows.map((r) => r.period))].sort();
  const areas = [...map.areas].sort((a, b) =>
    a.name.localeCompare(b.name, "en"),
  );
  const name =
    code === "SSS"
      ? "Finland"
      : (areas.find((a) => a.code === code)?.name ?? code);
  const series = periodRows(snapshot.rows, code),
    current = series.find((r) => r.period === year),
    previous = series.find((r) => r.period === String(Number(year) - 1)),
    delta = change(current?.value, previous?.value);
  const indexed = new Map(
    snapshot.rows.map((r) => [r.areaCode + ":" + r.period, r.value]),
  );
  const areaGrowth = (id: string) =>
    change(
      indexed.get(id + ":" + year),
      indexed.get(id + ":" + String(Number(year) - 1)),
    )?.percent ?? null;
  const detailed = namedLanguages.find((l) => "named:" + l.code === metric);
  const layer = detailed
    ? {
        id: metric,
        kind: "language" as const,
        code: detailed.code,
        label: detailed.label + " mother tongue (% of residents)",
        thresholds: [1, 5, 10],
      }
    : demographicLayers.find((l) => l.id === metric);
  const layerSnapshot = layer?.kind === "age" ? age : language;
  const areaShare = (id: string) =>
    detailed
      ? languageShare(languages, id, year, detailed.code)
      : layer
        ? demographicShare(layerSnapshot, id, year, layer.code)
        : null;
  const shareText = (id: string) => {
    if (
      detailed &&
      languageCell(languages, id, year, detailed.code)[1] === "suppressed"
    )
      return "Withheld";
    const v = areaShare(id);
    return v === null
      ? "Unavailable"
      : v.toFixed(layer?.kind === "age" ? 1 : 2) + "%";
  };
  const mapFill = (id: string) => {
    if (layer) {
      const band = shareBand(areaShare(id), layer.thresholds);
      return band === 0 ? "var(--growth-0)" : "var(--population-" + band + ")";
    }
    if (metric === "growth")
      return "var(--growth-" + growthBand(areaGrowth(id)) + ")";
    const raw = indexed.get(id + ":" + year);
    if (raw == null) return "var(--growth-0)";
    const v = Number(raw);
    return (
      "var(--population-" +
      (v < 5000 ? 1 : v < 20000 ? 2 : v < 100000 ? 3 : 4) +
      ")"
    );
  };
  const max = Math.max(1, ...series.map((r) => Number(r.value ?? 0)));
  const chartX = (i: number) => 65 + (i * 475) / Math.max(1, series.length - 1),
    chartY = (v: string) => 195 - (Number(v) / max) * 155;
  const segments: string[] = [];
  let segment = "";
  series.forEach((r, i) => {
    if (r.value === null) {
      if (segment) segments.push(segment);
      segment = "";
    } else
      segment += (segment ? " L" : "M") + chartX(i) + "," + chartY(r.value);
  });
  if (segment) segments.push(segment);
  return (
    <div className="statistics-dashboard">
      <div className="statistics-toolbar">
        <label>
          Municipality
          <SearchableSelect
            aria-label="Municipality"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          >
            <option value="SSS">Finland · national total</option>
            {areas.map((a) => (
              <option key={a.code} value={a.code}>
                {a.name}
              </option>
            ))}
          </SearchableSelect>
        </label>
        <label>
          Reference year
          <SearchableSelect
            aria-label="Reference year"
            value={year}
            onChange={(e) => setYear(e.target.value)}
          >
            {years.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </SearchableSelect>
        </label>
        <label>
          Map measure
          <SearchableSelect
            aria-label="Map measure"
            value={metric}
            onChange={(e) => setMetric(e.target.value)}
          >
            <option value="growth">Annual population growth</option>
            <option value="population">Population count</option>
            <optgroup label="Named mother tongues (table 11rm)">
              {namedLanguages.map((l) => (
                <option
                  key={l.code}
                  value={"named:" + l.code}
                  disabled={!languages}
                >
                  {l.label} mother tongue
                </option>
              ))}
            </optgroup>
            {demographicLayers.map((l) => (
              <option
                key={l.id}
                value={l.id}
                disabled={!(l.kind === "age" ? age : language)}
              >
                {l.label}
              </option>
            ))}
          </SearchableSelect>
        </label>
      </div>
      {snapshot.sourceMode === "fixture" && (
        <p className="fixture-notice">
          Local preview · captured official data, not an automatically refreshed
          live feed.
        </p>
      )}
      <div className="statistics-grid">
        <section
          className="statistics-card map-card"
          aria-label="Municipality map"
        >
          <div className="chart-heading">
            <div>
              <p className="eyebrow">EXPLORE THE MAP</p>
              <h2>Get to know your corner of Finland.</h2>
            </div>
            <span>{year}</span>
          </div>
          <p className="chart-description">
            {layer
              ? layer.label +
                ". Shares of the resident population on 31 December."
              : metric === "growth"
                ? "Annual change, compared with the previous year."
                : "Residents on 31 December. Colour groups show counts, not density."}{" "}
            Select an area or use the municipality list above.
          </p>
          <p className="map-selection-summary" role="status">
            <strong>
              {layer?.label ??
                (metric === "growth"
                  ? "Annual population growth"
                  : "Population count")}
            </strong>
            <span>
              {name} · {year}:{" "}
              {layer
                ? shareText(code)
                : metric === "growth"
                  ? percent(delta?.percent)
                  : count(current?.value) + " residents"}
            </span>
          </p>
          <MapHover
            describe={(id) => ({
              name: areas.find((a) => a.code === id)?.name ?? id,
              year,
              metric:
                layer?.label ??
                (metric === "growth"
                  ? "Annual population growth"
                  : "Population"),
              value: layer
                ? shareText(id)
                : metric === "growth"
                  ? percent(areaGrowth(id))
                  : count(indexed.get(id + ":" + year)),
            })}
          >
            <svg
              className="finland-map"
              viewBox={"-5 -5 " + (map.width + 10) + " 770"}
              role="img"
              aria-label="Finland municipalities. Use the municipality selector and data table for accessible values."
            >
              {map.areas.map((a) => (
                <path
                  key={a.code}
                  data-area={a.code}
                  d={a.path}
                  fill={mapFill(a.code)}
                  fillRule="evenodd"
                  className={
                    a.code === code ? "municipality selected" : "municipality"
                  }
                  onClick={() => setCode(a.code)}
                ></path>
              ))}
            </svg>
          </MapHover>
          <ul className="map-legend" aria-label="Map colour legend">
            {(layer
              ? [
                  detailed ? "Withheld / unavailable" : "Unavailable",
                  "Under " + layer.thresholds[0] + "%",
                  ...layer.thresholds
                    .slice(0, -1)
                    .map(
                      (t, i) =>
                        t + "% to under " + layer.thresholds[i + 1] + "%",
                    ),
                  layer.thresholds.at(-1) + "% or more",
                ]
              : metric === "growth"
                ? growthLabels
                : [
                    "Unavailable",
                    "Under 5,000",
                    "5,000–19,999",
                    "20,000–99,999",
                    "100,000 or more",
                  ]
            ).map((label, i) => (
              <li key={label}>
                <span
                  style={{
                    background:
                      i === 0
                        ? "var(--growth-0)"
                        : "var(--" +
                          (metric === "growth" ? "growth" : "population") +
                          "-" +
                          i +
                          ")",
                  }}
                />
                {label}
              </li>
            ))}
          </ul>
          {layer && (
            <p aria-live="polite">
              {name} · {layer.label}: <strong>{shareText(code)}</strong>.{" "}
              {(detailed ? languages : layerSnapshot)?.sourceMode === "fixture"
                ? "Captured official data."
                : "Published import."}{" "}
              Source updated{" "}
              {(detailed ? languages : layerSnapshot)?.sourceUpdatedAt.slice(
                0,
                10,
              )}
              .
            </p>
          )}
        </section>
        <section
          className="statistics-card area-card"
          aria-label="Selected area statistics"
        >
          <p className="eyebrow">YOUR AREA AT A GLANCE</p>
          <p className="chart-description">
            This overview always shows population and growth. The map measure
            changes the map above.
          </p>
          <h2>{name}</h2>
          <p className="chart-description">Population on 31 December {year}</p>
          <p className="population-number">{count(current?.value)}</p>
          <div className="area-changes">
            <div>
              <span>Annual change</span>
              <strong>{percent(delta?.percent)}</strong>
            </div>
            <div>
              <span>People gained / lost</span>
              <strong>
                {delta
                  ? (delta.absolute > 0 ? "+" : "") +
                    delta.absolute.toLocaleString("en-GB")
                  : "Unavailable"}
              </strong>
            </div>
          </div>
          <h3>Population over time</h3>
          <ChartTooltip
            key={code}
            describe={(period) => ({
              name,
              metric: "Population",
              year: period,
              value:
                count(series.find((r) => r.period === period)?.value ?? null) +
                " residents",
            })}
          >
            <svg
              className="population-chart"
              viewBox="0 0 570 235"
              role="group"
              aria-label={
                name + " population trend. Exact values are in the table below."
              }
            >
              {[0, 0.5, 1].map((f) => (
                <g key={f}>
                  <line
                    x1="65"
                    x2="540"
                    y1={195 - f * 155}
                    y2={195 - f * 155}
                    className="chart-grid"
                  />
                  <text x="59" y={199 - f * 155} textAnchor="end">
                    {Math.round(max * f).toLocaleString("en-GB")}
                  </text>
                </g>
              ))}
              {segments.map((d, i) => (
                <path key={i} d={d} className="trend-line" />
              ))}
              {series.map((r, i) => (
                <g key={r.period}>
                  {r.value !== null && (
                    <circle
                      cx={chartX(i)}
                      cy={chartY(r.value)}
                      r={r.period === year ? 5 : 3}
                      data-point={r.period}
                      tabIndex={0}
                      role="img"
                      aria-label={
                        r.period + ": " + count(r.value) + " residents"
                      }
                      className="trend-dot"
                    />
                  )}
                  <text x={chartX(i)} y="220" textAnchor="middle">
                    {r.period}
                  </text>
                </g>
              ))}
            </svg>
          </ChartTooltip>
          <details>
            <summary>Exact values for {name}</summary>
            <table>
              <caption>Population and annual change · {name}</caption>
              <thead>
                <tr>
                  <th scope="col">Year</th>
                  <th scope="col">People</th>
                  <th scope="col">Change</th>
                </tr>
              </thead>
              <tbody>
                {series.map((r, i) => (
                  <tr key={r.period}>
                    <th scope="row">{r.period}</th>
                    <td>{count(r.value)}</td>
                    <td>
                      {percent(change(r.value, series[i - 1]?.value)?.percent)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </section>
      </div>
      <DemographicProfiles
        age={age}
        language={language}
        area={code}
        name={name}
        year={year}
      />
      <NamedLanguages
        snapshot={languages}
        area={code}
        name={name}
        year={year}
      />
      <section className="statistics-card municipality-table">
        <h2>Compare municipalities</h2>
        <p>
          All {areas.length} municipalities in {year}. The national total is
          shown separately to avoid counting the same people twice.
        </p>
        <details>
          <summary>Open the full comparison table</summary>
          <div
            className="table-scroll"
            role="region"
            aria-label="Municipality comparison"
            tabIndex={0}
          >
            <table>
              <caption>Municipal population on 31 December {year}</caption>
              <thead>
                <tr>
                  <th scope="col">Municipality</th>
                  <th scope="col">Population</th>
                  <th scope="col">Annual change</th>
                  {layer && <th scope="col">{layer.label}</th>}
                </tr>
              </thead>
              <tbody>
                {areas.map((a) => (
                  <tr key={a.code}>
                    <th scope="row">
                      <button
                        className="text-link"
                        onClick={() => setCode(a.code)}
                      >
                        {a.name}
                      </button>
                    </th>
                    <td>{count(indexed.get(a.code + ":" + year))}</td>
                    <td>{percent(areaGrowth(a.code))}</td>
                    {layer && <td>{shareText(a.code)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>
      <section className="statistics-provenance">
        <h2>Know what you are looking at.</h2>
        <p>
          <a
            className="text-link"
            href="https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11ra.px/"
          >
            Statistics Finland · Population structure, table 11ra
          </a>
          . CC BY 4.0. Boundaries:{" "}
          <a
            className="text-link"
            href="https://stat.fi/en/services/statistical-data-services/geographic-data/statistical-areas/municipality-based-statistical-units"
          >
            Statistics Finland municipality boundaries
          </a>
          , 2026, CC BY 4.0. Map geometry is simplified and transformed for
          display.
        </p>
        <p>
          All years use the regional division of 1 January 2026. Merged
          municipalities are combined; partial mergers are not adjusted in
          earlier years. Annual growth = (population − previous population) ÷
          previous population × 100. Rates are rounded for display; missing data
          and zero denominators remain unavailable.
        </p>
        <p>
          Population publisher updated: {snapshot.sourceUpdatedAt.slice(0, 10)}{" "}
          · Retrieved: {snapshot.retrievedAt.slice(0, 10)} · Last checked:{" "}
          {snapshot.lastCheckedAt?.slice(0, 10) ?? "Unknown"}. These are annual
          statistics, not real-time counts.
        </p>
        <details>
          <summary>Snapshot reference</summary>
          <code>{snapshot.versionId}</code>
        </details>
      </section>
    </div>
  );
}
