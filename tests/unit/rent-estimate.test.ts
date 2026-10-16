import { test } from "node:test";
import assert from "node:assert/strict";
import { compareAdvertisedRent } from "../../src/lib/statistics/rent-estimate";
void test("rent benchmark compares the same area without inferring a property valuation", () => {
  const one = compareAdvertisedRent(600, 30, 21.06)!;
  const two = compareAdvertisedRent(600, 30, 15.81)!;
  assert.equal(one.rate, 20);
  assert.equal(two.rate, 20);
  assert.ok(Math.abs(one.benchmarkTotal - 631.8) < 1e-9);
  assert.ok(Math.abs(two.benchmarkTotal - 474.3) < 1e-9);
  assert.ok(one.percent < 0);
  assert.ok(two.percent > 0);
  assert.equal(compareAdvertisedRent(600, 30, 20)!.percent, 0);
  for (const benchmark of [null, 0, -1, Infinity, NaN])
    assert.equal(compareAdvertisedRent(600, 30, benchmark), null);
  for (const rent of [0, -1, Infinity, NaN])
    assert.equal(compareAdvertisedRent(rent, 30, 20), null);
  for (const area of [0, 9, 501, Infinity, NaN])
    assert.equal(compareAdvertisedRent(600, area, 20), null);
});
