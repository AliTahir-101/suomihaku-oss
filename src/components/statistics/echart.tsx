"use client";
import { useEffect, useRef, useState } from "react";
import type { EChartsType, EChartsCoreOption } from "echarts/core";
import { useTranslation } from "../language-provider";
export type ChartColors = {
  ink: string;
  muted: string;
  paper: string;
  line: string;
  accent: string;
  palette: string[];
};
export function EChart({
  label,
  options,
  onSelect,
  height,
  onZoom,
}: {
  onZoom?: (start: number, end: number) => void;
  height?: number;
  label: string;
  options: (colors: ChartColors) => EChartsCoreOption;
  onSelect?: (index: number) => void;
}) {
  const host = useRef<HTMLDivElement>(null),
    chart = useRef<EChartsType | null>(null);
  const current = useRef({ options, onSelect, onZoom });
  const [visible, setVisible] = useState(false),
    [failed, setFailed] = useState(false);
  const tr = useTranslation();
  useEffect(() => {
    current.current = { options, onSelect, onZoom };
  }, [options, onSelect, onZoom]);
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "150px" },
    );
    if (host.current) observer.observe(host.current);
    return () => observer.disconnect();
  }, []);
  const draw = () => {
    if (!host.current || !chart.current) return;
    const css = getComputedStyle(host.current),
      c = (key: string) => css.getPropertyValue(key).trim();
    const previousLegend = (
      chart.current.getOption()?.legend as
        { selected?: Record<string, boolean> }[] | undefined
    )?.[0]?.selected;
    chart.current.setOption(
      {
        animation: !matchMedia("(prefers-reduced-motion: reduce)").matches,
        animationDuration: 150,
        animationDurationUpdate: 100,
        ...current.current.options({
          ink: c("--ink"),
          muted: c("--muted"),
          paper: c("--paper"),
          line: c("--line"),
          accent: c("--accent"),
          palette: Array.from(
            { length: 10 },
            (_, i) => c(`--demographic-${i + 1}`) || c("--accent"),
          ),
        }),
      },
      { notMerge: true },
    );
    // Preserve user series visibility across theme, clock and selected-hour updates.
    if (previousLegend && chart.current.getOption()?.legend) {
      chart.current.setOption({ legend: { selected: previousLegend } });
    }
  };
  const drawRef = useRef(draw);
  useEffect(() => {
    drawRef.current = draw;
    draw();
  });
  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    let resize: ResizeObserver | undefined, theme: MutationObserver | undefined;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)"),
      update = () => drawRef.current();
    void import("@/lib/charts/runtime")
      .then(({ init }) => {
        if (cancelled || !host.current) return;
        chart.current = init(host.current, undefined, { renderer: "svg" });
        chart.current.on("click", (event) => {
          if (typeof event.dataIndex === "number")
            current.current.onSelect?.(event.dataIndex);
        });
        chart.current.on("datazoom", () => {
          const zoom = (
            chart.current?.getOption().dataZoom as
              { start: number; end: number }[] | undefined
          )?.[0];
          if (zoom) current.current.onZoom?.(zoom.start, zoom.end);
        });
        update();
        resize = new ResizeObserver(() => chart.current?.resize());
        resize.observe(host.current);
        theme = new MutationObserver(update);
        theme.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ["data-theme", "class", "style"],
        });
        reduced.addEventListener("change", update);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      resize?.disconnect();
      theme?.disconnect();
      reduced.removeEventListener("change", update);
      chart.current?.dispose();
      chart.current = null;
    };
  }, [visible]);
  return (
    <>
      <div
        ref={host}
        className="shared-echart"
        style={height ? { height } : undefined}
        role="img"
        aria-label={label}
      />
      {failed && (
        <p role="status">{tr("Chart unavailable. Use the table below.")}</p>
      )}
    </>
  );
}
