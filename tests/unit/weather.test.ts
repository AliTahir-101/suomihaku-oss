import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseForecast, parseWarnings } from "../../src/lib/weather/parse";
import {
  freshness,
  visibleWarnings,
  warningState,
} from "../../src/lib/weather/model";
import { createReader, fetchXml } from "../../src/lib/weather/read";
const forecast = readFileSync("tests/fixtures/fmi/forecast.xml", "utf8");
const warnings = readFileSync("tests/fixtures/fmi/warnings.xml", "utf8");
void test("real FMI fixtures preserve forecast precision, location and multilingual regional warnings", () => {
  const f = parseForecast(forecast),
    w = parseWarnings(warnings);
  assert.equal(f.points.length, 17);
  assert.equal(f.latitude, 60.16952);
  assert.equal(f.points.at(-1)?.wind, 6.62);
  const selected = visibleWarnings(
    w,
    "FI-10",
    "ru",
    Date.parse("2026-10-15T17:10:00Z"),
  );
  assert.equal(selected.length, 1);
  assert.equal(selected[0].language, "en-GB");
  assert.ok(Date.parse(selected[0].onset) > Date.parse("2026-10-15T17:10:00Z"));
  assert.equal(
    visibleWarnings(w, "FI-18", "en", Date.parse("2026-10-15T17:10:00Z"))
      .length,
    0,
  );
  assert.equal(
    visibleWarnings(w, "FI-10", "en", Date.parse("2026-10-21T00:00:00Z"))
      .length,
    0,
  );
});
void test("missing forecast numbers are null; malformed/partial data is rejected", () => {
  assert.equal(
    parseForecast(
      forecast.replace(
        /<BsWfs:ParameterValue>[^<]+<\/BsWfs:ParameterValue>/,
        "<BsWfs:ParameterValue>NaN</BsWfs:ParameterValue>",
      ),
    ).points[0].temperature,
    null,
  );
  assert.throws(() =>
    parseForecast(forecast.replace('numberMatched="34"', 'numberMatched="35"')),
  );
  assert.throws(() =>
    parseWarnings('<!DOCTYPE feed [<!ENTITY x "bad">]><feed/>'),
  );
  assert.throws(() => parseWarnings("<feed><updated>bad</updated></feed>"));
});
void test("cancel and replacement references remove prior alerts regardless of entry order", () => {
  const info =
    "<info><language>en-GB</language><event>Wind</event><headline>Wind warning</headline><description>Wind</description><severity>Moderate</severity><onset>2026-10-15T00:00:00Z</onset><expires>2026-10-16T00:00:00Z</expires><area><areaDesc>Lapland</areaDesc><geocode><valueName>ISO 3166-2</valueName><value>FI-10</value></geocode></area></info>";
  const a = (id: string, type: string, ref = "") =>
    `<entry><content><alert><identifier>${id}</identifier><sent>2026-10-15T00:00:00Z</sent><status>Actual</status><scope>Public</scope><msgType>${type}</msgType><references>${ref}</references>${type === "Cancel" ? "" : info}</alert></content></entry>`;
  const feed = (body: string) =>
    `<feed><updated>2026-10-15T00:00:00Z</updated>${body}</feed>`;
  assert.deepEqual(
    parseWarnings(feed(a("b", "Cancel", "sender,a,time") + a("a", "Alert")))
      .items,
    [],
  );
  assert.deepEqual(
    parseWarnings(
      feed(a("b", "Update", "sender,a,time") + a("a", "Alert")),
    ).items.map((x) => x.id),
    ["b"],
  );
  assert.deepEqual(parseWarnings(feed("")).items, []);
});
void test("freshness cannot turn missing, expired or failed checks into fresh data", () => {
  const now = Date.parse("2026-10-15T17:10:00Z");
  assert.equal(freshness(null, now, 300000, 1800000), "unavailable");
  assert.equal(freshness(now, now, 300000, 1800000, true), "stale");
  assert.equal(freshness(now - 300001, now, 300000, 1800000), "stale");
  assert.equal(freshness(now - 1800001, now, 300000, 1800000), "unavailable");
  assert.equal(
    warningState(
      {
        data: { published: "2026-10-13T00:00:00Z", items: [] },
        checked: now,
        failed: false,
      },
      now,
    ),
    "unavailable",
  );
});
void test("single-flight caching, failure backoff and last-good retention avoid repeated provider requests", async () => {
  let now = 1000000,
    calls = 0,
    fail = false;
  const read = createReader(
    async () => {
      calls++;
      if (fail) throw Error("offline");
      return { n: 1 };
    },
    300000,
    () => now,
  );
  const first = await Promise.all([read(), read(), read()]);
  assert.equal(calls, 1);
  assert.deepEqual(first[0].data, { n: 1 });
  await read();
  assert.equal(calls, 1);
  now += 300001;
  fail = true;
  const stale = await read();
  assert.equal(stale.checked, 1000000);
  assert.equal(stale.failed, true);
  assert.deepEqual(stale.data, { n: 1 });
  await read();
  assert.equal(calls, 2);
  now += 60001;
  await read();
  assert.equal(calls, 3);
});
void test("outbound weather requests reject unapproved hosts and schemes", async () => {
  await assert.rejects(fetchXml(new URL("http://opendata.fmi.fi/wfs")));
  await assert.rejects(fetchXml(new URL("https://example.com/")));
});

