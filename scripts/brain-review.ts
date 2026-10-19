import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import pg from "pg";
import { loadLocalDatabase } from "./local-env";
import { executeBrainTool } from "../src/lib/brain/tools";

// No network provider or model. Only an explicitly validated local database.
const target = loadLocalDatabase();
const client = new pg.Client({
  connectionString: target.connectionString,
  statement_timeout: 5000,
  query_timeout: 6000,
});
const role = "brain_review_" + randomUUID().replaceAll("-", "");
const report: unknown[] = [];
await client.connect();
try {
  await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ");
  await client.query(await readFile("scripts/brain/views.sql", "utf8"));
  await client.query(
    `CREATE ROLE "${role}" NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS`,
  );
  await client.query(`GRANT USAGE ON SCHEMA brain TO "${role}"`);
  await client.query(`GRANT SELECT ON ALL TABLES IN SCHEMA brain TO "${role}"`);
  await client.query(`SET LOCAL ROLE "${role}"`);
  await client.query("SET LOCAL statement_timeout='3000ms'");
  for (const sql of [
    'SELECT * FROM public."User" LIMIT 1',
    'SELECT * FROM public."StatisticObservation" LIMIT 1',
    'DELETE FROM public."StatisticObservation"',
    "CREATE TABLE brain.forbidden (id int)",
  ]) {
    await client.query("SAVEPOINT denial");
    let denied = false;
    try {
      await client.query(sql);
    } catch (e) {
      denied = (e as { code: string }).code === "42501";
    }
    await client.query("ROLLBACK TO SAVEPOINT denial");
    assert.equal(denied, true, "role must deny " + sql);
  }
  const privileges = await client.query(
    "SELECT has_table_privilege(current_user,'brain.population','INSERT,UPDATE,DELETE') AS writable",
  );
  assert.equal(privileges.rows[0].writable, false);
  await client.query("SAVEPOINT timeout_probe");
  let timedOut = false;
  try {
    await client.query("SELECT pg_sleep(4)");
  } catch (e) {
    timedOut = (e as { code: string }).code === "57014";
  }
  await client.query("ROLLBACK TO SAVEPOINT timeout_probe");
  assert.equal(timedOut, true, "server cancels reads exceeding three seconds");
  report.push({
    check: "restricted role denies private/raw data, writes and DDL",
    passed: true,
  });
  for (const tool of ["compare_population", "compare_weather"]) {
    const result = await executeBrainTool(client, tool, {
      areas: ["KU091", "KU837"],
      year: "2025",
    });
    report.push(result);
  }
  await client.query("RESET ROLE");
  const population = report[1] as {
    rows: Array<{ area: string; population: { value: string | null } }>;
  };
  for (const row of population.rows) {
    const raw = await client.query(
      `SELECT o.value::text FROM public."StatisticObservation" o JOIN public."StatisticDataset" d ON d."currentVersionId"=o."versionId" WHERE d.key='population-municipalities-2026' AND o."areaCode"=$1 AND o.period='2025' AND o."measureCode"='vaerak-vaesto' AND o."languageCode"='SSS' AND o."countryCode"='SSS' AND o."ageCode"='SSS' LIMIT 2`,
      [row.area],
    );
    assert.equal(raw.rows.length, 1);
    assert.equal(row.population.value, raw.rows[0].value);
  }
  const weather = report[2] as {
    source: { build_id: string };
    window: { start: string; end: string };
    rows: Array<{
      station: { id: string } | null;
      metrics: Array<{ code: string; value: number | null }>;
    }>;
  };
  assert.ok(
    weather.source,
    "local published history required for this rehearsal",
  );
  for (const row of weather.rows) {
    if (!row.station) continue;
    const raw = await client.query(
      `SELECT avg(mean) AS mean,min(minimum) AS minimum,max(maximum) AS maximum FROM public."WeatherHistoryDay" WHERE "buildId"=$1 AND "stationId"=$2 AND day >= $3 AND day <= $4`,
      [
        weather.source.build_id,
        row.station.id,
        weather.window.start,
        weather.window.end,
      ],
    );
    for (const [code, field] of [
      ["weather-mean", "mean"],
      ["weather-low", "minimum"],
      ["weather-high", "maximum"],
    ]) {
      const actual = row.metrics.find((m) => m.code === code)?.value;
      assert.ok(actual != null && Math.abs(actual - raw.rows[0][field]) < 1e-9);
    }
  }
  report.push({
    check:
      "local population and station temperature aggregates reconcile with published raw records",
    passed: true,
  });
  // The entire rehearsal rolls back views, grants and the temporary NOLOGIN role.
} finally {
  await client.query("ROLLBACK");
  await client.end();
}
await mkdir("artifacts", { recursive: true });
await writeFile("artifacts/brain-review.json", JSON.stringify(report, null, 2));
console.log(
  "PASS restricted-role rehearsal and two local data tools; report: artifacts/brain-review.json. All rehearsal DDL rolled back.",
);
