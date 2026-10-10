import { spawnSync } from "node:child_process";
import { loadLocalDatabase } from "./local-env";
const target = loadLocalDatabase();
console.log(
  `Applying committed local migrations: ${target.host}/${target.database}`,
);
const result = spawnSync(
  process.execPath,
  ["node_modules/prisma/build/index.js", "migrate", "deploy"],
  {
    stdio: "inherit",
    env: { ...process.env, DIRECT_DATABASE_URL: target.connectionString },
  },
);
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
