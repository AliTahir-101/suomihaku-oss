import type { Client } from "pg";
import {
  classifySnapshots,
  type Snapshot,
} from "../src/lib/operations/snapshot-policy";
export async function readSnapshotAudit(db: Client) {
  await db.query("BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
  try {
    await db.query("SET LOCAL statement_timeout = '15s'");
    await db.query("SET LOCAL lock_timeout = '1s'");
    const clock = await db.query<{ now: Date }>(
      "SELECT transaction_timestamp() AS now",
    );
    const snapshots = await db.query<Snapshot>(`
      SELECT * FROM (
        SELECT 'statistics' AS family, v.id, v."datasetKey" AS catalogue, v."sourceMode" AS mode,
          (d."currentVersionId" = v.id) IS TRUE AS current,
          v."contentHash" NOT LIKE 'capture:%' AS complete, v."publishedAt" AS "createdAt"
          FROM "StatisticVersion" v JOIN "StatisticDataset" d ON d.key=v."datasetKey"
        UNION ALL
        SELECT 'services', v.id, v."catalogueKey", v."sourceMode",
          (d."currentVersionId" = v.id) IS TRUE, true, v."retrievedAt"
          FROM "ServiceVersion" v JOIN "ServiceCatalogue" d ON d.key=v."catalogueKey"
        UNION ALL
        SELECT 'ptv', v.id, v."catalogueKey", 'catalogue-scoped',
          (d."currentBuildId" = v.id) IS TRUE,
          v.status='published' AND v."publishedAt" IS NOT NULL,
          COALESCE(v."publishedAt",v."startedAt")
          FROM "PtvBuild" v JOIN "PtvCatalogue" d ON d.key=v."catalogueKey"
      ) s ORDER BY family, catalogue, "createdAt", id LIMIT 5001`);
    if (snapshots.rows.length > 5000)
      throw Error(
        "Snapshot limit exceeded; no partial retention advice produced",
      );
    const storage = await db.query(`SELECT c.relname AS table,
      pg_relation_size(c.oid)::text AS heap_bytes,
      pg_indexes_size(c.oid)::text AS index_bytes,
      pg_total_relation_size(c.oid)::text AS total_bytes,
      c.reltuples::bigint::text AS estimated_rows
      FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND c.relkind='r' AND c.relname IN
      ('StatisticObservation','StatisticVersion','StatisticSync','ServiceRecord','ServiceVersion',
       'DirectorySync','PtvEntity','PtvChange','PtvBuild') ORDER BY c.relname`);
    const database = await db.query(
      "SELECT pg_database_size(current_database())::text AS bytes",
    );
    const result = {
      asOf: clock.rows[0].now,
      readOnly: true,
      databaseBytes: database.rows[0].bytes,
      storage: storage.rows,
      snapshots: classifySnapshots(snapshots.rows, clock.rows[0].now),
      limitations: [
        "Row counts are planner estimates; -1 means unknown.",
        "Table bytes include storage shared by all snapshots; no per-snapshot savings estimate.",
        "Review candidates require a verified backup/restore and rechecking publication, leases and references before any future deletion.",
        "Incomplete and failed PTV captures stay protected, regardless of age.",
      ],
    };
    await db.query("COMMIT");
    return result;
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  }
}
