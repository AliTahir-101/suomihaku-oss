import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import {
  sourceAddresses,
  managedProviderFetch,
  listAddresses,
  reviewAddress,
} from "../../src/lib/provider-addresses";
export async function verifyProviderAddresses(db: PrismaClient) {
  const source = sourceAddresses[0],
    target = source.replace("/v1/", "/v2/");
  let calls = 0;
  const redirect: typeof fetch = async (_url, init) => {
    calls++;
    assert.equal(init?.redirect, "manual");
    return new Response(null, { status: 307, headers: { Location: target } });
  };
  const read = await managedProviderFetch(db, redirect);
  for (let i = 0; i < 3; i++) await read(source);
  let rows = await listAddresses(db);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].count, 1);
  assert.equal(calls, 3);
  const first = rows[0];
  const probe: typeof fetch = async (url, init) => {
    assert.equal(String(url), target);
    assert.equal(init?.redirect, "manual");
    return Response.json({ variables: [{ code: "year" }] });
  };
  await reviewAddress(
    db,
    "test-admin",
    first.key,
    first.revision,
    "approve",
    probe,
  );
  await assert.rejects(
    reviewAddress(
      db,
      "test-admin",
      first.key,
      first.revision,
      "approve",
      probe,
    ),
    /ADDRESS_CHANGED/,
  );
  let resolved = "";
  const direct = await managedProviderFetch(db, async (url, init) => {
    resolved = String(url);
    assert.equal(init?.method, "POST");
    return Response.json({ ok: true });
  });
  await direct(source, { method: "POST", body: "query" });
  assert.equal(resolved, target);
  rows = await listAddresses(db);
  await reviewAddress(
    db,
    "test-admin",
    rows[0].key,
    rows[0].revision,
    "rollback",
  );
  const rollback = await managedProviderFetch(db, async (url) => {
    assert.equal(String(url), source);
    return Response.json({ ok: true });
  });
  await rollback(source);
  const unsafe = await managedProviderFetch(
    db,
    async () =>
      new Response(null, {
        status: 302,
        headers: { Location: "https://evil.test/secret?token=credential" },
      }),
  );
  await unsafe(source);
  rows = await listAddresses(db);
  assert.equal(rows[0].target, null);
  assert.ok(!JSON.stringify(rows).includes("credential"));
  await assert.rejects(
    reviewAddress(
      db,
      "test-admin",
      rows[0].key,
      rows[0].revision,
      "approve",
      probe,
    ),
    /ADDRESS_REVIEW_REQUIRED/,
  );
  const again = await managedProviderFetch(db, redirect);
  await again(source);
  rows = await listAddresses(db);
  await db.providerLease.update({
    where: { key: "statfin" },
    data: { token: "active", expiresAt: new Date(Date.now() + 60000) },
  });
  await assert.rejects(
    reviewAddress(
      db,
      "test-admin",
      rows[0].key,
      rows[0].revision,
      "approve",
      probe,
    ),
    /ADDRESS_IMPORT_ACTIVE/,
  );
  await db.providerLease.update({
    where: { key: "statfin" },
    data: { token: null },
  });
  assert.equal(
    await db.auditEvent.count({
      where: { action: { startsWith: "provider-address." } },
    }),
    2,
  );
  const ptvSource = sourceAddresses.find((s) =>
      s.includes("/organization/search"),
    )!,
    ptvTarget = ptvSource.replace("/v12/", "/v13/");
  const ptvRead = await managedProviderFetch(
    db,
    async () =>
      new Response(null, { status: 308, headers: { Location: ptvTarget } }),
  );
  await ptvRead(ptvSource + "?page=3&pageSize=100");
  const ptvRecord = (await listAddresses(db)).find(
    (r) => r.source === ptvSource,
  )!;
  let probes = 0;
  await assert.rejects(
    reviewAddress(
      db,
      "test-admin",
      ptvRecord.key,
      ptvRecord.revision,
      "approve",
      async (url, init) => {
        probes++;
        assert.equal(new URL(String(url)).origin, new URL(ptvSource).origin);
        assert.equal(
          new Headers(init?.headers).get("x-api-key"),
          "synthetic-key",
        );
        assert.equal(init?.redirect, "manual");
        return new Response(null, {
          status: 302,
          headers: { Location: "https://evil.test" },
        });
      },
      "synthetic-key",
    ),
    /ADDRESS_PROBE_FAILED/,
  );
  assert.equal(probes, 1);
  assert.equal(
    (await listAddresses(db)).find((r) => r.source === ptvSource)?.approved,
    null,
  );
  // Isolated test database only; keep other integration scenarios on original URLs.
  await db.appMetadata.deleteMany({
    where: { key: { startsWith: "provider-address:" } },
  });
}
