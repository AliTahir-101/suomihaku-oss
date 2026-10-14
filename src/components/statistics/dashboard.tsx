"use client";
import { useTranslation, useLocale } from "@/components/language-provider";

import { useLocalStatisticsPerformance } from "./local-performance";
import { SearchableSelect } from "@/components/searchable-select";

import { useMemo, useEffect, useState, useId, memo } from "react";
import { useSearchParams } from "next/navigation";
import { statisticsFilters } from "@/lib/statistics/filters";
import { ChartTooltip } from "./chart-tooltip";
import { ZoomableMap } from "./zoomable-map";
import { MapHover } from "./map-hover";
import { NamedLanguages } from "./named-languages";
import {
  snapshotLanguages,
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
import { municipalityLabels } from "@/lib/statistics/map-labels";
import map from "@/lib/statistics/municipalities-2026.json";
import {
  change,
  growthBand,
  growthLabels,
  periodRows,
  type PopulationSnapshot,
} from "@/lib/statistics/dashboard";
const StableDemographicProfiles = memo(DemographicProfiles);
const StableNamedLanguages = memo(NamedLanguages);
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
  useLocalStatisticsPerformance();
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

  const [comparisonOpen, setComparisonOpen] = useState(false);
  const query = useSearchParams();
  const years = useMemo(
    () => [...new Set(snapshot.rows.map((r) => r.period))].sort(),
    [snapshot.rows],
  );
  const catalogue = useMemo(() => snapshotLanguages(languages), [languages]);
  const { code, metric, year } = statisticsFilters(query, years, catalogue);
  const detailed = catalogue.find((l) => "named:" + l.code === metric);
  const [mapLanguages, setMapLanguages] = useState<LanguageSnapshot[]>([]);
  const [mapRetry, setMapRetry] = useState(0);
  const [mapError, setMapError] = useState<string | null>(null);
  const mapData =
    detailed && languages?.cells.SSS?.[detailed.code]
      ? languages
      : (detailed &&
          mapLanguages.find((entry) => entry.cells.SSS?.[detailed.code])) ||
        null;
  const mapLanguageCode = detailed?.code;
  useEffect(() => {
    if (!mapLanguageCode || mapData) return;
    const controller = new AbortController();
    fetch(
      `/api/statistics/language-map?language=${encodeURIComponent(mapLanguageCode)}`,
      { signal: controller.signal, cache: "no-store" },
    )
      .then((r) => {
        if (!r.ok) throw Error("Unavailable");
        return r.json();
      })
      .then((data) => {
        if (!controller.signal.aborted) {
          window.dispatchEvent(
            new CustomEvent("suomihaku-publication-observed", {
              detail: {
                dataset: "languages",
                from: languages?.versionId ?? null,
                to: (data as LanguageSnapshot).versionId,
              },
            }),
          );
          setMapLanguages((previous) => [
            ...previous.slice(-5),
            data as LanguageSnapshot,
          ]);
          setMapError(null);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setMapError(mapLanguageCode);
      });
    return () => controller.abort();
  }, [mapLanguageCode, mapData, mapRetry, languages?.versionId]);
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
      { signal: controller.signal, cache: "no-store" },
    )
      .then((r) => {
        if (!r.ok) throw Error("Unavailable");
        return r.json();
      })
      .then((data) => {
        if (!controller.signal.aborted) {
          window.dispatchEvent(
            new CustomEvent("suomihaku-publication-observed", {
              detail: {
                dataset: "languages",
                from: languages?.versionId ?? null,
                to: (data as LanguageSnapshot).versionId,
              },
            }),
          );
          setDetail(data as LanguageSnapshot);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setDetailError(code);
      });
    return () => controller.abort();
  }, [code, detail, languages?.versionId]);
  function updateFilter(key: string, value: string) {
    const url = new URL(window.location.href);
    url.searchParams.set(key, value);
    // Native history updates the controls without a server navigation or scroll reset.
    window.dispatchEvent(new Event("statistics-filter-change"));
    window.history.replaceState(null, "", url.pathname + url.search);
  }
  const setCode = (value: string) => updateFilter("municipality", value);
  const setYear = (value: string) => updateFilter("year", value);
  const setMetric = (value: string) => updateFilter("measure", value);
  const areas = useMemo(
    () => [...map.areas].sort((a, b) => a.name.localeCompare(b.name, "en")),
    [],
  );
  const [showNames, setShowNames] = useState(true);
  const missingPattern = useId();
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
      ? languageShare(mapData, id, year, detailed.code)
      : layer
        ? demographicShare(layerSnapshot, id, year, layer.code)
        : null;
  const shareText = (id: string) => {
    if (
      detailed &&
      languageCell(mapData, id, year, detailed.code)[1] === "suppressed"
    )
      return tr("Withheld");
    const v = areaShare(id);
    return v === null ? tr("Unavailable") : shareFormat.format(v) + "%";
  };
  const languageCount = (id: string) => {
    const [value, status] = languageCell(
      mapData,
      id,
      year,
      detailed?.code ?? "",
    );
    return status === "suppressed" ? tr("Withheld") : count(value);
  };
  const mapFill = (id: string) => {
    if (layer) {
      const band = shareBand(areaShare(id), layer.thresholds);
      return band === 0
        ? `url(#${missingPattern})`
        : "var(--population-" + band + ")";
    }
    if (metric === "growth")
      return growthBand(areaGrowth(id)) === 0
        ? `url(#${missingPattern})`
        : "var(--growth-" + growthBand(areaGrowth(id)) + ")";
    const raw = indexed.get(id + ":" + year);
    if (raw == null) return `url(#${missingPattern})`;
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
              {catalogue.map((l) => (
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

      <p className="source-note">
        {tr(
          "Coverage: annual snapshots from 2020 onwards, using 2026 municipality boundaries. Source dates are shown with each section. These figures are not real-time counts.",
        )}
      </p>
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
          <p className="chart-description">
            {tr(
              "Colours compare all municipalities. Choosing a municipality highlights it and updates its details; it does not filter the map.",
            )}
          </p>
          {detailed && (
            <p className="map-national-summary">
              <strong>{tr("Across Finland")}</strong> · {tr(detailed.label)} ·{" "}
              {year}:{" "}
              {languageCell(mapData, "SSS", year, detailed.code)[1] ===
              "suppressed"
                ? tr("Withheld")
                : count(
                    languageCell(mapData, "SSS", year, detailed.code)[0],
                  )}{" "}
              {tr("residents")} ({shareText("SSS")}).{" "}
              {tr(
                "Registered mother tongue, not everyone who speaks the language.",
              )}
            </p>
          )}
          <label className="map-names-control">
            <input
              type="checkbox"
              checked={showNames}
              onChange={(event) => setShowNames(event.target.checked)}
            />
            {tr("Show municipality names")}
          </label>
          {showNames && (
            <p className="chart-description">
              {tr(
                "Names appear where space allows. Select a municipality to keep its name visible.",
              )}
            </p>
          )}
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
                ? (detailed
                    ? languageCount(code) + " " + tr("residents") + " · "
                    : "") + shareText(code)
                : metric === "growth"
                  ? percent(delta?.percent)
                  : count(current?.value) + tr(" residents")}
            </span>
          </p>
          {detailed && !mapData && mapError === detailed.code && (
            <p role="alert">
              {tr(
                "This language map could not load. Choose it again to retry.",
              )}{" "}
              <button
                type="button"
                onClick={() => {
                  setMapError(null);
                  setMapRetry((value) => value + 1);
                }}
              >
                {tr("Try again")}
              </button>
            </p>
          )}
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
            <ZoomableMap
              busy={!!(detailed && !mapData && mapError !== detailed.code)}
            >
              {(zoom) => (
                <>
                  <defs>
                    <pattern
                      id={missingPattern}
                      width="8"
                      height="8"
                      patternUnits="userSpaceOnUse"
                      patternTransform={`scale(${1 / zoom})`}
                    >
                      <rect width="8" height="8" fill="var(--growth-0)" />
                      <path d="M0,8 L8,0" stroke="#829298" strokeWidth="1" />
                    </pattern>
                  </defs>
                  {map.areas.map((a) => (
                    <path
                      key={a.code}
                      data-area={a.code}
                      d={a.path}
                      fill={mapFill(a.code)}
                      fillRule="evenodd"
                      className={
                        a.code === code
                          ? "municipality selected"
                          : "municipality"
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
                          r={17 / zoom}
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
                  {showNames && (
                    <g className="municipality-names" aria-hidden="true">
                      {municipalityLabels(map.areas, code, zoom).map((area) => (
                        <text
                          key={area.code}
                          style={{ fontSize: 20 / zoom, strokeWidth: 3 / zoom }}
                          x={area.x}
                          y={area.y}
                          textAnchor="middle"
                          dominantBaseline="central"
                        >
                          {uiLocale === "sv" ? area.nameSv : area.name}
                        </text>
                      ))}
                    </g>
                  )}
                </>
              )}
            </ZoomableMap>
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
                        ? "repeating-linear-gradient(135deg, var(--growth-0) 0 4px, #829298 4px 5px)"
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
            <details className="data-note map-source-details">
              <summary>{tr("Snapshot reference")}</summary>
              <p>
                {tr("Source updated")}{" "}
                {(detailed ? mapData : layerSnapshot)?.sourceUpdatedAt.slice(
                  0,
                  10,
                )}
              </p>
              <p>
                {(detailed ? mapData : layerSnapshot)?.sourceMode === "fixture"
                  ? tr("Captured official data.")
                  : tr("Published import.")}
              </p>
            </details>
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
      <StableDemographicProfiles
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
      <StableNamedLanguages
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
        <details
          onToggle={(event) => setComparisonOpen(event.currentTarget.open)}
        >
          <summary>{tr("Open the full comparison table")}</summary>
          {comparisonOpen && (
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
          )}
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
