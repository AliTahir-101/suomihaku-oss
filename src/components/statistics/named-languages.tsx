"use client";
import { useTranslation, useLocale } from "@/components/language-provider";

import { SearchableSelect } from "@/components/searchable-select";

import { ChartTooltip } from "./chart-tooltip";
import { useState } from "react";
import {
  namedLanguages,
  languageCell,
  languageShare,
  type LanguageSnapshot,
} from "@/lib/statistics/languages";
export function NamedLanguages({
  snapshot,
  area,
  name,
  year,
}: {
  snapshot: LanguageSnapshot | null;
  area: string;
  name: string;
  year: string;
}) {
  const tr = useTranslation();
  const uiLocale = useLocale();
  const languageDisplay = (
    s: LanguageSnapshot | null,
    a: string,
    y: string,
    code: string,
  ) => {
    const [v, status] = languageCell(s, a, y, code);
    return status === "suppressed"
      ? tr("Withheld")
      : v === null
        ? tr("Unavailable")
        : Number(v).toLocaleString(uiLocale, { maximumFractionDigits: 0 });
  };
  const [selected, setSelected] = useState("fi");
  if (!snapshot)
    return (
      <section className="statistics-card">
        <h2>{tr("Named mother tongues")}</h2>
        <p>{tr("The detailed language snapshot is not available yet.")}</p>
      </section>
    );
  const scaleMax = Math.min(
    100,
    Math.max(
      1,
      Math.ceil(
        Math.max(
          ...snapshot.years.map(
            (y) => languageShare(snapshot, area, y, selected) ?? 0,
          ),
        ) * 1.1,
      ),
    ),
  );
  const sortedLanguages = [...namedLanguages].sort((a, b) => {
    const left = languageShare(snapshot, area, year, a.code);
    const right = languageShare(snapshot, area, year, b.code);
    return (right ?? -1) - (left ?? -1) || a.label.localeCompare(b.label, "en");
  });
  const label = tr(namedLanguages.find((l) => l.code === selected)!.label);
  return (
    <section
      className="statistics-card named-languages"
      aria-label={tr("Named mother tongues")}
    >
      <p className="eyebrow">{tr("LANGUAGES, IN MORE DETAIL")}</p>
      <h2>{tr("More voices. A fuller picture.")}</h2>
      <p>
        {name} · {year}{" "}
        {tr(
          ". Fifteen named mother tongues, including Urdu, Hindi and English.",
        )}
      </p>
      <p className="fixture-notice">
        {snapshot.sourceMode === "fixture"
          ? tr("Captured official data · local preview")
          : tr("Published official-data snapshot")}{" "}
        {tr("· Table 11rm · Source updated")}{" "}
        {snapshot.sourceUpdatedAt.slice(0, 10)}
      </p>
      <div className="statistics-grid">
        <div>
          <label>
            {tr("Language history")}
            <SearchableSelect
              aria-label={tr("Language history")}
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
            >
              {namedLanguages.map((l) => (
                <option key={l.code} value={l.code}>
                  {tr(l.label)}
                </option>
              ))}
            </SearchableSelect>
          </label>
          <h3>
            {label} {tr("in")} {name}
          </h3>
          <p>
            {tr("Residents with")} {label}{" "}
            {tr("as their registered mother tongue")}
          </p>
          <p className="population-number">
            {languageDisplay(snapshot, area, year, selected)}
          </p>
          <p>
            {languageShare(snapshot, area, year, selected) === null
              ? tr("Percentage unavailable")
              : languageShare(snapshot, area, year, selected)!.toLocaleString(
                  uiLocale,
                  { minimumFractionDigits: 2, maximumFractionDigits: 2 },
                ) + tr("% of residents")}
            {tr(". Percentages use the population of the same area and year.")}
          </p>
          <ChartTooltip
            key={area + selected}
            describe={(period) => ({
              name,
              metric: label + tr(" registered mother tongue"),
              year: period,
              value:
                languageDisplay(snapshot, area, period, selected) +
                (languageCell(snapshot, area, period, selected)[1] ===
                "suppressed"
                  ? tr(" (confidential)")
                  : languageShare(snapshot, area, period, selected) === null
                    ? ""
                    : tr(" residents")),
            })}
          >
            <div className="language-history">
              {snapshot.years.map((y) => {
                const share = languageShare(snapshot, area, y, selected),
                  status = languageCell(snapshot, area, y, selected)[1];
                return (
                  <div
                    key={y}
                    data-point={y}
                    tabIndex={0}
                    role="img"
                    aria-label={
                      label +
                      ", " +
                      y +
                      ": " +
                      languageDisplay(snapshot, area, y, selected)
                    }
                  >
                    <span>{y}</span>
                    <div className="demographic-track">
                      <span
                        style={{
                          width: ((share ?? 0) / scaleMax) * 100 + "%",
                          background: "var(--population-3)",
                        }}
                      />
                    </div>
                    <strong>
                      {status === "suppressed"
                        ? tr("Withheld")
                        : share === null
                          ? tr("Unavailable")
                          : share.toLocaleString(uiLocale, {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            }) + "%"}
                    </strong>
                  </div>
                );
              })}
            </div>
          </ChartTooltip>
          <p>
            {tr("Bars share a 0–")} {scaleMax}{" "}
            {tr(
              "% scale for this language and area. Withheld values are never treated as zero.",
            )}
          </p>
          <p>
            {tr(
              "Counts below 10 are confidential in this table. “Withheld” is not zero. The selected language list is not exhaustive; no remaining-language count is inferred.",
            )}
          </p>
        </div>
        <div
          className="table-scroll"
          role="region"
          aria-label={tr("Named-language values")}
          tabIndex={0}
        >
          <table>
            <caption>
              {tr("Registered mother tongues ·")} {name} · {year}{" "}
              {tr("· Highest share first")}
            </caption>
            <thead>
              <tr>
                <th scope="col">{tr("Language")}</th>
                <th scope="col">{tr("People")}</th>
                <th scope="col">{tr("Share")}</th>
              </tr>
            </thead>
            <tbody>
              {sortedLanguages.map((l) => {
                const value = languageShare(snapshot, area, year, l.code),
                  status = languageCell(snapshot, area, year, l.code)[1];
                return (
                  <tr key={l.code}>
                    <th scope="row">
                      <button
                        className="text-link"
                        onClick={() => setSelected(l.code)}
                      >
                        {tr(l.label)}
                      </button>
                    </th>
                    <td>{languageDisplay(snapshot, area, year, l.code)}</td>
                    <td>
                      {status === "suppressed"
                        ? tr("Withheld")
                        : value === null
                          ? tr("Unavailable")
                          : value.toLocaleString(uiLocale, {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            }) + "%"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <p>
        {tr("Statistics Finland,")}{" "}
        <a
          className="text-link"
          href="https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11rm.px/"
        >
          {tr("table 11rm")}
        </a>{" "}
        {tr(
          ", CC BY 4.0. Registered mother tongue is different from proficiency or nationality. This table may have a different revision date from the four-group overview.",
        )}
      </p>
      <details>
        <summary>{tr("Detailed language snapshot")}</summary>
        <p>
          {tr("Retrieved")} {snapshot.retrievedAt.slice(0, 10)}{" "}
          {tr("· Last checked")}{" "}
          {snapshot.lastCheckedAt?.slice(0, 10) ?? tr("Unknown")}
        </p>
        <code>{snapshot.versionId}</code>
      </details>
    </section>
  );
}
