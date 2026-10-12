"use client";
import { useTranslation, useLocale } from "@/components/language-provider";

import { SearchableSelect } from "@/components/searchable-select";

import { useState } from "react";
import { ChartTooltip } from "./chart-tooltip";
import { CompareShares } from "./compare-shares";
import { TopLanguages } from "./top-languages";
import type { LanguageSnapshot } from "@/lib/statistics/languages";
import { Composition } from "./composition";
import {
  ageIndicators,
  languageIndicators,
  type DemographicKind,
} from "@/lib/statistics/indicators";
import {
  demographicShare,
  demographicValue,
  type DemographicSnapshot,
} from "@/lib/statistics/demographics";
function Profile({
  kind,
  snapshot,
  area,
  name,
  year,
  languages,
}: {
  kind: DemographicKind;
  snapshot: DemographicSnapshot | null;
  area: string;
  name: string;
  year: string;
  languages?: LanguageSnapshot | null;
}) {
  const tr = useTranslation();
  const uiLocale = useLocale();
  const shareText = (v: number | null, digits = 1) =>
    v === null
      ? tr("Unavailable")
      : v.toLocaleString(uiLocale, {
          minimumFractionDigits: digits,
          maximumFractionDigits: digits,
        }) + "%";
  const numberText = (v: string | null) =>
    v === null
      ? tr("Unavailable")
      : Number(v).toLocaleString(uiLocale, { maximumFractionDigits: 0 });

  const items = (kind === "age" ? ageIndicators : languageIndicators).map(
    (item) => ({ ...item, label: tr(item.label) }),
  );
  const [selected, setSelected] = useState<string>(items.at(-1)!.code);
  const [compare, setCompare] = useState(false);
  const title =
    kind === "age" ? tr("Age groups") : tr("Registered mother tongue");
  const groupName = items.find((i) => i.code === selected)!.label;
  const decimals = kind === "age" ? 1 : 2;
  const available = snapshot?.years.includes(year);
  const points = (snapshot?.years ?? []).map((period) => ({
    period,
    value: demographicShare(snapshot, area, period, selected),
  }));
  const x = (i: number) => 40 + (i * 490) / Math.max(1, points.length - 1);
  const segments: string[] = [];
  let segment = "";
  for (let i = 0; i < points.length; i++) {
    const value = points[i].value;
    if (value === null) {
      if (segment) segments.push(segment);
      segment = "";
    } else segment += (segment ? "L" : "M") + x(i) + "," + (160 - value * 1.25);
  }
  if (segment) segments.push(segment);
  return (
    <section className="statistics-card demographic-profile" aria-label={title}>
      <p className="eyebrow">
        {kind === "age"
          ? tr("PEOPLE AT DIFFERENT LIFE STAGES")
          : tr("LANGUAGE IN THE COMMUNITY")}
      </p>
      <h2>{title}</h2>
      <p className="chart-description">
        {name} {tr("· 31 December")} {year}
      </p>
      {!snapshot ? (
        <p role="status">
          {tr(
            "This demographic snapshot has not been published yet. Population data remains available.",
          )}
        </p>
      ) : (
        <>
          {!available && (
            <p role="status">
              {tr("This dataset has no published figures for")} {year}
              {tr(". Choose another reference year.")}
            </p>
          )}
          {snapshot.sourceMode === "fixture" && (
            <p className="fixture-notice">
              {tr("Captured official data · local preview")}
            </p>
          )}
          {kind === "language" ? (
            <TopLanguages
              snapshot={languages ?? null}
              area={area}
              name={name}
              year={year}
            />
          ) : (
            <Composition
              title={title}
              context={name}
              year={year}
              selected={selected}
              onSelect={setSelected}
              items={items.map((item) => ({
                ...item,
                value: demographicShare(snapshot, area, year, item.code),
              }))}
            />
          )}
          <ChartTooltip
            describe={(code) => ({
              name,
              metric: items.find((item) => item.code === code)!.label,
              year,
              value:
                shareText(
                  demographicShare(snapshot, area, year, code),
                  decimals,
                ) + tr(" of residents"),
            })}
          >
            <div
              className="demographic-bars"
              role="group"
              aria-label={
                title +
                tr(" shares in ") +
                name +
                tr(". Exact values follow in the table.")
              }
            >
              {items.map((item, i) => {
                const value = demographicShare(snapshot, area, year, item.code);
                return (
                  <div
                    key={item.code}
                    className="demographic-bar-row"
                    data-point={item.code}
                    tabIndex={0}
                    role="img"
                    aria-label={item.label + ": " + shareText(value, decimals)}
                  >
                    <div>
                      <span>{item.label}</span>
                      <strong>{shareText(value, decimals)}</strong>
                    </div>
                    <div className="demographic-track">
                      <span
                        style={{
                          width: (value ?? 0) + "%",
                          background: "var(--demographic-" + (i + 1) + ")",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </ChartTooltip>
          {kind === "age" && (
            <p className="chart-description">
              {tr(
                "This source publishes age-group percentages, not exact counts. Counts cannot be recovered exactly from these rounded shares.",
              )}
            </p>
          )}
          <table>
            <caption>
              {title} · {name} · {year}
            </caption>
            <thead>
              <tr>
                <th scope="col">{tr("Group")}</th>
                {kind === "language" && <th scope="col">{tr("People")}</th>}
                <th scope="col">{tr("Share")}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.code}>
                  <th scope="row">{i.label}</th>
                  {kind === "language" && (
                    <td>
                      {numberText(
                        demographicValue(snapshot, area, year, i.code),
                      )}
                    </td>
                  )}
                  <td>
                    {shareText(
                      demographicShare(snapshot, area, year, i.code),
                      decimals,
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <button
            type="button"
            className="comparison-toggle"
            aria-pressed={compare}
            onClick={() => setCompare(!compare)}
          >
            {compare
              ? tr("Show single-group trend")
              : tr("Compare groups with a line chart")}
          </button>
          {compare ? (
            <CompareShares
              snapshot={snapshot}
              area={area}
              name={name}
              items={items}
              digits={decimals}
            />
          ) : (
            <>
              <label className="demographic-trend-label">
                {kind === "age" ? tr("Age trend") : tr("Language trend")}
                <SearchableSelect
                  aria-label={
                    kind === "age" ? tr("Age trend") : tr("Language trend")
                  }
                  value={selected}
                  onChange={(e) => setSelected(e.target.value)}
                >
                  {items.map((i) => (
                    <option key={i.code} value={i.code}>
                      {i.label}
                    </option>
                  ))}
                </SearchableSelect>
              </label>
              <h3>
                {groupName} {tr("over time")}
              </h3>
              <ChartTooltip
                key={selected + area}
                describe={(period) => ({
                  name,
                  metric: groupName,
                  year: period,
                  value:
                    shareText(
                      points.find((p) => p.period === period)?.value ?? null,
                      decimals,
                    ) + tr(" of residents"),
                })}
              >
                <svg
                  className="population-chart"
                  viewBox="0 0 560 195"
                  role="group"
                  aria-label={
                    groupName +
                    tr(
                      " share over time, from 0 to 100 percent. Exact values below.",
                    )
                  }
                >
                  {[0, 50, 100].map((v) => (
                    <g key={v}>
                      <line
                        className="chart-grid"
                        x1="40"
                        x2="530"
                        y1={160 - v * 1.25}
                        y2={160 - v * 1.25}
                      />
                      <text x="34" y={164 - v * 1.25} textAnchor="end">
                        {v}%
                      </text>
                    </g>
                  ))}
                  {segments.map((d, i) => (
                    <path className="trend-line" d={d} key={i} />
                  ))}
                  {points.map((p, i) => (
                    <g key={p.period}>
                      {p.value !== null && (
                        <circle
                          data-point={p.period}
                          tabIndex={0}
                          role="img"
                          aria-label={
                            p.period + ": " + shareText(p.value, decimals)
                          }
                          className="trend-dot"
                          r={p.period === year ? 5 : 3}
                          cx={x(i)}
                          cy={160 - p.value * 1.25}
                        />
                      )}
                      <text x={x(i)} y="184" textAnchor="middle">
                        {p.period}
                      </text>
                    </g>
                  ))}
                </svg>
              </ChartTooltip>
              <details>
                <summary>
                  {groupName}
                  {tr(": exact trend values")}
                </summary>
                <table>
                  <caption>
                    {groupName} {tr("· share of residents")}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">{tr("Year")}</th>
                      <th scope="col">{tr("Share")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {points.map((p) => (
                      <tr key={p.period}>
                        <th scope="row">{p.period}</th>
                        <td>{shareText(p.value, decimals)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </>
          )}
          <p className="chart-description">
            {kind === "age"
              ? tr(
                  "Age in completed years at 31 December. Published shares are rounded to one decimal place and may total 99.9% or 100.1%. Age bands do not describe employment status.",
                )
              : tr(
                  "Registered mother tongue, not all languages a person speaks, proficiency, nationality or ethnicity. Other mother tongues means languages other than Finnish, Swedish and Sámi. Shares use the population total from this same language snapshot; missing categories are never inferred.",
                )}
          </p>
          <p className="demographic-source">
            {tr("Statistics Finland · 11ra · CC BY 4.0")}
            <br />
            {tr("Source updated")} {snapshot.sourceUpdatedAt.slice(0, 10)}{" "}
            {tr("· Retrieved")} {snapshot.retrievedAt.slice(0, 10)}{" "}
            {tr("· Checked")}{" "}
            {snapshot.lastCheckedAt?.slice(0, 10) ?? tr("Unknown")}
          </p>
          <details>
            <summary>
              {title} {tr("snapshot reference")}
            </summary>
            <code>{snapshot.versionId}</code>
          </details>
        </>
      )}
    </section>
  );
}
export function DemographicProfiles({
  age,
  language,
  area,
  name,
  year,
  languages,
}: {
  age: DemographicSnapshot | null;
  language: DemographicSnapshot | null;
  area: string;
  name: string;
  year: string;
  languages?: LanguageSnapshot | null;
}) {
  return (
    <div className="statistics-grid demographic-grid">
      <Profile kind="age" snapshot={age} area={area} name={name} year={year} />
      <Profile
        kind="language"
        languages={languages}
        snapshot={language}
        area={area}
        name={name}
        year={year}
      />
    </div>
  );
}
