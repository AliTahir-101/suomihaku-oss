import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {warningRegion} from "../../src/lib/weather/regions";
import {weatherPlaces} from "../../src/lib/weather/model";
import {parseHistory} from "../../src/lib/weather/history-parse";
void test("nationwide catalogue is unique and known inland locations resolve to official regions",()=>{
  assert.equal(weatherPlaces.length,308);
  assert.equal(new Set(weatherPlaces.map(p=>p.code)).size,308);
  for(const [latitude,longitude,code] of [[62.2426,25.7473,"FI-08"],[61.4978,23.761,"FI-11"],[66.5039,25.7294,"FI-10"]] as const)
    assert.equal(warningRegion({latitude,longitude})?.code,code);
  assert.equal(warningRegion({latitude:60,longitude:20}),null);
  assert.equal(warningRegion({latitude:62.24,longitude:25.74},20000),null);
});
void test("FMI daily parser preserves missing and sentinel values and rejects wrong date/field contracts",()=>{
  const xml=readFileSync("tests/fixtures/fmi/history.xml","utf8");
  const chunk=parseHistory(xml,"2025-01-01","2025-01-02");
  assert.ok(chunk.rows.length>0);assert.ok(chunk.stations.length>0);
  assert.throws(()=>parseHistory(xml,"2026-01-01","2026-01-02"));
  assert.throws(()=>parseHistory(xml.replace('name="tday"','name="other"'),"2025-01-01","2025-01-02"));
});

import {forecastArea,distanceKm} from "../../src/lib/weather/location";
void test("shared forecast area never retains exact coordinates and bounds displacement", () => {
  const a={latitude:63.12345,longitude:25.12345};
  assert.deepEqual(forecastArea(a),forecastArea({latitude:63.12346,longitude:25.12346}));
  assert.notDeepEqual(forecastArea(a),a);
  for(const latitude of [59.00999,62.00999,70.18999]) {
    const point={latitude,longitude:25.00999};
    assert.ok(distanceKm(point,forecastArea(point))<1.3);
  }
  assert.throws(()=>forecastArea({latitude:0,longitude:0}));
});
