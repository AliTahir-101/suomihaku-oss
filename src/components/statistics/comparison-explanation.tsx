"use client";
import { useLocale, useTranslation } from "@/components/language-provider";
import {
  comparisonExplanation,
  type ExplanationValue,
} from "@/lib/statistics/comparison-explanation";
export function ComparisonExplanation({
  values,
  names,
  period,
  digits,
  unit,
}: {
  values: ExplanationValue[];
  names: Record<string, string>;
  period: string;
  digits: number;
  unit: "%" | "€/m²";
}) {
  const tr = useTranslation(),
    locale = useLocale();
  const result = comparisonExplanation(values, digits);
  const format = (n: number) =>
    new Intl.NumberFormat(locale, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(n) +
    " " +
    unit;
  const list = (codes: string[]) =>
    new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(
      codes.map((c) => names[c] ?? c),
    );
  const explanation =
    !period || result.kind === "insufficient"
      ? tr(
          "A comparison needs available figures for at least two selected municipalities in the same period. No missing values have been estimated.",
        )
      : result.kind === "equal"
        ? tr(
            "For {period}, the available figures for the selected municipalities are all {value} at the precision shown.",
            { period, value: format(result.value) },
          )
        : tr(
            "For {period}, available figures range from {low} ({lowPlaces}) to {high} ({highPlaces}) among the selected municipalities.",
            {
              period,
              low: format(result.min),
              high: format(result.max),
              lowPlaces: list(result.low),
              highPlaces: list(result.high),
            },
          );
  return (
    <div className="comparison-explanation" role="status">
      <p>{explanation}</p>
      {result.missing.length > 0 && (
        <p className="chart-description">
          {tr(
            "No usable figure for this selection: {places}. Missing or withheld figures are not zero.",
            { places: list(result.missing) },
          )}
        </p>
      )}
    </div>
  );
}