import { coordinates, distanceKm } from "../../src/lib/weather/location";
void test("location input preserves a point without accepting arbitrary URLs or nonfinite coordinates", () => {
  assert.deepEqual(coordinates({ latitude: 60.170123, longitude: 24.941234 }), {
    latitude: 60.17012,
    longitude: 24.94123,
  });
  for (const input of [
    { latitude: NaN, longitude: 24 },
    { latitude: 90, longitude: 24 },
    { latitude: "60", longitude: 24 },
    null,
  ])
    assert.throws(() => coordinates(input));
  assert.ok(
    distanceKm(
      { latitude: 60, longitude: 24 },
      { latitude: 60.01, longitude: 24 },
    ) > 1,
  );
});

void test("hourly window retains current-hour estimate at 21:42 Helsinki and handles midnight", async () => {
  const { forecastWindow, forecastQueryWindow, weatherCondition } =
    await import("../../src/lib/weather/model");
  const now = Date.parse("2026-10-15T18:42:00Z");
  const points = Array.from({ length: 28 }, (_, i) => ({
    time: new Date(
      Date.parse("2026-10-15T17:00:00Z") + i * 3600000,
    ).toISOString(),
    temperature: 2,
    wind: 1,
  }));
  const shown = forecastWindow(points, now);
  assert.equal(shown.length, 25);
  assert.equal(shown[0].time, "2026-10-15T18:00:00.000Z");
  assert.equal(forecastQueryWindow(now).starttime, shown[0].time);
  assert.equal(weatherCondition(101).night, true);
  assert.equal(weatherCondition(137).label, "Rain");
  assert.equal(weatherCondition(null).kind, "unknown");
  assert.equal(weatherCondition(999).kind, "unknown");
});

void test("FMI hourly precipitation preserves zero and missing, rejects invalid values and remains bounded", () => {
  const source = readFileSync(
    "tests/fixtures/fmi/forecast-precipitation.xml",
    "utf8",
  );
  const parsed = parseForecast(source);
  assert.equal(parsed.points.length, 3);
  assert.equal(parsed.points[0].precipitation, 0);
  const missing = source.replace(
    /(<BsWfs:ParameterName>precipitation1h<\/BsWfs:ParameterName>\s*<BsWfs:ParameterValue>)[^<]+/,
    "$1NaN",
  );
  assert.equal(parseForecast(missing).points[0].precipitation, null);
  assert.throws(() =>
    parseForecast(
      source.replace(
        /(<BsWfs:ParameterName>precipitation1h<\/BsWfs:ParameterName>\s*<BsWfs:ParameterValue>)[^<]+/,
        "$1-1",
      ),
    ),
  );
});
