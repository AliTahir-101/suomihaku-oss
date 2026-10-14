import pg from "pg";
import { loadLocalDatabase } from "./local-env";
import { readSnapshotAudit } from "./snapshot-audit-reader";
if (process.argv.length > 2)
  throw Error("No arguments supported; local read-only audit only");
const target = loadLocalDatabase();
const db = new pg.Client({
  connectionString: target.connectionString,
  connectionTimeoutMillis: 5000,
});
try {
  await db.connect();
  console.log(JSON.stringify(await readSnapshotAudit(db), null, 2));
} catch {
  console.error(
    "Snapshot audit failed; no data changed. Check local database availability and schema.",
  );
  process.exitCode = 1;
} finally {
  await db.end();
}
