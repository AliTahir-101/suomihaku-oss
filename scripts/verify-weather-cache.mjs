import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
const dir = mkdtempSync(join(tmpdir(), "weather-cache-test-"));
let mf;
const start = () =>
  new Miniflare(
    { ...convertV4MiniflareOptions({
      modules: true,
      scriptPath: "artifacts/weather-cache-test/weather-cache.js",
      compatibilityDate: "2026-10-13",
      compatibilityFlags: ["nodejs_compat"],
      durableObjects: {
        WEATHER_CACHE: { className: "WeatherCache", useSQLite: true },
      },
    }), resourcePersistencePath: dir, isolatedResourcePersistencePath: dir },
  );
const call = async (body, path = "/snapshot") =>
  (
    await mf.dispatchFetch("http://local" + path, {
      method: "POST",
      body: JSON.stringify(body),
    })
  ).json();
try {
  mf = start();
  const responses = await Promise.all(
    Array.from({ length: 12 }, () => call({ kind: "place", place: "KU837" })),
  );
  assert.ok(responses.every((r) => !r.failed));
  assert.equal((await call({}, "/control")).count, 1);
  await mf.dispose();
  mf = start();
  assert.equal((await call({ kind: "place", place: "KU837" })).failed, false);
  assert.equal((await call({}, "/control")).count, 1);
  await call({ advance: 1800001, fail: true }, "/control");
  const stale = await call({ kind: "place", place: "KU837" });
  assert.equal(stale.failed, true);
  assert.ok(stale.data);
  await call({ kind: "place", place: "KU837" });
  assert.equal((await call({}, "/control")).count, 2);
  await call({ advance: 60001, fail: false }, "/control");
  assert.equal((await call({ kind: "place", place: "KU837" })).failed, false);
  for (let i = 0; i < 24; i++)
    await call({
      kind: "location",
      point: { latitude: 62 + i / 25, longitude: 25 },
    });
  const status = await call({}, "/control");
  assert.equal(status.count, 22);
  assert.ok(
    status.keys.every((k) => !k.includes("location:")),
  );
  await call({ advance: 60001 }, "/control");
  const near = await call({
    kind: "location",
    point: { latitude: 63.12345, longitude: 25.12345 },
  });
  assert.ok(near.data);
  const countBeforeRestart = (await call({}, "/control")).count;
  await mf.dispose();
  mf = start();
  await call({ advance: 3720004, fail: true }, "/control");
  const fallback = await call({
    kind: "location",
    point: { latitude: 63.12346, longitude: 25.12346 },
  });
  assert.ok(fallback.data);
  assert.equal(fallback.failed, true);
  assert.equal((await call({}, "/control")).count, countBeforeRestart + 1);
  assert.ok(!JSON.stringify(await call({}, "/control")).includes("12345"));
  for (let i=0;i<140;i++) {
    if (i%15===0) await call({advance:60001,fail:false},"/control");
    await call({kind:"location",point:{latitude:60+i/50,longitude:26}});
  }
  assert.equal((await call({},"/control")).keys.filter(k=>k.startsWith("area:v1:")).length,128);
  await call({advance:7200001,fail:false},"/control");
  await call({kind:"location",point:{latitude:65,longitude:26}});
  assert.equal((await call({},"/control")).keys.filter(k=>k.startsWith("area:v1:")).length,1);
  console.log(
    "PASS shared single-flight, durable restart hit, stale/backoff, global burst cap and coordinate privacy",
  );
} finally {
  await mf?.dispose();
  rmSync(dir, { recursive: true, force: true });
}
