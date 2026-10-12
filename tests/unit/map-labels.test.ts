import test from "node:test";
import assert from "node:assert/strict";
import map from "../../src/lib/statistics/municipalities-2026.json";
import { municipalityLabels } from "../../src/lib/statistics/map-labels";
void test("municipality labels stay bounded, avoid collisions and retain the selected area", () => {
  for (const selected of ["SSS", "KU091", "KU837", "KU049"]) {
    const labels = municipalityLabels(map.areas, selected);
    assert.ok(labels.length > 10 && labels.length < map.areas.length);
    if (selected !== "SSS") assert.ok(labels.some((a) => a.code === selected));
    for (const a of labels) {
      assert.ok(a.x >= 0 && a.x <= map.width && a.y >= 0 && a.y <= map.height);
    }
    for (let i = 0; i < labels.length; i++)
      for (let j = i + 1; j < labels.length; j++) {
        const a = labels[i],
          b = labels[j];
        assert.ok(
          Math.abs(a.y - b.y) >= 26 ||
            Math.abs(a.x - b.x) >=
              (Math.max(a.name.length, a.nameSv.length) +
                Math.max(b.name.length, b.nameSv.length)) *
                6.6 +
                6,
        );
      }
  }
});

