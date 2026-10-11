"use client";
import { SearchableSelect } from "@/components/searchable-select";

import { ChartTooltip } from "./chart-tooltip";
import { useState } from "react";
import {
  namedLanguages,
  languageCell,
  languageShare,
  languageDisplay,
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
  const [selected, setSelected] = useState("fi");
  if (!snapshot)
    return (
      <section className="statistics-card">
        <h2>Named mother tongues</h2>
        <p>The detailed language snapshot is not available yet.</p>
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
  const label = namedLanguages.find((l) => l.code === selected)!.label;
  return (
    <section
      className="statistics-card named-languages"
      aria-label="Named mother tongues"
    >
      <p className="eyebrow">LANGUAGES, IN MORE DETAIL</p>
      <h2>More voices. A fuller picture.</h2>
      <p>
        {name} · {year}. Fifteen named mother tongues, including Urdu, Hindi and
        English.
      </p>
      <p className="fixture-notice">
        {snapshot.sourceMode === "fixture"
          ? "Captured official data · local preview"
          : "Published official-data snapshot"}{" "}
        · Table 11rm · Source updated {snapshot.sourceUpdatedAt.slice(0, 10)}
      </p>
      <div className="statistics-grid">
        <div>
          <label>
            Language history
            <SearchableSelect
              aria-label="Language history"
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
            >
              {namedLanguages.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </SearchableSelect>
          </label>
          <h3>
            {label} in {name}
          </h3>
          <p>Residents with {label} as their registered mother tongue</p>
          <p className="population-number">
            {languageDisplay(snapshot, area, year, selected)}
          </p>
          <p>
            {languageShare(snapshot, area, year, selected) === null
              ? "Percentage unavailable"
              : languageShare(snapshot, area, year, selected)!.toFixed(2) +
                "% of residents"}
            . Percentages use the population of the same area and year.
          </p>
          <ChartTooltip
            key={area + selected}
            describe={(period) => ({
              name,
              metric: label + " registered mother tongue",
              year: period,
              value:
                languageDisplay(snapshot, area, period, selected) +
                (languageCell(snapshot, area, period, selected)[1] ===
                "suppressed"
                  ? " (confidential)"
                  : languageShare(snapshot, area, period, selected) === null
                    ? ""
                    : " residents"),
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
                        ? "Withheld"
                        : share === null
                          ? "Unavailable"
                          : share.toFixed(2) + "%"}
                    </strong>
                  </div>
                );
              })}
            </div>
          </ChartTooltip>
          <p>
            Bars share a 0–{scaleMax}% scale for this language and area.
            Withheld values are never treated as zero.
          </p>
          <p>
            Counts below 10 are confidential in this table. “Withheld” is not
            zero. The selected language list is not exhaustive; no
            remaining-language count is inferred.
          </p>
        </div>
        <div
          className="table-scroll"
          role="region"
          aria-label="Named-language values"
          tabIndex={0}
        >
          <table>
            <caption>
              Registered mother tongues · {name} · {year} · Highest share first
            </caption>
            <thead>
              <tr>
                <th scope="col">Language</th>
                <th scope="col">People</th>
                <th scope="col">Share</th>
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
                        {l.label}
                      </button>
                    </th>
                    <td>{languageDisplay(snapshot, area, year, l.code)}</td>
                    <td>
                      {status === "suppressed"
                        ? "Withheld"
                        : value === null
                          ? "Unavailable"
                          : value.toFixed(2) + "%"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <p>
        Statistics Finland,{" "}
        <a
          className="text-link"
          href="https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11rm.px/"
        >
          table 11rm
        </a>
        , CC BY 4.0. Registered mother tongue is different from proficiency or
        nationality. This table may have a different revision date from the
        four-group overview.
      </p>
      <details>
        <summary>Detailed language snapshot</summary>
        <p>
          Retrieved {snapshot.retrievedAt.slice(0, 10)} · Last checked{" "}
          {snapshot.lastCheckedAt?.slice(0, 10) ?? "Unknown"}
        </p>
        <code>{snapshot.versionId}</code>
      </details>
    </section>
  );
}
