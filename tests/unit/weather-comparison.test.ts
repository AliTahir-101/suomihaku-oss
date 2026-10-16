import test from "node:test";
import assert from "node:assert/strict";
import {
  weatherWindow,
  weatherCell,
  weatherMetrics,
  type WeatherAnnualRow,
} from "../../src/lib/weather/comparison";
void test("weather periods align calendar dates, leap years and partial years", () => {
  const w = weatherWindow("2025", "2026-10-15")!;
  assert.equal(w.days, 365);
  assert.equal(w.previousDays, 366);
  assert.equal(w.previousEnd, "2024-12-31");
  const partial = weatherWindow("2026", "2026-10-15")!;
  assert.equal(partial.end, "2026-10-15");
  assert.equal(partial.previousEnd, "2025-10-15");
  assert.equal(partial.days, partial.previousDays);
  assert.equal(weatherWindow("2026", "2025-12-31"), null);
  assert.equal(weatherWindow("2024", "2024-02-29")!.previousEnd, "2023-02-28");
});
void test("changes require complete same-station readings; missing and traces are not exact zero", () => {
  const row = {
    stationId: "100001",
    mean: 3,
    rain: 0,
    temperatureDays: 365,
    rainDays: 365,
    traceDays: 0,
  } as WeatherAnnualRow;
  const prior = { ...row, mean: 2, temperatureDays: 366, rainDays: 366 };
  assert.equal(weatherCell(weatherMetrics[0], row, prior, 365, 366).delta, 1);
  assert.equal(
    weatherCell(
      weatherMetrics[0],
      row,
      { ...prior, stationId: "different" },
      365,
      366,
    ).delta,
    null,
  );
  assert.equal(
    weatherCell(
      weatherMetrics[0],
      { ...row, temperatureDays: 364 },
      prior,
      365,
      366,
    ).delta,
    null,
  );
  assert.equal(
    weatherCell(weatherMetrics[0], row, undefined, 365, 366).delta,
    null,
  );
  assert.equal(weatherCell(weatherMetrics[3], row, prior, 365, 366).value, 0);
  assert.equal(
    weatherCell(weatherMetrics[3], { ...row, traceDays: 1 }, prior, 365, 366)
      .delta,
    null,
  );
  assert.equal(
    weatherCell(weatherMetrics[3], { ...row, rainDays: 0 }, prior, 365, 366)
      .value,
    null,
  );
});
