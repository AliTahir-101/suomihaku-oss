"use client";
import { useTranslation, useLocale } from "@/components/language-provider";

import { ChartTooltip } from "./chart-tooltip";
export function Composition({
  items,
  selected,
  onSelect,
  title,
  context,
  year,
  denominator,
  hint,
}: {
  items: Array<{ code: string; label: string; value: number | null }>;
  selected: string;
  onSelect: (code: string) => void;
  title: string;
  context: string;
  year: string;
  denominator?: number;
  hint?: string;
}) {
  const tr = useTranslation();
  const uiLocale = useLocale();
  if (items.some((i) => i.value === null))
    return (
      <p>
        {tr(
          "Composition chart unavailable where values are missing. See the exact table below.",
        )}
      </p>
    );
  const total = items.reduce((s, i) => s + i.value!, 0);
  if (total <= 0) return <p>{tr("No composition available.")}</p>;
  let offset = 0;
  const active = items.find((i) => i.code === selected) ?? items[0];
  return (
    <ChartTooltip
      floating
      describe={(code) => {
        const item = items.find((item) => item.code === code)!;
        return {
          name: context,
          metric: item.label,
          year,
          value:
            item.value!.toLocaleString(uiLocale, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            }) + tr("% of residents"),
        };
      }}
    >
      <div className="composition">
        <svg
          viewBox="0 0 200 200"
          role="group"
          aria-label={
            title +
            (hint
              ? ""
              : tr(" composition; select a segment to change its trend"))
          }
        >
          {items.map((item, i) => {
            const share = (item.value! / (denominator ?? total)) * 100,
              start = offset;
            offset += share;
            return (
              <circle
                key={item.code}
                data-point={item.code}
                style={{ pointerEvents: "stroke" }}
                cx="100"
                cy="100"
                r="70"
                fill="none"
                stroke={"var(--demographic-" + (i + 1) + ", var(--accent))"}
                strokeWidth={item.code === selected ? 25 : 20}
                pathLength="100"
                strokeDasharray={share + " " + (100 - share)}
                strokeDashoffset={-start}
                transform="rotate(-90 100 100)"
                tabIndex={0}
                role="button"
                aria-label={
                  item.label +
                  ": " +
                  item.value!.toLocaleString(uiLocale, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  }) +
                  (hint ? "%" : tr("%. Show trend"))
                }
                aria-pressed={item.code === selected}
                onClick={() => onSelect(item.code)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelect(item.code);
                  }
                }}
              />
            );
          })}
          <text
            x="100"
            y="96"
            textAnchor="middle"
            className="composition-value"
          >
            {active.value!.toLocaleString(uiLocale, {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            })}
            %
          </text>
          <text x="100" y="118" textAnchor="middle">
            {active.label}
          </text>
        </svg>
        <p>
          {hint ??
            tr(
              "Select a ring segment to explore its trend. Exact source values appear below; segment sizes use the rounded shares.",
            )}
        </p>
      </div>
    </ChartTooltip>
  );
}
