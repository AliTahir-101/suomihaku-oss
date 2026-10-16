import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { Client } from "pg";
import { loadLocalDatabase } from "./local-env";
type Station = {
  id: string;
  name: string;
  region: string;
  latitude: number;
  longitude: number;
};
type Chunk = {
  start: string;
  end: string;
  stations: Station[];
  rows: [string, string, ...(number | null)[]][];
  sha256: string;
  retrieved: string;
};
export async function importWeatherHistory(connectionString: string) {
  const manifest = JSON.parse(
    readFileSync("artifacts/fmi-history/manifest.json", "utf8"),
  );
  if (
    manifest.version !== 1 ||
    !["2024-01-01", "2025-01-01"].includes(manifest.start) ||
    manifest.chunks.length > 36
  )
    throw Error("MANIFEST");
  const chunks: Chunk[] = manifest.chunks.map((name: string) => {
    if (!/^202[456]-\d{2}-\d{2}_202[456]-\d{2}-\d{2}\.json\.gz$/.test(name))
      throw Error("CHUNK_PATH");
    return JSON.parse(
      gunzipSync(readFileSync(`artifacts/fmi-history/${name}`), {
        maxOutputLength: 8_000_000,
      }).toString(),
    );
  });
  let expected = manifest.start;
  for (const c of chunks) {
    if (
      c.start !== expected ||
      c.end < c.start ||
      c.end > manifest.end ||
      !/^[a-f0-9]{64}$/.test(c.sha256)
    )
      throw Error("CONTINUITY");
    const ids = new Set(c.stations.map((s) => s.id));
    for (const s of c.stations)
      if (
        !/^\d{5,8}$/.test(s.id) ||
        !Number.isFinite(s.latitude) ||
        !Number.isFinite(s.longitude) ||
        s.latitude < 59 ||
        s.latitude > 71 ||
        s.longitude < 19 ||
        s.longitude > 32
      )
        throw Error("STATION");
    for (const row of c.rows)
      if (
        row.length !== 7 ||
        !ids.has(row[0]) ||
        row[1] < c.start ||
        row[1] > c.end ||
        row
          .slice(2)
          .some(
            (v) => v !== null && (typeof v !== "number" || !Number.isFinite(v)),
          )
      )
        throw Error("ROW");
    expected = new Date(Date.parse(c.end + "T00:00:00Z") + 86400000)
      .toISOString()
      .slice(0, 10);
  }
  if (!chunks.length || chunks.at(-1)!.end !== manifest.end)
    throw Error("INCOMPLETE_CAPTURE");
  const id = createHash("sha256")
    .update(JSON.stringify(chunks.map((c) => c.sha256)))
    .digest("hex");
  const db = new Client({ connectionString: connectionString });
  await db.connect();
  try {
    const previous = await db.query(
      'SELECT id FROM "WeatherHistoryBuild" WHERE id=$1',
      [id],
    );
    if (previous.rowCount) {
      console.log("Identical history already imported; no writes");
      return;
    }
    await db.query("BEGIN");
    const stations = new Map<string, Station & { periods: unknown[] }>();
    let count = 0;
    for (const c of chunks) {
      if (c.rows.length > 40000) throw Error("ROW_LIMIT");
      for (const s of c.stations) {
        const old = stations.get(s.id);
        stations.set(s.id, {
          ...s,
          periods: [
            ...(old?.periods ?? []),
            { start: c.start, end: c.end, ...s },
          ],
        });
      }
      for (let i = 0; i < c.rows.length; i += 1000) {
        const rows = c.rows.slice(i, i + 1000).map((r) => ({
          station: r[0],
          day: r[1],
          mean: r[2],
          minimum: r[3],
          maximum: r[4],
          rain: r[5],
          snow: r[6],
        }));
        await db.query(
          `INSERT INTO "WeatherHistoryDay" SELECT $1,x.station,x.day,x.mean,x.minimum,x.maximum,x.rain,x.snow FROM jsonb_to_recordset($2::jsonb) AS x(station text,day text,mean float8,minimum float8,maximum float8,rain float8,snow float8)`,
          [id, JSON.stringify(rows)],
        );
        count += rows.length;
      }
    }
    for (const s of stations.values())
      await db.query(
        'INSERT INTO "WeatherHistoryStation" VALUES ($1,$2,$3,$4,$5,$6,$7)',
        [
          id,
          s.id,
          s.name,
          s.region,
          s.latitude,
          s.longitude,
          JSON.stringify(s.periods),
        ],
      );
    await db.query(
      'INSERT INTO "WeatherHistoryBuild" (id,start,"end",metadata) VALUES ($1,$2,$3,$4)',
      [
        id,
        manifest.start,
        manifest.end,
        JSON.stringify({
          ...manifest,
          rows: count,
          stations: stations.size,
          chunks: chunks.map((c) => ({
            start: c.start,
            end: c.end,
            sha256: c.sha256,
            retrieved: c.retrieved,
          })),
        }),
      ],
    );
    await db.query(
      `INSERT INTO "AppMetadata" (key,value,"updatedAt") VALUES ('weather-history-local',$1,NOW()) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value,"updatedAt"=NOW()`,
      [id],
    );
    await db.query("COMMIT");
    const size = await db.query(
      `SELECT sum(pg_total_relation_size(quote_ident(tablename)))::bigint AS bytes FROM pg_tables WHERE schemaname='public' AND tablename IN ('WeatherHistoryBuild','WeatherHistoryStation','WeatherHistoryDay')`,
    );
    console.log(
      JSON.stringify({
        id,
        rows: count,
        stations: stations.size,
        bytes: size.rows[0].bytes,
      }),
    );
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  } finally {
    await db.end();
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) importWeatherHistory(loadLocalDatabase().connectionString).catch(() => {
  console.error(
    "Local weather history import failed; publication preserved. Inspect local validation inputs.",
  );
  process.exitCode = 1;
});
