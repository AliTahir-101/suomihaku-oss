"use client";
import { safetyMetrics } from "@/lib/statistics/safety";
import { weatherMetrics } from "@/lib/weather/comparison";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { comparisonMetrics } from "@/lib/statistics/comparison";
import { SearchableSelect } from "@/components/searchable-select";
import { useTranslation, useLocale } from "@/components/language-provider";
export function ComparisonFilters({
  codes,
  year,
  years,
  places,
  measures,
  languages,
  languageOptions,
  safetyPreview = false,
}: {
  safetyPreview?: boolean;
  measures: string[];
  languages: string[];
  languageOptions: { code: string; label: string }[];
  codes: string[];
  year: string;
  years: string[];
  places: { code: string; name: string }[];
}) {
  const tr = useTranslation(),
    locale = useLocale(),
    router = useRouter();
  const [draft, setDraft] = useState([
    ...codes,
    ...Array<string>(4 - codes.length).fill(""),
  ]);
  const [selectedYear, setYear] = useState(year);
  const [selectedMeasures, setMeasures] = useState(measures);
  const [selectedLanguages, setLanguages] = useState(languages);
  const [languageSearch, setLanguageSearch] = useState("");
  const [pending, startTransition] = useTransition();
  const valid =
    (selectedMeasures.length > 0 || selectedLanguages.length > 0) &&
    draft.filter(Boolean).length >= 2 &&
    new Set(draft.filter(Boolean)).size === draft.filter(Boolean).length;
  return (
    <form
      className="comparison-filters"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        const q = new URLSearchParams({
          areas: draft.filter(Boolean).join(","),
        });
        const current = new URLSearchParams(window.location.search);
        for (const key of ["employment", "rooms", "quarter"]) {
          const value = current.get(key);
          if (value) q.set(key, value);
        }
        q.set("measures", selectedMeasures.join(","));
        q.set("languages", selectedLanguages.join(","));
        if (selectedYear) q.set("year", selectedYear);
        startTransition(() =>
          router.replace(`/${locale}/statistics/compare?${q}`, {
            scroll: false,
          }),
        );
      }}
      aria-busy={pending}
    >
      <fieldset disabled={pending}>
        <legend>{tr("Choose two to four municipalities")}</legend>
        <div className="comparison-filter-grid">
          {draft.map((value, i) => (
            <label key={i}>
              {tr("Municipality {number}", { number: i + 1 })}
              <SearchableSelect
                value={value}
                onChange={(e) =>
                  setDraft(draft.map((v, j) => (i === j ? e.target.value : v)))
                }
              >
                <option value="">{tr("Choose a municipality")}</option>
                {places.map((p) => (
                  <option
                    key={p.code}
                    value={p.code}
                    disabled={draft.includes(p.code) && value !== p.code}
                  >
                    {p.name}
                  </option>
                ))}
              </SearchableSelect>
            </label>
          ))}
          <label>
            {tr("Reference year")}
            <SearchableSelect
              value={selectedYear}
              onChange={(e) => setYear(e.target.value)}
            >
              <option value="">{tr("Latest common year")}</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </SearchableSelect>
          </label>
        </div>
        <details className="comparison-options">
          <summary>{tr("Choose measures and languages")}</summary>
          <fieldset>
            <legend>{tr("Measures")}</legend>
            <div className="comparison-checks">
              {comparisonMetrics
                .filter(
                  (m) =>
                    m.kind !== "language" &&
                    m.code !== "growth" &&
                    m.code !== "net-change",
                )
                .map((m) => (
                  <label key={m.code}>
                    <input
                      type="checkbox"
                      checked={selectedMeasures.includes(m.code)}
                      onChange={(e) =>
                        setMeasures(
                          e.target.checked
                            ? [...selectedMeasures, m.code]
                            : selectedMeasures.filter((c) => c !== m.code),
                        )
                      }
                    />
                    {tr(m.label)}
                  </label>
                ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>{tr("Weather (optional)")}</legend>
            <div className="comparison-checks">
              {weatherMetrics.map((m) => (
                <label key={m.code}>
                  <input
                    type="checkbox"
                    checked={selectedMeasures.includes(m.code)}
                    onChange={(e) =>
                      setMeasures(
                        e.target.checked
                          ? [...selectedMeasures, m.code]
                          : selectedMeasures.filter((c) => c !== m.code),
                      )
                    }
                  />
                  {tr(m.label)}
                </label>
              ))}
            </div>
          </fieldset>
          {safetyPreview && (
            <fieldset>
              <legend>
                {tr("Recorded crime and road accidents (local preview)")}
              </legend>
              <div className="comparison-checks">
                {safetyMetrics.map((m) => (
                  <label key={m.code}>
                    <input
                      type="checkbox"
                      checked={selectedMeasures.includes(m.code)}
                      onChange={(e) =>
                        setMeasures(
                          e.target.checked
                            ? [...selectedMeasures, m.code]
                            : selectedMeasures.filter((c) => c !== m.code),
                        )
                      }
                    />
                    {tr(m.label)}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <fieldset>
            <legend>{tr("Registered mother tongues (up to five)")}</legend>
            <label>
              {tr("Search languages")}
              <input
                type="search"
                value={languageSearch}
                onChange={(e) => setLanguageSearch(e.target.value)}
              />
            </label>
            <p className="comparison-note">
              {tr("Selected: {count} of 5", {
                count: selectedLanguages.length,
              })}
            </p>
            <div className="comparison-checks comparison-language-options">
              {[...languageOptions]
                .sort(
                  (a, b) =>
                    Number(selectedLanguages.includes(b.code)) -
                    Number(selectedLanguages.includes(a.code)),
                )
                .filter((l) =>
                  l.label
                    .toLocaleLowerCase(locale)
                    .includes(languageSearch.toLocaleLowerCase(locale)),
                )
                .map((l) => (
                  <label key={l.code}>
                    <input
                      type="checkbox"
                      checked={selectedLanguages.includes(l.code)}
                      disabled={
                        !selectedLanguages.includes(l.code) &&
                        selectedLanguages.length >= 5
                      }
                      onChange={(e) =>
                        setLanguages(
                          e.target.checked
                            ? [...selectedLanguages, l.code]
                            : selectedLanguages.filter((c) => c !== l.code),
                        )
                      }
                    />
                    {l.label}
                  </label>
                ))}
            </div>
          </fieldset>
        </details>
        <button className="primary-button" type="submit" disabled={!valid}>
          {tr("Compare municipalities")}
        </button>
      </fieldset>
      <p role="status" className="comparison-note">
        {pending
          ? tr("Updating your comparison…")
          : tr("Choose your places, then apply your comparison.")}
      </p>
    </form>
  );
}
