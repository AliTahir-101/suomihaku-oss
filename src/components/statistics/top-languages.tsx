"use client";
import { useMemo, useState } from "react";
import { useTranslation, useLocale } from "@/components/language-provider";
import { Composition } from "./composition";
import {
  rankedLanguages,
  snapshotLanguages,
  type LanguageSnapshot,
} from "@/lib/statistics/languages";
export function TopLanguages({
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
  const locale = useLocale();
  const languages = useMemo(() => snapshotLanguages(snapshot), [snapshot]);
  const ranked = rankedLanguages(snapshot, area, year, languages).slice(0, 10);
  const [choice, setChoice] = useState("fi");
  const selected = ranked.some((l) => l.code === choice)
    ? choice
    : (ranked[0]?.code ?? "");
  if (!snapshot?.completeClassification)
    return <p>{tr("The detailed language snapshot is not available yet.")}</p>;
  return (
    <div className="top-language-chart">
      <h3>{tr("Top 10 named languages by share")}</h3>
      <Composition
        items={ranked.map((l) => ({ ...l, label: tr(l.label) }))}
        selected={selected}
        onSelect={setChoice}
        title={tr("Top 10 named languages by share")}
        context={name}
        year={year}
        denominator={100}
        hint={tr(
          "Select a segment to see its share. The unfilled part represents residents outside the displayed languages.",
        )}
      />
      <p className="demographic-source">
        {tr("Statistics Finland,")}{" "}
        <a
          className="text-link"
          href="https://statfin.stat.fi/PxWeb/pxweb/en/StatFin/StatFin__vaerak/11rm.px/"
        >
          {tr("table 11rm")}
        </a>{" "}
        · {snapshot.sourceUpdatedAt.slice(0, 10)}
      </p>
      <ol className="top-language-legend">
        {ranked.map((l) => (
          <li key={l.code}>
            <button
              type="button"
              className="text-link"
              aria-pressed={l.code === selected}
              onClick={() => setChoice(l.code)}
            >
              {tr(l.label)}
            </button>
            <span>
              {l.value.toLocaleString(locale, { maximumFractionDigits: 2 })}%
            </span>
          </li>
        ))}
      </ol>
      <p className="chart-description">
        {tr(
          "Ranked by published counts for this place and year. Totals, other/unknown categories and withheld values are excluded. Fewer languages appear when fewer counts are published.",
        )}
      </p>
    </div>
  );
}
