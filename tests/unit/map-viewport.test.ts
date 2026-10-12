import test from "node:test";
import assert from "node:assert/strict";
import {
  mapHome,
  wantsMapWheel,
  zoomMap,
  boundMap,
} from "../../src/lib/statistics/map-viewport";
import { municipalityLabels } from "../../src/lib/statistics/map-labels";
import map from "../../src/lib/statistics/municipalities-2026.json";
void test("zoom stays anchored, bounded and resettable", () => {
  const anchor = { x: 200, y: 400 },
    v = zoomMap(mapHome, 2, anchor);
  assert.equal((anchor.x - v.x) * v.scale, anchor.x - mapHome.x);
  assert.equal((anchor.y - v.y) * v.scale, anchor.y - mapHome.y);
  assert.equal(zoomMap(v, 100).scale, 16);
  assert.deepEqual(zoomMap(v, 0.001), mapHome);
  assert.deepEqual(boundMap({ x: -999, y: -999, scale: 2 }), {
    x: mapHome.x,
    y: mapHome.y,
    scale: 2,
  });
});
void test("zoom reveals more labels without hiding the selected municipality", () => {
  const full = municipalityLabels(map.areas, "KU091"),
    close = municipalityLabels(map.areas, "KU091", 8);
  assert.ok(close.length > full.length);
  assert.ok(close.some((a) => a.code === "KU091"));
});

void test("ordinary scrolling belongs to the page; map zoom is explicit", () => {
  assert.equal(wantsMapWheel({ ctrlKey: false, metaKey: false }), false);
  assert.equal(wantsMapWheel({ ctrlKey: true, metaKey: false }), true);
  assert.equal(wantsMapWheel({ ctrlKey: false, metaKey: true }), true);
});
