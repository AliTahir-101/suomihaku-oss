// Historical standalone-explorer verification; not the current services-page acceptance gate.
// See docs/DEVELOPER_GUIDE.md before using this script.
import { readNationalDirectory } from "../src/lib/ptv/read-directory";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { loadLocalDatabase } from "./local-env";
import { coverageFor } from "../src/lib/ptv/coverage";
import { readConnected } from "../src/lib/statistics/read-connected";
const target = loadLocalDatabase();
const mode = process.argv.includes("--live") ? "live" : "fixture";
if (process.argv.slice(2).some((a) => a !== "--live"))
  throw Error("Use --live or no arguments");
const db = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: target.connectionString,
    max: 2,
    statement_timeout: 3000,
  }),
});
try {
  const first = await readConnected(db, mode, "KU091", "Helsinki", "en", "", 1);
  assert.ok(first.buildId);
  assert.ok(first.services.length > 0 && first.services.length <= 10);
  assert.ok(first.services.every((s) => s.channels.length <= 5));
  const seed = first.services.find((s) => s.organizationId)!;
  assert.ok(seed);
  const related = await readConnected(
    db,
    mode,
    "KU091",
    "Helsinki",
    "en",
    "",
    1,
    seed.id.replace(/^service:/, ""),
  );
  assert.ok(related.relatedTo);
  const expectedRelated = await db.ptvEntity.count({
    where: {
      buildId: first.buildId,
      entity: "service",
      organizationId: seed.organizationId,
      contentId: { not: seed.id.replace(/^service:/, "") },
      ...coverageFor("091", "", ""),
    },
  });
  assert.equal(related.serviceCount, expectedRelated);
  assert.equal(related.services.length, Math.min(10, expectedRelated));
  assert.ok(related.services.length <= 10);
  assert.ok(
    related.services.every(
      (s) => s.organizationId === seed.organizationId && s.id !== seed.id,
    ),
  );
  await assert.rejects(
    readConnected(db, mode, "KU091", "Helsinki", "en", "", 1, "invalid"),
  );
  const directory = await readNationalDirectory(
    db,
    mode,
    "",
    1,
    "091",
    "",
    "",
    seed.id.replace(/^service:/, ""),
  );
  assert.ok(directory);
  assert.equal(directory.count, expectedRelated);
  assert.ok(
    directory.services.every(
      (s) =>
        s.organizationId === seed.organizationId &&
        s.contentId !== seed.id.replace(/^service:/, ""),
    ),
  );
  const search = await readConnected(
    db,
    mode,
    "KU091",
    "Helsinki",
    "en",
    first.services[0].name,
    1,
  );
  assert.ok(search.services.some((s) => s.id === first.services[0].id));
  const none = await readConnected(
    db,
    mode,
    "KU091",
    "Helsinki",
    "en",
    "zzzz-no-service-match-123456789",
    1,
  );
  assert.equal(none.serviceCount, 0);
  assert.equal(none.services.length, 0);
  await assert.rejects(
    readConnected(db, mode, "KU091", "Helsinki", "en", "", 0),
  );
  if ((first.serviceCount ?? 0) > 10) {
    const second = await readConnected(
      db,
      mode,
      "KU091",
      "Helsinki",
      "en",
      "",
      2,
    );
    assert.ok(
      second.services.every((s) => !first.services.some((a) => a.id === s.id)),
    );
  }
  for (const service of first.services)
    for (const channel of service.channels)
      for (const link of channel.contact?.links ?? [])
        assert.match(link.url, /^https?:\/\//);
  console.log(
    JSON.stringify({
      mode,
      buildId: first.buildId,
      matching: first.serviceCount,
      relatedMatches: related.serviceCount,
      returned: first.services.length,
      channels: first.services.reduce((n, s) => n + s.channels.length, 0),
      checks:
        "search, empty states, pagination, bounds, safe links and same-publisher coverage passed",
    }),
  );
} finally {
  await db.$disconnect();
}
