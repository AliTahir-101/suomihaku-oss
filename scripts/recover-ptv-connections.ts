import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { loadLocalDatabase } from "./local-env";
import { recoverConnectionBatch } from "../src/lib/ptv/recover-connections";
import { importNationalPtv } from "../src/lib/ptv/national-import";
const target = loadLocalDatabase();
const id = process.argv[2];
if (process.argv.length !== 4 || process.argv[3] !== "--live")
  throw Error("Use explicit build UUID and --live");
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: target.connectionString, max: 2 }),
});
try {
  const saved = await db.ptvBuild.findUniqueOrThrow({ where: { id } });
  let reconciliating =
    saved.status === "staging" &&
    (saved.syncState as { connectionRepair?: { completed?: boolean } })
      .connectionRepair?.completed === true;
  let transientFailures = 0;
  for (let tick = 0; tick < 2000; tick++) {
    try {
      const result = reconciliating
        ? await importNationalPtv(db, { mode: "live" })
        : await recoverConnectionBatch(db, id);
      transientFailures = 0;
      console.log(JSON.stringify(result));
      if (!result.pending) {
        if (reconciliating) process.exitCode = 0;
        if (reconciliating) break;
        reconciliating = true;
      }
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      if (
        ![
          "PTV_BUSY",
          "PTV_NETWORK",
          "PTV_RUN_BUDGET",
          "PTV_BYTE_BUDGET",
          "PTV_DEFERRED",
          "PTV_RETRY_EXHAUSTED",
        ].includes(code) ||
        ++transientFailures > 10
      )
        throw error;
      console.log(
        JSON.stringify({
          pending: true,
          retry: transientFailures,
          error: code,
        }),
      );
      await new Promise((resolve) => setTimeout(resolve, 30000));
    }
    if (tick === 1999) throw Error("PTV_REPAIR_BUDGET");
  }
} catch (error) {
  console.error(
    error instanceof Error && /^PTV_[A-Z_]+$/.test(error.message)
      ? error.message
      : "PTV_RECOVERY_FAILED",
  );
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
