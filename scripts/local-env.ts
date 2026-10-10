import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { localDatabaseTarget, readEnvironment } from "../src/lib/config";
export function loadLocalDatabase() {
  if (existsSync(".env.local")) loadEnvFile(".env.local");
  const config = readEnvironment(process.env);
  if (config.environment !== "local")
    throw new Error("This command only supports APP_ENV=local");
  const value = process.env.DIRECT_DATABASE_URL;
  const target = localDatabaseTarget(value);
  return { ...target, connectionString: value! };
}
