"use client";
import { EChart } from "./echart";
import { useLocale, useTranslation } from "../language-provider";
export function SeriesChart({
  label,
  periods,
  series,
  percent = false,
  digits = 0,
  minimum = 0,
  maximum,
  bars = false,
}: {
  label: string;
  periods: string[];
  series: { name: string; values: (number | null)[] }[];
  percent?: boolean;
  digits?: number;
  minimum?: number;
  maximum?: number;
  bars?: boolean;
}) {
  const locale = useLocale(),
    tr = useTranslation();
  const format = (v: number | null) =>
    v === null
      ? tr("Unavailable")
      : new Intl.NumberFormat(locale, {
          maximumFractionDigits: digits,
          minimumFractionDigits: digits,
        }).format(v) + (percent ? "%" : "");
  return (
    <EChart
      label={label}
      options={(c) => ({
        color: c.palette,
        textStyle: { color: c.ink },
        aria: { enabled: true },
        grid: { left: 75, right: 20, top: 20, bottom: 40 },
        tooltip: {
          trigger: "axis",
          renderMode: "richText",
          confine: true,
          backgroundColor: c.paper,
          borderColor: c.line,
          textStyle: { color: c.ink },
          formatter: (params: unknown) => {
            const i = (params as { dataIndex: number }[])[0]?.dataIndex;
            return i === undefined
              ? ""
              : periods[i] +
                  "\n" +
                  series
                    .map((s) => s.name + ": " + format(s.values[i]))
                    .join("\n");
          },
        },
        xAxis: {
          type: "category",
          data: periods,
          axisLabel: { color: c.muted },
          axisLine: { lineStyle: { color: c.line } },
        },
        yAxis: {
          type: "value",
          min: minimum,
          max: maximum,
          minInterval: percent ? undefined : 1,
          axisLabel: {
            color: c.muted,
            formatter: (v: number) =>
              new Intl.NumberFormat(locale, {
                maximumFractionDigits: digits,
              }).format(v) + (percent ? "%" : ""),
          },
          splitLine: { lineStyle: { color: c.line } },
        },
        series: series.map((s, i) => ({
          name: s.name,
          type: bars ? "bar" : "line",
          data: s.values,
          connectNulls: false,
          smooth: false,
          symbolSize: 6,
          barMaxWidth: 32,
          lineStyle: {
            width: 2.5,
            type: (["solid", "dashed", "dotted"] as const)[i % 3],
          },
        })),
      })}
    />
  );
}
