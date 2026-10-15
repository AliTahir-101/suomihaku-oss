export type ExplanationValue = { code: string; value: number | null };
/** Compare only the caller's single period, measure, unit and population. */
export function comparisonExplanation(
  values: ExplanationValue[],
  digits: number,
) {
  const usable = values.filter(
    (v): v is { code: string; value: number } =>
      v.value !== null && Number.isFinite(v.value) && v.value >= 0,
  );
  const missing = values
    .filter((v) => !usable.some((u) => u.code === v.code))
    .map((v) => v.code);
  if (usable.length < 2)
    return { kind: "insufficient" as const, missing, available: usable.length };
  const min = Math.min(...usable.map((v) => v.value));
  const max = Math.max(...usable.map((v) => v.value));
  const scale = 10 ** digits;
  // Describe the precision visible in the chart, not false distinctions below it.
  if (Math.round(min * scale) === Math.round(max * scale))
    return {
      kind: "equal" as const,
      missing,
      available: usable.length,
      value: min,
    };
  return {
    kind: "range" as const,
    missing,
    available: usable.length,
    min,
    max,
    low: usable
      .filter((v) => Math.round(v.value * scale) === Math.round(min * scale))
      .map((v) => v.code),
    high: usable
      .filter((v) => Math.round(v.value * scale) === Math.round(max * scale))
      .map((v) => v.code),
  };
}
