"use client";
import { useState } from "react";
import { EChart } from "./echart";
import { useLocale, useTranslation } from "@/components/language-provider";

export function RentEstimate({
  rows,
  period,
  flatType,
}: {
  rows: { code: string; name: string; rate: number | null; missing: string }[];
  period: string;
  flatType: string;
}) {
  const tr = useTranslation(),
    locale = useLocale();
  const [open, setOpen] = useState(false);
  const [size, setSize] = useState("50");
  const [custom, setCustom] = useState(false);
  const area = Number(size);
  const valid =
    size.trim() !== "" && Number.isFinite(area) && area >= 10 && area <= 500;
  const money = (v: number) =>
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency: "EUR",
      maximumFractionDigits: 0,
    }).format(v);
  const values = rows.map((r) => ({
    ...r,
    estimate: valid && r.rate !== null ? r.rate * area : null,
  }));
  return (
    <details
      className="rent-estimate"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>{tr("Estimate rent for a flat")}</summary>
      {open && (
        <>
          <p className="chart-description" data-testid="estimate-flat-type">
            {tr("Flat type")}: {flatType} · {period}
          </p>
          <div
            className="rent-size-presets"
            role="group"
            aria-label={tr("Floor area (m²)")}
          >
            {["30", "40", "50", "70"].map((preset) => (
              <button
                type="button"
                key={preset}
                aria-pressed={!custom && size === preset}
                onClick={() => {
                  setSize(preset);
                  setCustom(false);
                }}
              >
                {preset} m²
              </button>
            ))}
            <button
              type="button"
              aria-pressed={custom}
              onClick={() => setCustom(true)}
            >
              {tr("Custom size")}
            </button>
          </div>
          {custom && (
            <div className="rent-custom-size">
              <label htmlFor="rent-floor-area">{tr("Floor area (m²)")}</label>
              <input
                id="rent-floor-area"
                type="number"
                min="10"
                max="500"
                step="any"
                value={size}
                onChange={(e) => setSize(e.target.value)}
                aria-invalid={!valid}
                aria-describedby="rent-estimate-note"
              />
            </div>
          )}
          <p id="rent-estimate-note" className="chart-description">
            {tr(
              "Estimate = published average rent per m² × floor area, using the selected flat type and quarter. Not a rental offer or a prediction; additional charges are not estimated.",
            )}
          </p>
          <p className="chart-description">
            {tr(
              "Actual rents vary by neighbourhood, building and condition. Residential flats only; not commercial premises.",
            )}
          </p>
          {!valid ? (
            <p role="status">
              {tr("Enter a floor area between 10 and 500 m².")}
            </p>
          ) : (
            <>
              <h3>
                {tr("Estimated monthly rent")} · {period}
              </h3>
              <EChart
                label={tr("Estimated monthly rent")}
                height={300}
                options={(theme) => ({
                  legend: {
                    type: "scroll",
                    top: 0,
                    textStyle: { color: theme.ink },
                  },
                  grid: { top: 60, bottom: 40, left: 65, right: 20 },
                  tooltip: {
                    trigger: "axis",
                    confine: true,
                    valueFormatter: (v: unknown) =>
                      typeof v === "number" ? money(v) : tr("Unavailable"),
                  },
                  xAxis: {
                    type: "category",
                    data: [size + " m²"],
                    axisLabel: { color: theme.muted },
                  },
                  yAxis: {
                    type: "value",
                    min: 0,
                    name: "€",
                    axisLabel: { color: theme.muted },
                    splitLine: { lineStyle: { color: theme.line } },
                  },
                  series: values.map((r) => ({
                    id: r.code,
                    name: r.name,
                    type: "bar",
                    barMaxWidth: 65,
                    data: [r.estimate],
                    label: {
                      show: true,
                      position: "top",
                      color: theme.ink,
                      formatter: (p: { value: unknown }) =>
                        typeof p.value === "number" ? money(p.value) : "",
                    },
                  })),
                })}
              />
              {values
                .filter((r) => r.estimate === null)
                .map((r) => (
                  <p className="chart-description" key={r.code}>
                    {r.name}: {r.missing}
                  </p>
                ))}
              <details>
                <summary>{tr("Exact values")}</summary>
                <table>
                  <thead>
                    <tr>
                      <th>{tr("Municipality")}</th>
                      <th>{tr("Estimated monthly rent")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {values.map((r) => (
                      <tr key={r.code}>
                        <th scope="row">{r.name}</th>
                        <td>
                          {r.estimate === null ? r.missing : money(r.estimate)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </>
          )}
        </>
      )}
    </details>
  );
}
