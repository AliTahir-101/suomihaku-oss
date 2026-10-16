"use client";
import { compareAdvertisedRent } from "@/lib/statistics/rent-estimate";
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
  const [advertisedRent, setAdvertisedRent] = useState("");
  const [custom, setCustom] = useState(false);
  const area = Number(size);
  const valid =
    size.trim() !== "" && Number.isFinite(area) && area >= 10 && area <= 500;
  const money = (v: number, digits = 0) =>
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency: "EUR",
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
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
          <p className="comparison-note" data-testid="rent-area-note">
            {tr(
              "Changing the room type changes the average rate, not your floor area. Different room types describe different groups of homes.",
            )}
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
          <details>
            <summary>{tr("How to interpret this estimate")}</summary>
            <p className="chart-description">
              {tr(
                "This is a municipality-wide room-category average multiplied by your chosen area, not the observed average rent of flats with that exact area. We do not have neighbourhood or building-condition adjustments.",
              )}
            </p>
            <p className="chart-description">
              {tr(
                "The source includes water and heating charges, but excludes electricity and charges such as sauna or laundry. Check what the actual rental agreement includes.",
              )}
            </p>
            <a
              className="text-link"
              href="https://www.kela.fi/calculators"
              rel="noreferrer"
            >
              {tr(
                "Kela calculators: estimate housing support, not market rent",
              )}
            </a>
          </details>
          {!valid ? (
            <p role="status">
              {tr("Enter a floor area between 10 and 500 m².")}
            </p>
          ) : (
            <>
              <h3>
                {tr("Illustrative monthly rent")} · {size} m² · {flatType}
              </h3>
              <EChart
                label={tr("Illustrative monthly rent")}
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
                      typeof v === "number"
                        ? `${money(v)} (${(v / area).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €/m² × ${area.toLocaleString(locale)} m²)`
                        : tr("Unavailable"),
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
              <details className="advertised-rent-comparison">
                <summary>{tr("Compare an advertised rent")}</summary>
                <p className="chart-description">
                  {tr(
                    "Compare the same advertised flat with the selected municipalities. Use the floor area above and check that the room type matches the listing. No personal details are stored.",
                  )}
                </p>
                <div className="rent-custom-size">
                  <label htmlFor="advertised-monthly-rent">
                    {tr("Advertised monthly rent (€)")}
                  </label>
                  <input
                    id="advertised-monthly-rent"
                    type="number"
                    min="0.01"
                    step="any"
                    value={advertisedRent}
                    onChange={(e) => setAdvertisedRent(e.target.value)}
                    aria-invalid={
                      advertisedRent.trim() !== "" &&
                      (!Number.isFinite(Number(advertisedRent)) ||
                        Number(advertisedRent) <= 0)
                    }
                    aria-describedby="advertised-rent-basis"
                  />
                </div>
                <p id="advertised-rent-basis" className="chart-description">
                  {tr(
                    "For a closer comparison, include water and heating charges if known. If they are unknown, the comparison is approximate. Exclude electricity, parking and other separately charged services.",
                  )}
                </p>
                {advertisedRent.trim() !== "" &&
                  (Number.isFinite(Number(advertisedRent)) &&
                  Number(advertisedRent) > 0 ? (
                    <>
                      <p data-testid="advertised-rate-formula">
                        {tr("Your rent per m²")}:{" "}
                        {money(Number(advertisedRent), 2)} ÷{" "}
                        {area.toLocaleString(locale)} m² ={" "}
                        {(Number(advertisedRent) / area).toLocaleString(
                          locale,
                          {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          },
                        )}{" "}
                        €/m²
                      </p>
                      <table>
                        <thead>
                          <tr>
                            <th>{tr("Municipality")}</th>
                            <th>
                              {tr("Comparison with the published average")}
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((r) => {
                            const result = compareAdvertisedRent(
                              Number(advertisedRent),
                              area,
                              r.rate,
                            );
                            return (
                              <tr key={r.code}>
                                <th scope="row">{r.name}</th>
                                <td>
                                  {result ? (
                                    <>
                                      <strong>
                                        {Math.abs(result.percent) > 0 &&
                                        Math.abs(result.percent) < 0.1
                                          ? "<" + (0.1).toLocaleString(locale)
                                          : Math.abs(
                                              result.percent,
                                            ).toLocaleString(locale, {
                                              maximumFractionDigits: 1,
                                            })}
                                        %{" "}
                                        {tr(
                                          result.percent > 0
                                            ? "above the average"
                                            : result.percent < 0
                                              ? "below the average"
                                              : "at the average",
                                        )}
                                      </strong>
                                      <div className="chart-description">
                                        {tr("Percentage difference")}: ((
                                        {result.rate.toLocaleString(locale, {
                                          maximumFractionDigits: 4,
                                        })}{" "}
                                        ÷ {r.rate!.toLocaleString(locale)}) − 1)
                                        × 100
                                      </div>
                                    </>
                                  ) : (
                                    r.missing
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      <p className="chart-description">
                        {tr(
                          "Above or below the average does not mean overpriced or underpriced. This benchmark mixes properties of different ages, conditions and locations; it is not a valuation or a housing-benefit calculation. Calculations use unrounded values; displayed amounts are rounded.",
                        )}
                      </p>
                    </>
                  ) : (
                    <p role="status">
                      {tr("Enter a monthly rent greater than zero.")}
                    </p>
                  ))}
              </details>
              <details data-testid="rent-estimate-values">
                <summary>{tr("Exact values")}</summary>
                <table>
                  <thead>
                    <tr>
                      <th>{tr("Municipality")}</th>
                      <th>{tr("Illustrative monthly rent")}</th>
                      <th>{tr("Calculation")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {values.map((r) => (
                      <tr key={r.code}>
                        <th scope="row">{r.name}</th>
                        <td>
                          {r.estimate === null ? r.missing : money(r.estimate)}
                        </td>
                        <td>
                          {r.rate === null
                            ? r.missing
                            : `${r.rate.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €/m² × ${area.toLocaleString(locale)} m²`}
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
