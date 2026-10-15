"use client";
import { useTranslation, useLocale } from "@/components/language-provider";

import { EChart } from "./echart";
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

  const active = items.find((i) => i.code === selected) ?? items[0];
  return (
    <div className="composition-echart">
      <EChart
        label={title}
        onSelect={(i) => {
          if (items[i]) onSelect(items[i].code);
        }}
        options={(c) => ({
          color: c.palette,
          aria: { enabled: true },
          tooltip: {
            trigger: "item",
            renderMode: "richText",
            confine: true,
            backgroundColor: c.paper,
            borderColor: c.line,
            textStyle: { color: c.ink },
            formatter: (params: unknown) => {
              const i = (params as { dataIndex: number }).dataIndex;
              const item = items[i];
              return item
                ? context +
                    " · " +
                    year +
                    "\n" +
                    item.label +
                    ": " +
                    item.value!.toLocaleString(uiLocale, {
                      maximumFractionDigits: 2,
                    }) +
                    "%"
                : "";
            },
          },
          series: [
            {
              type: "pie",
              radius: ["50%", "75%"],
              label: { show: false },
              selectedMode: "single",
              selectedOffset: 8,
              data: [
                ...items.map((i) => ({
                  name: i.label,
                  value: i.value,
                  selected: i.code === selected,
                })),
                ...(denominator && denominator > total
                  ? [
                      {
                        value: denominator - total,
                        name: "",
                        itemStyle: { color: c.line },
                        tooltip: { show: false },
                        emphasis: { disabled: true },
                        select: { disabled: true },
                      },
                    ]
                  : []),
              ],
            },
          ],
        })}
      />
      <p className="composition-selected">
        {active.label}:{" "}
        {active.value!.toLocaleString(uiLocale, { maximumFractionDigits: 2 })}%
      </p>
      <div className="composition-options" role="group" aria-label={title}>
        {items.map((item) => (
          <button
            type="button"
            className="text-link"
            key={item.code}
            aria-pressed={selected === item.code}
            onClick={() => onSelect(item.code)}
          >
            {item.label}:{" "}
            {item.value!.toLocaleString(uiLocale, { maximumFractionDigits: 2 })}
            %
          </button>
        ))}
      </div>
      <p>
        {hint ??
          tr(
            "Select a ring segment to explore its trend. Exact source values appear below; segment sizes use the rounded shares.",
          )}
      </p>
    </div>
  );
}
