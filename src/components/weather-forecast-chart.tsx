"use client";
import { useState } from "react";
import { EChart } from "./statistics/echart";
import { WeatherSymbol } from "./weather-symbol";
import { useTranslation, useLocale } from "./language-provider";
import { weatherCondition, type Forecast } from "@/lib/weather/model";
export function WeatherForecastChart({
  points,
  now,
}: {
  points: Forecast["points"];
  now: number;
}) {
  const tr = useTranslation(),
    locale = useLocale();
  const [selected, setSelected] = useState(0);
  const [windowHours, setWindowHours] = useState(24);
  const [zoom, setZoom] = useState({ start: 0, end: 100 });
  const start = Math.floor(now / 3600000) * 3600000;
  const indexed = new Map(points.map((p) => [Date.parse(p.time), p]));
  const hours = Array.from(
    { length: 25 },
    (_, i) =>
      indexed.get(start + i * 3600000) ?? {
        time: new Date(start + i * 3600000).toISOString(),
        temperature: null,
        wind: null,
        precipitation: null,
        symbol: null,
      },
  );
  const date = (iso: string) =>
    new Intl.DateTimeFormat(locale, {
      timeZone: "Europe/Helsinki",
      hourCycle: "h23",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  const value = (n: number | null | undefined, unit: string) =>
    n == null
      ? tr("Not available")
      : new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(n) +
        " " +
        unit;
  const labels = [tr("Temperature"), tr("Wind"), tr("Hourly precipitation")],
    units = ["°C", "m/s", "mm/h"];
  const data = [
    hours.map((p) => p.temperature),
    hours.map((p) => p.wind),
    hours.map((p) => p.precipitation ?? null),
  ];
  const chosen = hours[selected];
  return (
    <div className="weather-forecast-chart">
      <div
        className="weather-range-controls"
        role="group"
        aria-label={tr("Forecast time range")}
      >
        {[6, 12, 24].map((n) => (
          <button
            type="button"
            key={n}
            aria-pressed={windowHours === n}
            onClick={() => {
              setWindowHours(n);
              setZoom({ start: 0, end: (n / 24) * 100 });
            }}
          >
            {n} h
          </button>
        ))}
      </div>
      <p className="comparison-note">
        {tr(
          "Temperature uses the left axis; dashed wind uses the right. The scales differ. Precipitation is shown below.",
        )}
      </p>
      <EChart
        height={530}
        onZoom={(start, end) => {
          setZoom({ start, end });
          setWindowHours(Math.round(((end - start) * 24) / 100));
        }}
        label={tr("Hourly forecast charts")}
        onSelect={setSelected}
        options={(c) => ({
          aria: { enabled: true },
          textStyle: { color: c.ink },
          legend: {
            top: 0,
            left: "center",
            width: "90%",
            data: labels,
            textStyle: { color: c.ink },
            inactiveColor: c.muted,
            formatter: (name: string) =>
              name + " (" + units[labels.indexOf(name)] + ")",
          },
          grid: [
            { left: 46, right: 46, top: 80, height: 190 },
            { left: 46, right: 46, top: 330, height: 100 },
          ],
          axisPointer: { link: [{ xAxisIndex: "all" }] },
          dataZoom: [
            {
              type: "slider",
              left: 46,
              right: 46,
              top: 480,
              height: 24,
              showDetail: true,
              showDataShadow: false,
              borderColor: c.line,
              handleStyle: { color: c.accent },
              textStyle: { color: c.ink },
              labelFormatter: (_value: number, iso: string) => date(iso),
              xAxisIndex: [0, 1],
              filterMode: "none",
              start: zoom.start,
              end: zoom.end,
              minValueSpan: 3,
            },
          ],
          tooltip: {
            trigger: "axis",
            order: "seriesAsc",
            // Linked grids reverse native section order. Format only ECharts'
            // active entries; never reconstruct hidden series from source data.
            formatter: (input: unknown) => {
              const entries = (Array.isArray(input) ? input : [input]) as {
                seriesIndex: number;
                seriesName: string;
                value: unknown;
                axisValue: string;
                marker?: string;
              }[];
              const ordered = [...entries].sort(
                (a, b) => a.seriesIndex - b.seriesIndex,
              );
              if (!ordered.length) return "";
              return [
                date(ordered[0].axisValue),
                ...ordered.map(
                  (entry) =>
                    `${entry.marker ?? ""}${entry.seriesName}: ${value(
                      typeof entry.value === "number" ? entry.value : null,
                      units[entry.seriesIndex],
                    )}`,
                ),
              ].join("\n");
            },
            confine: true,
            renderMode: "richText",
            backgroundColor: c.paper,
            borderColor: c.line,
            textStyle: { color: c.ink },
          },
          xAxis: [0, 1].map((_, i) => ({
            type: "category",
            gridIndex: i,
            data: hours.map((p) => p.time),
            boundaryGap: true,
            axisPointer: {
              show: true,
              value: selected,
              snap: true,
              label: {
                formatter: (params: { value: string | number }) =>
                  date(String(params.value)),
              },
            },
            axisLabel: {
              show: i === 1,
              color: c.muted,
              interval: "auto",
              hideOverlap: true,
              formatter: (iso: string) =>
                new Intl.DateTimeFormat(locale, {
                  timeZone: "Europe/Helsinki",
                  hourCycle: "h23",
                  hour: "2-digit",
                  minute: "2-digit",
                }).format(new Date(iso)),
            },
            axisLine: { lineStyle: { color: c.line } },
            axisTick: { show: false },
          })),
          yAxis: labels.map((label, i) => ({
            type: "value",
            gridIndex: i === 2 ? 1 : 0,
            position: i === 1 ? "right" : "left",
            name: units[i],
            nameLocation: "end",
            nameTextStyle: {
              align: "left",
              color: c.ink,
              padding: [0, 0, 6, 0],
            },
            min: i === 0 ? undefined : 0,
            axisLabel: { color: c.muted },
            splitLine: { show: i !== 1, lineStyle: { color: c.line } },
          })),
          series: data.map((values, i) => ({
            name: labels[i],
            type: i === 2 ? "bar" : "line",
            xAxisIndex: i === 2 ? 1 : 0,
            yAxisIndex: i,
            data: values,
            tooltip: {
              valueFormatter: (raw: unknown) =>
                value(typeof raw === "number" ? raw : null, units[i]),
            },
            connectNulls: false,
            smooth: false,
            symbolSize: 5,
            barMaxWidth: 14,
            lineStyle: { width: 2.5, type: i === 1 ? "dashed" : "solid" },
            emphasis: { focus: "series" },
          })),
        })}
      />
      <div className="weather-hour-picker">
        <label htmlFor="forecast-hour">{tr("Choose an hour")}</label>
        <select
          id="forecast-hour"
          value={selected}
          onChange={(e) => setSelected(Number(e.target.value))}
        >
          {hours.map((hour, index) => (
            <option key={hour.time} value={index}>
              {date(hour.time)}
            </option>
          ))}
        </select>
      </div>
      <div className="weather-selected-hour" aria-live="polite">
        <WeatherSymbol symbol={chosen.symbol} />
        <div>
          <strong>{date(chosen.time)}</strong>
          {selected === 0 && <small>{tr("Current hour forecast")}</small>}
          <p>
            {labels
              .map(
                (label, i) => label + ": " + value(data[i][selected], units[i]),
              )
              .join(" · ")}
          </p>
        </div>
      </div>
      <p className="comparison-note">
        {tr("Finland local time. Missing values are shown as gaps.")}
      </p>
      <details>
        <summary>{tr("About the forecast values")}</summary>
        <p className="comparison-note">
          {tr(
            "Precipitation is FMI’s one-hour forecast (mm/h), not snowfall depth. Fog and snow symbols describe conditions, not amounts. Missing data does not mean zero.",
          )}
        </p>
      </details>
      <details>
        <summary>{tr("Exact hourly forecast values")}</summary>
        <div
          className="weather-history-scroll"
          tabIndex={0}
          role="region"
          aria-label={tr("Exact hourly forecast values")}
        >
          <table>
            <thead>
              <tr>
                <th>{tr("Time in Finland")}</th>
                {labels.map((label, i) => (
                  <th key={label}>
                    {label} ({units[i]})
                  </th>
                ))}
                <th>{tr("Conditions")}</th>
              </tr>
            </thead>
            <tbody>
              {hours.map((p, index) => (
                <tr key={p.time}>
                  <th scope="row">
                    <time dateTime={p.time}>{date(p.time)}</time>
                  </th>
                  {data.map((values, i) => (
                    <td key={i}>{value(values[index], units[i])}</td>
                  ))}
                  <td>{tr(weatherCondition(p.symbol).label)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
