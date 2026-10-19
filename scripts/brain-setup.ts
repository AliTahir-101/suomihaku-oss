import { randomBytes } from "node:crypto";
import { readFile, appendFile } from "node:fs/promises";
import pg from "pg";
import { loadLocalDatabase } from "./local-env";
const target = loadLocalDatabase();
const file = await readFile(".env.local", "utf8");
if (/^BRAIN_DATABASE_URL=/m.test(file))
  throw Error(
    "Brain local configuration already exists; inspect it before changing credentials.",
  );
const db = new pg.Client({ connectionString: target.connectionString });
await db.connect();
try {
  const view = await db.query(
    "SELECT to_regclass('brain.population') AS present",
  );
  if (!view.rows[0].present)
    throw Error("Apply local Prisma migrations first.");
  await db.query("BEGIN");
  const password = randomBytes(32).toString("hex");
  // Fixed local-only role, generated hex password, no user-supplied identifiers.
  await db.query(
    `CREATE ROLE suomihaku_brain_local LOGIN PASSWORD '${password}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS`,
  );
  await db.query("GRANT USAGE ON SCHEMA brain TO suomihaku_brain_local");
  await db.query(
    "GRANT SELECT ON brain.population, brain.weather_publication, brain.weather_days, brain.statistics, brain.service_directory, brain.service_content, brain.legacy_services TO suomihaku_brain_local",
  );
  await db.query(
    "ALTER ROLE suomihaku_brain_local SET default_transaction_read_only=on",
  );
  await db.query("ALTER ROLE suomihaku_brain_local SET statement_timeout='3s'");
  const url = new URL(target.connectionString);
  url.username = "suomihaku_brain_local";
  url.password = password;
  // Write only to the existing ignored local env. Never print the connection string.
  await appendFile(
    ".env.local",
    `\nBRAIN_PREVIEW_ENABLED=true\nBRAIN_DATABASE_URL=${url.href}\n`,
  );
  await db.query("COMMIT");
  console.log(
    "Local Brain login configured. Credentials saved only in ignored .env.local.",
  );
} catch (error) {
  await db.query("ROLLBACK");
  throw error;
} finally {
  await db.end();
}
