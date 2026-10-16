import pg from "pg";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { loadLocalDatabase } from "./local-env";
import { queueJob, runJobTick } from "../src/lib/jobs";
import {
  safetyScopes,
  safetyJob,
  safetyKey,
} from "../src/lib/statistics/safety";
const target = loadLocalDatabase();
const name = "suomihaku_test_" + randomUUID().replaceAll("-", "");
const uri = new URL(target.connectionString);
uri.pathname = "/" + name;
const admin = new pg.Client({ connectionString: target.connectionString });
await admin.connect();
await admin.query('CREATE DATABASE "' + name + '"');
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: uri.href, max: 2 }),
});
try {
  assert.equal(
    spawnSync(
      process.execPath,
      ["node_modules/prisma/build/index.js", "migrate", "deploy"],
      {
        env: { ...process.env, DIRECT_DATABASE_URL: uri.href },
        encoding: "utf8",
      },
    ).status,
    0,
  );
  assert.equal(
    await db.jobRun.count({ where: { status: { in: ["queued", "running"] } } }),
    0,
    "Do not compete with active local jobs",
  );
  for (const scope of safetyScopes) {
    const key = safetyJob(scope);
    await assert.rejects(
      queueJob(db, "local-verification", false, key, "fixture"),
      /live mode/,
    );
    for (let attempt = 0; attempt < 2; attempt++) {
      const before = await db.statisticDataset.findUnique({
        where: { key: safetyKey(scope) },
      });
      const id = await queueJob(db, "local-verification", false, key, "live");
      assert.equal(
        await queueJob(db, "local-verification", false, key, "live"),
        id,
      );
      await runJobTick(db);
      const run = await db.jobRun.findUniqueOrThrow({ where: { id: id! } });
      assert.equal(run.status, "succeeded", JSON.stringify(run.result));
      if (before)
        assert.equal(
          (
            await db.statisticDataset.findUniqueOrThrow({
              where: { key: safetyKey(scope) },
            })
          ).currentVersionId,
          before.currentVersionId,
        );
      console.log(
        JSON.stringify({
          job: key,
          status: run.status,
          repeatNoOp: attempt === 1,
        }),
      );
    }
  }
} finally {
  await db.$disconnect();
  await admin.query('DROP DATABASE "' + name + '"');
  await admin.end();
}
