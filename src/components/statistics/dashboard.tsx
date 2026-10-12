"use client";
import { useTranslation, useLocale } from "@/components/language-provider";

import { SearchableSelect } from "@/components/searchable-select";

import { useMemo, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { statisticsFilters } from "@/lib/statistics/filters";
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
export function StatisticsDashboard({
  snapshot,
  age,
  language,
  languages,
  initialDetailedLanguages,
}: {
  snapshot: PopulationSnapshot;
  age: DemographicSnapshot | null;
  language: DemographicSnapshot | null;
  languages: LanguageSnapshot | null;
  initialDetailedLanguages: LanguageSnapshot | null;
}) {
  const tr = useTranslation();
  const uiLocale = useLocale();
  const countFormat = useMemo(
    () => new Intl.NumberFormat(uiLocale, { maximumFractionDigits: 0 }),
    [uiLocale],
  );
  const percentFormat = useMemo(
    () =>
      new Intl.NumberFormat(uiLocale, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    [uiLocale],
  );
  const count = (v: string | null | undefined) =>
    v == null ? tr("Unavailable") : countFormat.format(Number(v));
  const percent = (v: number | null | undefined) =>
    v == null
      ? tr("Unavailable")
      : (v > 0 ? "+" : "") + percentFormat.format(v) + "%";

  const query = useSearchParams();
  const years = useMemo(
    () => [...new Set(snapshot.rows.map((r) => r.period))].sort(),
    [snapshot.rows],
  );
  const { code, metric, year } = statisticsFilters(query, years);
  const [detail, setDetail] = useState<LanguageSnapshot | null>(
    initialDetailedLanguages,
  );
  const [detailError, setDetailError] = useState<string | null>(null);
  const detailedLanguages = detail?.cells[code] ? detail : null;
  useEffect(() => {
    if (detail?.cells[code]) return;
    const controller = new AbortController();
    fetch(
      `/api/statistics/languages?municipality=${encodeURIComponent(code)}`,
      { signal: controller.signal },
    )
      .then((r) => {
        if (!r.ok) throw Error("Unavailable");
        return r.json();
      })
      .then((data) => {
        if (!controller.signal.aborted) setDetail(data as LanguageSnapshot);
      })
      .catch(() => {
        if (!controller.signal.aborted) setDetailError(code);
      });
    return () => controller.abort();
  }, [code, detail]);
  function updateFilter(key: string, value: string) {
    const url = new URL(window.location.href);
    url.searchParams.set(key, value);
    // Native history updates the controls without a server navigation or scroll reset.
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }
  const setCode = (value: string) => updateFilter("municipality", value);
  const setYear = (value: string) => updateFilter("year", value);
  const setMetric = (value: string) => updateFilter("measure", value);
  const areas = useMemo(
    () => [...map.areas].sort((a, b) => a.name.localeCompare(b.name, "en")),
    [],
  );
  const selectedArea = map.areas.find((area) => area.code === code);
  const selectionMarker = useMemo(() => {
    if (!selectedArea) return null;
    // Bundled geometry contains only absolute M/L coordinate pairs.
    const points = [...selectedArea.path.matchAll(/([\d.]+),([\d.]+)/g)].map(
      (p) => [Number(p[1]), Number(p[2])],
    );
    const xs = points.map((p) => p[0]),
      ys = points.map((p) => p[1]);
    const left = Math.min(...xs),
      right = Math.max(...xs);
    const top = Math.min(...ys),
      bottom = Math.max(...ys);
    return right - left < 36 && bottom - top < 36
      ? { x: (left + right) / 2, y: (top + bottom) / 2 }
      : null;
  }, [selectedArea]);
  const name =
    code === "SSS"
      ? tr("Finland")
      : (areas.find((a) => a.code === code)?.name ?? code);
  const series = useMemo(
      () => periodRows(snapshot.rows, code),
      [snapshot.rows, code],
    ),
    current = series.find((r) => r.period === year),
    previous = series.find((r) => r.period === String(Number(year) - 1)),
    delta = change(current?.value, previous?.value);
  const indexed = useMemo(
    () =>
      new Map(snapshot.rows.map((r) => [r.areaCode + ":" + r.period, r.value])),
    [snapshot.rows],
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
        label: tr(detailed.label) + tr(" mother tongue (% of residents)"),
        thresholds: [1, 5, 10],
      }
    : demographicLayers.find((l) => l.id === metric);
  const shareDigits = layer?.kind === "age" ? 1 : 2;
  const shareFormat = useMemo(
    () =>
      new Intl.NumberFormat(uiLocale, {
        minimumFractionDigits: shareDigits,
        maximumFractionDigits: shareDigits,
      }),
    [uiLocale, shareDigits],
  );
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
      return tr("Withheld");
    const v = areaShare(id);
    return v === null ? tr("Unavailable") : shareFormat.format(v) + "%";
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
          {tr("Municipality")}
          <SearchableSelect
            aria-label={tr("Municipality")}
            value={code}
            onChange={(e) => setCode(e.target.value)}
          >
            <option value="SSS">{tr("Finland · national total")}</option>
            {areas.map((a) => (
              <option key={a.code} value={a.code}>
                {a.name}
              </option>
            ))}
          </SearchableSelect>
        </label>
        <label>
          {tr("Reference year")}
          <SearchableSelect
            aria-label={tr("Reference year")}
            value={year}
            onChange={(e) => setYear(e.target.value)}
          >
            {years.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </SearchableSelect>
        </label>
        <label>
          {tr("Map measure")}
          <SearchableSelect
            aria-label={tr("Map measure")}
            value={metric}
            onChange={(e) => setMetric(e.target.value)}
          >
            <option value="growth">{tr("Annual population growth")}</option>
            <option value="population">{tr("Population count")}</option>
            <optgroup label={tr("Named mother tongues (table 11rm)")}>
              {namedLanguages.map((l) => (
                <option
                  key={l.code}
                  value={"named:" + l.code}
                  disabled={!languages}
                >
                  {tr(l.label)} {tr("mother tongue")}
                </option>
              ))}
            </optgroup>
            {demographicLayers.map((l) => (
              <option
                key={l.id}
                value={l.id}
                disabled={!(l.kind === "age" ? age : language)}
              >
                {tr(l.label)}
              </option>
            ))}
          </SearchableSelect>
        </label>
      </div>
      {snapshot.sourceMode === "fixture" && (
        <p className="fixture-notice">
          {tr(
            "Local preview · captured official data, not an automatically refreshed live feed.",
          )}
        </p>
      )}
      <div className="statistics-grid">
        <section
          className="statistics-card map-card"
          aria-label={tr("Municipality map")}
        >
          <div className="chart-heading">
            <div>
              <p className="eyebrow">{tr("EXPLORE THE MAP")}</p>
              <h2>{tr("Get to know your corner of Finland.")}</h2>
            </div>
            <span>{year}</span>
          </div>
          <p className="chart-description">
            {layer
              ? tr(layer.label) +
                tr(". Shares of the resident population on 31 December.")
              : metric === "growth"
                ? tr("Annual change, compared with the previous year.")
                : tr(
                    "Residents on 31 December. Colour groups show counts, not density.",
                  )}{" "}
            {tr("Select an area or use the municipality list above.")}
          </p>
          <p className="map-selection-summary" role="status">
            <strong>
              {(layer ? tr(layer.label) : undefined) ??
                (metric === "growth"
                  ? tr("Annual population growth")
                  : tr("Population count"))}
            </strong>{" "}
            <span>
              {name} · {year}:{" "}
              {layer
                ? shareText(code)
                : metric === "growth"
                  ? percent(delta?.percent)
                  : count(current?.value) + tr(" residents")}
            </span>
          </p>
          <MapHover
            describe={(id) => ({
              name: areas.find((a) => a.code === id)?.name ?? id,
              year,
              metric:
                (layer ? tr(layer.label) : undefined) ??
                (metric === "growth"
                  ? tr("Annual population growth")
                  : tr("Population")),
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
              aria-label={tr(
                "Finland municipalities. Use the municipality selector and data table for accessible values.",
              )}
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
              {selectedArea && (
                <g
                  className="municipality-selection"
                  aria-hidden="true"
                  data-selected-area={code}
                >
                  {selectionMarker && (
                    <circle
                      cx={selectionMarker.x}
                      cy={selectionMarker.y}
                      r="17"
                      className="municipality-selection-marker"
                    />
                  )}
                  <path
                    d={selectedArea.path}
                    className="municipality-selection-halo"
                  />
                  <path
                    d={selectedArea.path}
                    className="municipality-selection-outline"
                  />
                </g>
              )}
            </svg>
          </MapHover>
          <ul className="map-legend" aria-label={tr("Map colour legend")}>
            {(layer
              ? [
                  detailed ? tr("Withheld / unavailable") : tr("Unavailable"),
                  tr("Under ") + layer.thresholds[0] + "%",
                  ...layer.thresholds
                    .slice(0, -1)
                    .map(
                      (t, i) =>
                        t + tr("% to under ") + layer.thresholds[i + 1] + "%",
                    ),
                  layer.thresholds.at(-1) + tr("% or more"),
                ]
              : metric === "growth"
                ? growthLabels
                : [
                    tr("Unavailable"),
                    tr("Under 5,000"),
                    tr("5,000–19,999"),
                    tr("20,000–99,999"),
                    tr("100,000 or more"),
                  ]
            ).map((label, i) => (
              <li key={tr(label)}>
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
                {tr(label)}
              </li>
            ))}
          </ul>
          {layer && (
            <p aria-live="polite">
              {name} · {tr(layer.label)}: <strong>{shareText(code)}</strong>.{" "}
              {(detailed ? languages : layerSnapshot)?.sourceMode === "fixture"
                ? tr("Captured official data.")
                : tr("Published import.")}{" "}
              {tr("Source updated")}{" "}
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
          aria-label={tr("Selected area statistics")}
        >
          <p className="eyebrow">{tr("YOUR AREA AT A GLANCE")}</p>
          <p className="chart-description">
            {tr(
              "This overview always shows population and growth. The map measure changes the map above.",
            )}
          </p>
          <h2>{name}</h2>
          <p className="chart-description">
            {tr("Population on 31 December")} {year}
          </p>
          <p className="population-number">{count(current?.value)}</p>
          <div className="area-changes">
            <div>
              <span>{tr("Annual change")}</span>
              <strong>{percent(delta?.percent)}</strong>
            </div>
            <div>
              <span>{tr("People gained / lost")}</span>
              <strong>
                {delta
                  ? (delta.absolute > 0 ? "+" : "") +
                    delta.absolute.toLocaleString(uiLocale)
                  : tr("Unavailable")}
              </strong>
            </div>
          </div>
          <h3>{tr("Population over time")}</h3>
          <ChartTooltip
            key={code}
            describe={(period) => ({
              name,
              metric: tr("Population"),
              year: period,
              value:
                count(series.find((r) => r.period === period)?.value ?? null) +
                tr(" residents"),
            })}
          >
            <svg
              className="population-chart"
              viewBox="0 0 570 235"
              role="group"
              aria-label={
                name +
                tr(" population trend. Exact values are in the table below.")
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
                    {Math.round(max * f).toLocaleString(uiLocale)}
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
                        r.period + ": " + count(r.value) + tr(" residents")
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
            <summary>
              {tr("Exact values for")} {name}
            </summary>
            <table>
              <caption>
                {tr("Population and annual change ·")} {name}
              </caption>
              <thead>
                <tr>
                  <th scope="col">{tr("Year")}</th>
                  <th scope="col">{tr("People")}</th>
                  <th scope="col">{tr("Change")}</th>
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
        languages={detailedLanguages}
        age={age}
        language={language}
        area={code}
        name={name}
        year={year}
      />
      {!detailedLanguages && (
        <p role="status">
          {tr(
            detailError === code
              ? "The detailed language snapshot is not available yet."
              : "Loading statistics",
          )}
        </p>
      )}
      <NamedLanguages
        snapshot={detailedLanguages}
        area={code}
        name={name}
        year={year}
      />
      <section className="statistics-card municipality-table">
        <h2>{tr("Compare municipalities")}</h2>
        <p>
          {tr("All")} {areas.length} {tr("municipalities in")} {year}{" "}
          {tr(
            ". The national total is shown separately to avoid counting the same people twice.",
          )}
        </p>
        <details>
          <summary>{tr("Open the full comparison table")}</summary>
          <div
            className="table-scroll"
            role="region"
            aria-label={tr("Municipality comparison")}
            tabIndex={0}
          >
            <table>
              <caption>
                {tr("Municipal population on 31 December")} {year}
              </caption>
              <thead>
                <tr>
                  <th scope="col">{tr("Municipality")}</th>
                  <th scope="col">{tr("Population")}</th>
                  <th scope="col">{tr("Annual change")}</th>
                  {layer && <th scope="col">{tr(layer.label)}</th>}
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
        <h2>{tr("Know what you are looking at.")}</h2>
        <p>
          <a
            className="text-link"
            href="https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11ra.px/"
          >
            {tr("Statistics Finland · Population structure, table 11ra")}
          </a>
          {tr(". CC BY 4.0. Boundaries:")}{" "}
          <a
            className="text-link"
            href="https://stat.fi/en/services/statistical-data-services/geographic-data/statistical-areas/municipality-based-statistical-units"
          >
            {tr("Statistics Finland municipality boundaries")}
          </a>{" "}
          {tr(
            ", 2026, CC BY 4.0. Map geometry is simplified and transformed for display.",
          )}
        </p>
        <p>
          {tr(
            "All years use the regional division of 1 January 2026. Merged municipalities are combined; partial mergers are not adjusted in earlier years. Annual growth = (population − previous population) ÷ previous population × 100. Rates are rounded for display; missing data and zero denominators remain unavailable.",
          )}
        </p>
        <p>
          {tr("Population publisher updated:")}{" "}
          {snapshot.sourceUpdatedAt.slice(0, 10)} {tr("· Retrieved:")}{" "}
          {snapshot.retrievedAt.slice(0, 10)} {tr("· Last checked:")}{" "}
          {snapshot.lastCheckedAt?.slice(0, 10) ?? tr("Unknown")}
          {tr(". These are annual statistics, not real-time counts.")}
        </p>
        <details>
          <summary>{tr("Snapshot reference")}</summary>
          <code>{snapshot.versionId}</code>
        </details>
      </section>
    </div>
  );
}
