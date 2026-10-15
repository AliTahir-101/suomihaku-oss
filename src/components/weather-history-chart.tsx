"use client";
import { memo, useEffect, useRef, useState } from "react";
import { useLocale, useTranslation } from "./language-provider";
import type { WeatherMonth } from "./weather-history-preview";
import type { EChartsType } from "echarts/core";
const measures = [
  "Mean temperature",
  "Recorded rainfall",
  "Maximum snow depth",
] as const;
export const WeatherHistoryChart = memo(function WeatherHistoryChart({
  months,
}: {
  months: WeatherMonth[];
}) {
  const tr = useTranslation(),
    locale = useLocale();
  const host = useRef<HTMLDivElement>(null);
  const [measure, setMeasure] = useState(0);
  const [visible, setVisible] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "150px" },
    );
    if (host.current) observer.observe(host.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!visible || !host.current) return;
    let disposed = false;
    let chart: EChartsType | undefined;
    let resize: ResizeObserver | undefined;
    let theme: MutationObserver | undefined;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const render = () => {
      if (!chart || !host.current) return;
      const css = getComputedStyle(host.current);
      const color = (key: string) => css.getPropertyValue(key).trim();
      const unit = ["°C", "mm", "cm"][measure];
      const values = months.map((m) => [m.mean, m.rain, m.maxSnow][measure]);
      const valid = months.map(
        (m) => [m.temperatureDays, m.rainDays, m.snowDays][measure],
      );
      const days = months.map((m) => {
        const [y, mo] = m.month.split("-").map(Number);
        return new Date(Date.UTC(y, mo, 0)).getUTCDate();
      });
      const labels = months.map((m) =>
        new Intl.DateTimeFormat(locale, {
          month: "short",
          timeZone: "UTC",
        }).format(new Date(m.month + "-01")),
      );
      chart.setOption(
        {
          animation: !reduced.matches,
          animationDuration: 180,
          animationDurationUpdate: 120,
          textStyle: { color: color("--ink"), fontFamily: "Arial, sans-serif" },
          aria: {
            enabled: true,
            label: {
              description:
                tr(measures[measure]) +
                ". " +
                tr(
                  "Exact values and observation coverage are in the table below.",
                ),
            },
          },
          grid: { left: 55, right: 18, top: 35, bottom: 42 },
          tooltip: {
            trigger: "axis",
            renderMode: "richText",
            confine: true,
            backgroundColor: color("--paper"),
            borderColor: color("--line"),
            textStyle: { color: color("--ink") },
            formatter: (params: unknown) => {
              const i = (params as { dataIndex: number }[])[0]?.dataIndex;
              if (i === undefined) return "";
              const v = values[i];
              return (
                months[i].month +
                "\n" +
                tr(measures[measure]) +
                ": " +
                (v === null
                  ? tr("Not available")
                  : (measure === 1 && months[i].traceDays ? "≥ " : "") +
                    new Intl.NumberFormat(locale, {
                      maximumFractionDigits: 1,
                    }).format(v) +
                    " " +
                    unit) +
                "\n" +
                valid[i] +
                "/" +
                days[i] +
                " " +
                tr("days")
              );
            },
          },
          xAxis: {
            type: "category",
            data: labels.map(
              (label, i) => label + (valid[i] < days[i] ? " *" : ""),
            ),
            axisLabel: { color: color("--muted"), interval: "auto" },
            axisLine: { lineStyle: { color: color("--line") } },
          },
          yAxis: {
            type: "value",
            name: unit,
            axisLabel: { color: color("--muted") },
            splitLine: { lineStyle: { color: color("--line") } },
          },
          series: [
            {
              type: measure === 0 ? "line" : "bar",
              connectNulls: false,
              smooth: false,
              symbolSize: 8,
              barMaxWidth: 32,
              lineStyle: { color: color("--accent"), width: 3 },
              itemStyle: { color: color("--accent") },
              data: values.map((v, i) => ({
                value: v,
                symbol: valid[i] < days[i] ? "emptyCircle" : "circle",
                itemStyle: { opacity: valid[i] < days[i] ? 0.6 : 1 },
              })),
            },
          ],
        },
        { notMerge: true },
      );
    };
    void import("@/lib/charts/runtime")
      .then(({ init }) => {
        if (disposed || !host.current) return;
        chart = init(host.current, undefined, { renderer: "svg" });
        render();
        resize = new ResizeObserver(() => chart?.resize());
        resize.observe(host.current);
        theme = new MutationObserver(render);
        theme.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ["class", "data-theme", "style"],
        });
        reduced.addEventListener("change", render);
      })
      .catch(() => {
        if (!disposed) setFailed(true);
      });
    return () => {
      disposed = true;
      resize?.disconnect();
      theme?.disconnect();
      reduced.removeEventListener("change", render);
      chart?.dispose();
    };
  }, [visible, months, measure, locale, tr]);
  return (
    <div className="weather-history-chart">
      <div
        className="weather-chart-options"
        role="group"
        aria-label={tr("Weather measure")}
      >
        {measures.map((label, i) => (
          <button
            type="button"
            className="secondary-button"
            aria-pressed={measure === i}
            onClick={() => setMeasure(i)}
            key={label}
          >
            {tr(label)}
          </button>
        ))}
      </div>
      <div
        ref={host}
        className="weather-chart-canvas"
        role="img"
        aria-label={tr(measures[measure])}
      />
      <p className="comparison-note">
        {tr(
          "An asterisk marks incomplete observation coverage. Gaps are missing data, not zero. Rainfall with trace amounts is a lower bound.",
        )}
      </p>
      <p className="comparison-note">
        {tr("Exact values and observation coverage are in the table below.")}
      </p>
      {failed && (
        <p role="status">{tr("Chart unavailable. Use the table below.")}</p>
      )}
    </div>
  );
});
