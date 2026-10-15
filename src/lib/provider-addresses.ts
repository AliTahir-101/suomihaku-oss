import { createHash } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { boundedBody } from "./auth-policy";
const stat = "https://pxdata.stat.fi";
const ptv = "https://api-gw.palvelutietovaranto.suomi.fi";
export const sourceAddresses = [
  ...["11ra", "11rm", "11rp", "11rq"].map(
    (t) => stat + "/PxWeb/api/v1/en/StatFin/vaerak/" + t + ".px",
  ),
  stat + "/PxWeb/api/v1/en/StatFin/muutl/11a9.px",
  stat + "/PxWeb/api/v1/en/StatFin/tyokay/115x.px",
  ...["15fa", "15fc"].map(
    (t) => stat + "/PxWeb/api/v1/en/StatFin/asvu/" + t + ".px",
  ),
  ...[
    "organization",
    "general-description",
    "service",
    "service-channel",
    "connection",
  ].flatMap((e) =>
    ["search", "archived"].map((kind) => ptv + "/api/v12/" + e + "/" + kind),
  ),
];
export type AddressRecord = {
  source: string;
  target: string | null;
  approved: string | null;
  reason: string;
  count: number;
  firstSeen: string;
  lastSeen: string;
  state: "pending" | "approved" | "dismissed";
};
export function addressKey(source: string) {
  const index = sourceAddresses.indexOf(source);
  if (index < 0) throw Error("ADDRESS_SOURCE");
  return (
    "provider-address:" + createHash("sha256").update(source).digest("hex")
  );
}
/** Exact HTTPS origins and known API namespaces; never suffix matching. */
export function safeTarget(source: string, target: string): boolean {
  try {
    const from = new URL(source),
      to = new URL(target);
    return (
      sourceAddresses.includes(source) &&
      to.origin === from.origin &&
      to.protocol === "https:" &&
      !to.username &&
      !to.password &&
      !to.search &&
      !to.hash &&
      to.pathname.replace(/\/v[0-9]+\//, "/v/").replace(/\/$/, "") ===
        from.pathname.replace(/\/v[0-9]+\//, "/v/").replace(/\/$/, "") &&
      to.href.length <= 300 &&
      /^[a-zA-Z0-9/_.-]+$/.test(to.pathname) &&
      (from.origin === stat
        ? /^\/PxWeb\/api\/v[0-9]+\/en\/StatFin\/[a-z]+\/[a-z0-9]+\.px$/.test(
            to.pathname,
          )
        : /^\/api\/v[0-9]+\/(organization|general-description|service|service-channel|connection)\/(search|archived)$/.test(
            to.pathname,
          )) &&
      to.href !== source
    );
  } catch {
    return false;
  }
}
export function proposal(
  source: string,
  current: URL,
  location: string | null,
) {
  try {
    if (!location || location.length > 1000) throw Error();
    const target = new URL(location, current);
    if (target.search && target.search !== current.search)
      return { target: null, reason: "Query changes need developer review" };
    target.search = "";
    if (
      !safeTarget(source, target.href) ||
      target.href === current.origin + current.pathname
    )
      return { target: null, reason: "Address needs developer review" };
    return { target: target.href, reason: "Same-origin address change" };
  } catch {
    return { target: null, reason: "Invalid redirect address" };
  }
}
export async function listAddresses(db: PrismaClient) {
  const rows = await db.appMetadata.findMany({
    where: { key: { in: sourceAddresses.map(addressKey) } },
    orderBy: { updatedAt: "desc" },
    take: 15,
  });
  return rows.map((r) => ({
    key: r.key,
    revision: r.updatedAt.toISOString(),
    ...(JSON.parse(r.value) as AddressRecord),
  }));
}
/** One bounded configuration read per import on its already-open connection. */
export async function managedProviderFetch(
  db: PrismaClient,
  fetcher: typeof fetch = fetch,
): Promise<typeof fetch> {
  const records = new Map((await listAddresses(db)).map((r) => [r.source, r]));
  const recorded = new Set<string>();
  return async (input, init) => {
    const original = new URL(
      input instanceof Request ? input.url : String(input),
    );
    const source = original.origin + original.pathname;
    if (!sourceAddresses.includes(source))
      return fetcher(input, { ...init, redirect: "manual" });
    const configured = records.get(source)?.approved;
    const actual = new URL(original);
    if (configured && safeTarget(source, configured))
      actual.pathname = new URL(configured).pathname;
    const response = await fetcher(actual, { ...init, redirect: "manual" });
    if (
      [301, 302, 303, 307, 308].includes(response.status) &&
      !recorded.has(source)
    ) {
      recorded.add(source);
      const next = proposal(source, actual, response.headers.get("location"));
      const now = new Date().toISOString();
      const key = addressKey(source);
      await db.$transaction(async (tx) => {
        await tx.$executeRaw`INSERT INTO "AppMetadata"(key,value,"updatedAt")
          VALUES (${key},'{}',NOW()) ON CONFLICT (key) DO NOTHING`;
        const rows = await tx.$queryRaw<
          Array<{ value: string }>
        >`SELECT value FROM "AppMetadata" WHERE key=${key} FOR UPDATE`;
        const old = JSON.parse(rows[0].value) as Partial<AddressRecord>;
        const same = old.target === next.target && old.reason === next.reason;
        const value: AddressRecord = {
          source,
          ...next,
          approved: old.approved ?? null,
          count: Math.min(1000000, (old.count ?? 0) + 1),
          firstSeen: old.firstSeen ?? now,
          lastSeen: now,
          state: same && old.state === "dismissed" ? "dismissed" : "pending",
        };
        await tx.appMetadata.update({
          where: { key },
          data: { value: JSON.stringify(value) },
        });
      });
    }
    return response;
  };
}
export async function reviewAddress(
  db: PrismaClient,
  actor: string,
  key: string,
  revision: string,
  action: "approve" | "dismiss" | "rollback",
  fetcher: typeof fetch = fetch,
  ptvKey = process.env.PTV_API_KEY,
) {
  if (!sourceAddresses.map(addressKey).includes(key))
    throw Error("ADDRESS_SOURCE");
  const row = await db.appMetadata.findUnique({ where: { key } });
  if (!row || row.updatedAt.toISOString() !== revision)
    throw Error("ADDRESS_CHANGED");
  const record = JSON.parse(row.value) as AddressRecord;
  if (action === "approve") {
    if (
      record.state !== "pending" ||
      !record.target ||
      !safeTarget(record.source, record.target)
    )
      throw Error("ADDRESS_REVIEW_REQUIRED");
    const url = new URL(record.target);
    const isPtv = url.origin === ptv;
    if (isPtv) {
      if (!ptvKey) throw Error("PTV_KEY_MISSING");
      url.search = "?page=1&pageSize=1";
    }
    const response = await fetcher(url, {
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
      headers: isPtv
        ? { "x-api-key": ptvKey!, Accept: "application/json" }
        : { Accept: "application/json" },
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw Error("ADDRESS_PROBE_FAILED");
    }
    const data = JSON.parse(await boundedBody(response, 1024 * 1024));
    if (
      isPtv
        ? !Array.isArray(data?.items) || !Number.isInteger(data?.totalItems)
        : !Array.isArray(data?.variables) || !data.variables.length
    )
      throw Error("ADDRESS_SCHEMA");
    record.approved = record.target;
    record.state = "approved";
  } else if (action === "rollback") {
    record.approved = null;
    record.state = "dismissed";
  } else record.state = "dismissed";
  await db.$transaction(async (tx) => {
    if (action !== "dismiss") {
      // Fence against the same lease row used by importers before changing paths.
      const provider = record.source.startsWith(stat) ? "statfin" : "ptv";
      await tx.$executeRaw`INSERT INTO "ProviderLease"(key,token,"expiresAt","nextCallAt") VALUES (${provider},NULL,NOW(),NOW()) ON CONFLICT(key) DO NOTHING`;
      const leases = await tx.$queryRaw<
        Array<{ active: boolean }>
      >`SELECT (token IS NOT NULL AND "expiresAt">NOW()) AS active FROM "ProviderLease" WHERE key=${provider} FOR UPDATE`;
      if (
        leases[0]?.active ||
        (provider === "ptv" &&
          (await tx.ptvBuild.count({
            where: {
              status: { in: ["staging", "failed"] },
              catalogueKey: "finland-v1-live",
              startedAt: { gte: new Date(Date.now() - 86400000) },
            },
          })))
      )
        throw Error("ADDRESS_IMPORT_ACTIVE");
    }
    const changed = await tx.appMetadata.updateMany({
      where: { key, value: row.value, updatedAt: row.updatedAt },
      data: { value: JSON.stringify(record), updatedAt: new Date() },
    });
    if (changed.count !== 1) throw Error("ADDRESS_CHANGED");
    await tx.auditEvent.create({
      data: {
        actorId: actor,
        action: "provider-address." + action,
        target: key,
        detail: { source: record.source, target: record.approved },
      },
    });
  });
}
