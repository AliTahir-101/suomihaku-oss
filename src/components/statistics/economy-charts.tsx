"use client";
import { EChart } from "./echart";
import { ComparisonExplanation } from "./comparison-explanation";
import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { useEconomyExport } from "./comparison-workspace";
import { economyExport } from "@/lib/statistics/comparison-export";
import { useTranslation, useLocale } from "@/components/language-provider";
import { SearchableSelect } from "@/components/searchable-select";
import { ChartTooltip } from "./chart-tooltip";
import type { EconomySnapshot } from "@/lib/statistics/read-economy";
const colors = ["#12836f", "#b55b29", "#7864b0", "#287ac2"];
const patterns = ["", "7 4", "2 4", "8 3 2 3"];
export function EconomyCharts({
  codes,
  referenceYear,
  snapshots,
  names,
}: {
  codes: string[];
  referenceYear: string;
  snapshots: EconomySnapshot[];
  names: Record<string, string>;
}) {
  const tr = useTranslation(),
    locale = useLocale();
  const query = useSearchParams();
  const metric =
    query.get("employment") === "tyokay-tyottomyysaste"
      ? "tyokay-tyottomyysaste"
      : "tyokay-tyollisyysaste";
  const room = ["1", "2", "3"].includes(query.get("rooms") ?? "")
    ? query.get("rooms")!
    : "1";
  const quarter = query.get("quarter") ?? "";
  const update = (key: string, value: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set(key, value);
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  };
  const employment = snapshots.find((s) => s.scope === "employment"),
    rents = snapshots.find((s) => s.scope === "rents"),
    distribution = snapshots.find((s) => s.scope === "rent-distribution");
  const periods = rents?.periods ?? distribution?.periods ?? [],
    period = periods.includes(quarter) ? quarter : (periods.at(-1) ?? "");
  const year = employment?.periods.at(-1) ?? "";
  const exportState = useMemo(
    () => ({
      rows: economyExport(snapshots, codes, names, metric, room, period),
      filters: { employment: metric, rooms: room, quarter: period },
    }),
    [snapshots, codes, names, metric, room, period],
  );
  useEconomyExport(exportState);
  const name = (c: string) => names[c] ?? c;
  const value = (
    s: EconomySnapshot | undefined,
    c: string,
    p: string,
    m: string,
  ) => {
    const r = s?.rows.find(
      (r) => r.areaCode === c && r.period === p && r.measureCode === m,
    );
    return r?.status === "observed" &&
      r.value !== null &&
      r.value.trim() !== "" &&
      Number.isFinite(Number(r.value)) &&
      Number(r.value) >= 0
      ? Number(r.value)
      : null;
  };
  const missing = (
    snapshot: EconomySnapshot | undefined,
    code: string,
    measure: string,
  ) => {
    if (!snapshot) return tr("Not imported yet");
    const row = snapshot.rows.find(
      (r) =>
        r.areaCode === code && r.period === period && r.measureCode === measure,
    );
    if (!row) return tr("Not published for this municipality");
    return row.status === "suppressed" ? tr("Withheld") : tr("Unavailable");
  };
  const fmt = (v: number | null, d = 1) =>
    v === null
      ? tr("Unavailable")
      : v.toLocaleString(locale, {
          minimumFractionDigits: d,
          maximumFractionDigits: d,
        });
  const label =
    metric === "tyokay-tyollisyysaste"
      ? tr("Employment rate")
      : tr("Unemployment rate");
  const years = employment?.periods ?? [];
  const vals = codes
    .flatMap((c) => years.map((y) => value(employment, c, y, metric)))
    .filter((v): v is number => v !== null);
  const low = Math.max(0, Math.floor(Math.min(...vals, 100) / 10) * 10 - 10),
    high = Math.min(100, Math.ceil(Math.max(...vals, 0) / 10) * 10 + 10);
  const x = (i: number) => 50 + (i * 480) / Math.max(1, years.length - 1),
    y = (v: number) => 180 - ((v - low) / Math.max(1, high - low)) * 140;
  const points: Record<
    string,
    { name: string; metric: string; value: string; year: string }
  > = {};
  codes.forEach((c) =>
    years.forEach((p) => {
      points[c + p] = {
        name: name(c),
        metric: label,
        value: fmt(value(employment, c, p, metric)) + "%",
        year: p,
      };
    }),
  );
  const rentCode = "asvu_keskineliovuokra:rooms-" + room;
  const maxTotal = Math.max(
    1,
    ...codes.map(
      (c) => value(distribution, c, period, "asvu_q3:rooms-" + room) ?? 0,
    ),
  );
  return (
    <div className="economy-sections">
      {snapshots.some((s) => s.mode === "fixture") && (
        <p role="status">{tr("Demo data — not official live figures")}</p>
      )}
      <section className="panel" aria-labelledby="employment-heading">
        <h2 id="employment-heading">{tr("Work and employment")}</h2>
        <p className="chart-description">
          {tr("Ages 18–64 · Year-end snapshot")} · {year || tr("Unavailable")}
        </p>
        <p className="chart-description">
          {tr(
            "Employment is the share of residents in work. Unemployment is the share of the labour force without work. These are not live vacancies or job-finding probabilities.",
          )}
        </p>
        {!employment ? (
          <p>{tr("Not imported yet")}</p>
        ) : (
          <>
            <label htmlFor="employment-measure">
              {tr("Employment measure")}
            </label>
            <SearchableSelect
              id="employment-measure"
              value={metric}
              onChange={(e) => update("employment", e.target.value)}
            >
              <option value="tyokay-tyollisyysaste">
                {tr("Employment rate")}
              </option>
              <option value="tyokay-tyottomyysaste">
                {tr("Unemployment rate")}
              </option>
            </SearchableSelect>
            <ComparisonExplanation
              values={codes.map((code) => ({
                code,
                value: value(employment, code, year, metric),
              }))}
              names={names}
              period={year}
              digits={1}
              unit="%"
            />
            <div className="economy-cards">
              {codes.map((c, i) => {
                const now = value(employment, c, year, metric),
                  before = value(
                    employment,
                    c,
                    String(Number(year) - 1),
                    metric,
                  );
                return (
                  <article key={c}>
                    <h3>
                      <span style={{ color: colors[i] }}>● </span>
                      {name(c)}
                    </h3>
                    <strong>
                      {fmt(now)}
                      {now !== null ? "%" : ""}
                    </strong>
                    <p>
                      {now !== null && before !== null
                        ? `${now > before ? "↑" : now < before ? "↓" : "→"} ${fmt(Math.abs(now - before))} ${tr("percentage points vs previous year")}`
                        : tr("Change unavailable")}
                    </p>
                  </article>
                );
              })}
            </div>
            <ChartTooltip details={points}>
              <svg
                viewBox="0 0 580 225"
                role="group"
                aria-label={tr("Employment trends")}
                className="economy-chart"
              >
                {[low, (low + high) / 2, high].map((t) => (
                  <g key={t}>
                    <line
                      x1="50"
                      x2="530"
                      y1={y(t)}
                      y2={y(t)}
                      stroke="currentColor"
                      opacity=".15"
                    />
                    <text x="4" y={y(t) + 4} fill="currentColor" fontSize="12">
                      {fmt(t, 0)}%
                    </text>
                  </g>
                ))}
                {years.map((p, i) => (
                  <text
                    key={p}
                    x={x(i)}
                    y="212"
                    textAnchor="middle"
                    fill="currentColor"
                    fontSize="12"
                  >
                    {p}
                  </text>
                ))}
                {codes.map((c, index) => (
                  <g key={c}>
                    {years.map((p, i) => {
                      const v = value(employment, c, p, metric),
                        prev = i
                          ? value(employment, c, years[i - 1], metric)
                          : null;
                      return v === null ? null : (
                        <g key={p}>
                          {i > 0 && prev !== null && (
                            <line
                              x1={x(i - 1)}
                              y1={y(prev)}
                              x2={x(i)}
                              y2={y(v)}
                              stroke={colors[index]}
                              strokeWidth="2.5"
                              strokeDasharray={patterns[index]}
                            />
                          )}
                          <circle
                            cx={x(i)}
                            cy={y(v)}
                            r="5"
                            fill={colors[index]}
                            tabIndex={0}
                            role="img"
                            aria-label={`${name(c)} ${p}: ${fmt(v)}%`}
                            data-point={c + p}
                          />
                        </g>
                      );
                    })}
                  </g>
                ))}
              </svg>
            </ChartTooltip>
            <details>
              <summary>{tr("Exact values")}</summary>
              <table>
                <thead>
                  <tr>
                    <th>{tr("Year")}</th>
                    {codes.map((c) => (
                      <th key={c}>{name(c)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {years.map((p) => (
                    <tr key={p}>
                      <th>{p}</th>
                      {codes.map((c) => (
                        <td key={c}>{fmt(value(employment, c, p, metric))}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </>
        )}
        <p className="chart-description">
          {tr(
            "Employment uses the source’s 2025 municipality boundaries. It is shown separately from population data on 2026 boundaries. Missing years remain gaps.",
          )}
        </p>
        <a
          href="https://pxdata.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__tyokay/115x.px/"
          target="_blank"
          rel="noreferrer"
        >
          {tr("Source: Statistics Finland")} {" · 115x · CC BY 4.0"}
        </a>
      </section>
      <section className="panel" aria-labelledby="housing-heading">
        <h2 id="housing-heading">{tr("Housing costs")}</h2>
        <p className="chart-description">
          {tr("Non-subsidised rental flats · Quarterly figures")} ·{" "}
          {period || tr("Unavailable")}
        </p>
        <p className="chart-description">
          {tr(
            "Housing has its own period. Compare the same flat size; these are published rents, not current listings or a full cost-of-living estimate.",
          )}
        </p>
        <p className="chart-description">
          {tr(
            "Housing uses its own quarter, separate from the population reference year ({year}). The latest available quarter is selected initially.",
            { year: referenceYear || tr("Unavailable") },
          )}
        </p>
        {quarter && period && !periods.includes(quarter) && (
          <p role="status" className="comparison-note">
            {tr(
              "The saved housing quarter is unavailable. Showing the latest available quarter instead.",
            )}
          </p>
        )}
        <div className="economy-controls">
          <div>
            <label htmlFor="housing-rooms">{tr("Flat size")}</label>
            <SearchableSelect
              id="housing-rooms"
              value={room}
              onChange={(e) => update("rooms", e.target.value)}
            >
              {["One-room flat", "Two-room flat", "Three-room flat+"].map(
                (t, i) => (
                  <option key={t} value={i + 1}>
                    {tr(t)}
                  </option>
                ),
              )}
            </SearchableSelect>
          </div>
          <div>
            <label htmlFor="housing-quarter">{tr("Housing quarter")}</label>
            <SearchableSelect
              id="housing-quarter"
              value={period}
              onChange={(e) => update("quarter", e.target.value)}
              disabled={!periods.length}
            >
              {periods.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </SearchableSelect>
          </div>
        </div>
        <h3>{tr("Average monthly rent per square metre")}</h3>
        <ComparisonExplanation
          values={codes.map((code) => ({
            code,
            value: value(rents, code, period, rentCode),
          }))}
          names={names}
          period={period}
          digits={2}
          unit="€/m²"
        />
        <div data-testid="rent-bar-chart">
          <EChart
            label={tr("Average monthly rent per square metre")}
            height={300}
            options={(theme) => ({
              legend: {
                type: "scroll",
                top: 0,
                textStyle: { color: theme.ink },
              },
              grid: { top: 55, bottom: 45, left: 65, right: 20 },
              tooltip: {
                trigger: "axis",
                confine: true,
                valueFormatter: (v: unknown) =>
                  typeof v === "number"
                    ? fmt(v, 2) + " €/m²"
                    : tr("Unavailable"),
              },
              xAxis: {
                type: "category",
                data: [
                  period +
                    " · " +
                    tr(
                      ["One-room flat", "Two-room flat", "Three-room flat+"][
                        Number(room) - 1
                      ],
                    ),
                ],
                axisLabel: {
                  color: theme.muted,
                  overflow: "break",
                  width: 260,
                },
                axisLine: { lineStyle: { color: theme.line } },
              },
              yAxis: {
                type: "value",
                min: 0,
                name: "€/m²",
                nameTextStyle: { color: theme.muted },
                axisLabel: { color: theme.muted },
                splitLine: { lineStyle: { color: theme.line } },
              },
              series: codes.map((c) => ({
                id: c,
                name: name(c),
                type: "bar",
                barMaxWidth: 65,
                label: {
                  show: true,
                  position: "top",
                  color: theme.ink,
                  fontSize: 11,
                  formatter: (params: { value: unknown }) =>
                    typeof params.value === "number"
                      ? fmt(params.value, 2)
                      : "",
                },
                data: [value(rents, c, period, rentCode)],
                emphasis: { focus: "series" },
              })),
            })}
          />
        </div>
        {codes.map((c) => {
          const v = value(rents, c, period, rentCode);
          return (
            <div className="economy-rent-row" key={c}>
              <span>{name(c)}</span>
              <strong>
                {v === null ? missing(rents, c, rentCode) : fmt(v, 2) + " €/m²"}
              </strong>
            </div>
          );
        })}
        <h3>{tr("Typical monthly rent and range")}</h3>
        <p className="chart-description">
          {tr(
            "The dot is the median; the line contains the middle 50% of rents. It is not a minimum–maximum range.",
          )}
        </p>
        {codes.map((c, i) => {
          const med = value(
              distribution,
              c,
              period,
              "asvu_mediaani:rooms-" + room,
            ),
            lo = value(distribution, c, period, "asvu_q1:rooms-" + room),
            hi = value(distribution, c, period, "asvu_q3:rooms-" + room);
          return (
            <div className="economy-rent-row" key={c}>
              <span>{name(c)}</span>
              <strong>
                {med === null
                  ? missing(distribution, c, "asvu_mediaani:rooms-" + room)
                  : fmt(med, 0) + " €"}
              </strong>
              {med !== null && lo !== null && hi !== null && (
                <>
                  <svg
                    viewBox="0 0 540 24"
                    role="img"
                    aria-label={`${name(c)}: ${fmt(lo, 0)}–${fmt(hi, 0)} €, ${tr("Median")} ${fmt(med, 0)} €`}
                  >
                    <line
                      x1={10 + (lo / maxTotal) * 520}
                      x2={10 + (hi / maxTotal) * 520}
                      y1="12"
                      y2="12"
                      stroke={colors[i]}
                      strokeWidth="5"
                    />
                    <circle
                      cx={10 + (med / maxTotal) * 520}
                      cy="12"
                      r="7"
                      fill={colors[i]}
                    />
                  </svg>
                  <small>
                    {fmt(lo, 0)}–{fmt(hi, 0)} € · {tr("Middle 50%")}
                  </small>
                </>
              )}
            </div>
          );
        })}
        <p className="chart-description">
          {tr(
            "Rent averages cover 26 individual municipalities; rent ranges cover 14. Espoo–Kauniainen is published only as a combined area and is excluded here. Unavailable figures are never zero.",
          )}
        </p>
        <p className="chart-description">
          {tr(
            "The revised rent series starts in 2025. Do not compare it directly with older methodology.",
          )}
        </p>
        <a
          href="https://pxdata.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__asvu/15fa.px/"
          target="_blank"
          rel="noreferrer"
        >
          {tr("Source: Statistics Finland")} {" · 15fa"}
        </a>
        {" · "}
        <a
          href="https://pxdata.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__asvu/15fc.px/"
          target="_blank"
          rel="noreferrer"
        >
          {"15fc · CC BY 4.0"}
        </a>
      </section>
    </div>
  );
}
