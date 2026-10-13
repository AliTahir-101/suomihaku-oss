"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { SearchableSelect } from "@/components/searchable-select";
import { useTranslation, useLocale } from "@/components/language-provider";
export function ComparisonFilters({
  codes,
  year,
  years,
  places,
}: {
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
  const [pending, startTransition] = useTransition();
  const valid =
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
