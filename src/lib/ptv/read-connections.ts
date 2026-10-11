import { Prisma, type PrismaClient, type PtvEntity } from "@prisma/client";
/** One indexed, parameterized query; six rows per service includes an overflow
 * sentinel. A service with thousands of channels cannot crowd out other cards. */
export async function readServiceConnections(
  db: PrismaClient,
  buildId: string,
  serviceIds: string[],
) {
  const ids = [...new Set(serviceIds)];
  if (ids.length > 20) throw Error("Service page exceeds read budget");
  if (!ids.length) return { connections: [] as PtvEntity[], truncated: false };
  const rows = await db.$queryRaw<PtvEntity[]>(Prisma.sql`
 SELECT c.* FROM (VALUES ${Prisma.join(ids.map((id) => Prisma.sql`(${id})`))}) AS selected("serviceId")
 CROSS JOIN LATERAL (
   SELECT * FROM "PtvEntity" WHERE "buildId"=${buildId} AND entity='connection'
   AND "serviceId"=selected."serviceId" ORDER BY "contentId" LIMIT 6
 ) c`);
  const connections = ids.flatMap((id) =>
    rows.filter((r) => r.serviceId === id).slice(0, 5),
  );
  return {
    connections,
    truncated: ids.some(
      (id) => rows.filter((r) => r.serviceId === id).length > 5,
    ),
  };
}
