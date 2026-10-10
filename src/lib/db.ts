import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { localDatabaseTarget, readEnvironment } from "./config";

export async function withDatabase<T>(
  operation: (db: PrismaClient) => Promise<T>,
): Promise<T> {
  const config = readEnvironment(process.env);
  // Validate the configured origin, not Hyperdrive's internal proxy hostname.
  if (config.environment === "local")
    localDatabaseTarget(process.env.DATABASE_URL);
  let connectionString: string | undefined;
  try {
    connectionString = getCloudflareContext().env.HYPERDRIVE?.connectionString;
  } catch {
    /* Standard Node development has no Workers context. */
  }
  if (!connectionString) {
    if (config.environment !== "local")
      throw new Error("Managed database binding required");
    connectionString = process.env.DATABASE_URL;
  }

  if (!connectionString) throw new Error("Database is not configured");
  const db = new PrismaClient({
    adapter: new PrismaPg({
      connectionString,
      max: 2,
      connectionTimeoutMillis: 3000,
      idleTimeoutMillis: 1000,
      statement_timeout: 3000,
      query_timeout: 3000,
    }),
  });
  try {
    return await operation(db);
  } finally {
    await db.$disconnect();
  }
}
