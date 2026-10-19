import pg from "pg";
import { loadLocalDatabase } from "./local-env";
const t = loadLocalDatabase();
const db = new pg.Client({ connectionString: t.connectionString });
await db.connect();
try {
  console.log(
    (
      await db.query(
        'SELECT d.key, v.metadata->>\'scope\' AS scope, v.metadata->>\'classification\' AS classification FROM "StatisticDataset" d JOIN "StatisticVersion" v ON v.id=d."currentVersionId" WHERE v."sourceMode"=\'live\' ORDER BY d.key LIMIT 100',
      )
    ).rows,
  );
  console.log(
    (
      await db.query(
        'SELECT key FROM "PtvCatalogue" WHERE "currentBuildId" IS NOT NULL',
      )
    ).rows,
  );
} finally {
  await db.end();
}
