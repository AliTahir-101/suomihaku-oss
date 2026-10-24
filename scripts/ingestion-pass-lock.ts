import { Client } from "pg";
// Dedicated session, never a pooled advisory lock. PostgreSQL releases it on exit.
export const INGESTION_PASS_LOCK = 747296;
export async function acquireIngestionPass(
  connectionString: string,
  lost: () => void,
) {
  const client = new Client({
    connectionString,
    connectionTimeoutMillis: 3000,
    statement_timeout: 3000,
    keepAlive: true,
  });
  client.on("error", lost);
  try {
    await client.connect();
    const result = await client.query<{ acquired: boolean }>(
      "SELECT pg_try_advisory_lock($1) AS acquired",
      [INGESTION_PASS_LOCK],
    );
    if (!result.rows[0]?.acquired)
      throw Error("INGESTION_PASS_ALREADY_RUNNING");
  } catch (error) {
    await client.end();
    throw error;
  }
  let released = false;
  return async () => {
    if (!released) {
      released = true;
      await client.end();
    }
  };
}
