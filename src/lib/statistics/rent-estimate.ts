export function compareAdvertisedRent(
  monthlyRent: number,
  area: number,
  benchmark: number | null,
) {
  if (
    !Number.isFinite(monthlyRent) ||
    monthlyRent <= 0 ||
    !Number.isFinite(area) ||
    area < 10 ||
    area > 500 ||
    benchmark === null ||
    !Number.isFinite(benchmark) ||
    benchmark <= 0
  )
    return null;
  const rate = monthlyRent / area;
  const percent = (rate / benchmark - 1) * 100;
  return {
    rate,
    benchmarkTotal: benchmark * area,
    difference: monthlyRent - benchmark * area,
    percent: Math.abs(percent) < 1e-10 ? 0 : percent,
  };
}
