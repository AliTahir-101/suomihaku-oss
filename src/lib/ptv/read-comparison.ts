import type { PrismaClient } from "@prisma/client";
import { coverageFor } from "./coverage";
import { nationalKey } from "./national-contract";

/** Current directory coverage, not historical municipal provision or quality. */
export async function readServiceComparison(
  db: PrismaClient,
  mode: "live" | "fixture",
  codes: string[],
) {
  if (
    codes.length < 2 ||
    codes.length > 4 ||
    new Set(codes).size !== codes.length ||
    codes.some((c) => !/^KU\d{3}$/.test(c))
  )
    throw Error("COMPARISON_AREAS");
  const catalogue = await db.ptvCatalogue.findUnique({
    where: { key: nationalKey(mode) },
    select: {
      currentBuild: { select: { id: true, status: true, publishedAt: true } },
    },
  });
  const build = catalogue?.currentBuild;
  if (!build || build.status !== "published" || !build.publishedAt) return null;
  const counts = await Promise.all(
    codes.map(async (code) => ({
      code,
      count: await db.ptvEntity.count({
        where: {
          buildId: build.id,
          entity: "service",
          ...coverageFor(code.slice(2), "", ""),
        },
      }),
    })),
  );
  return { publishedAt: build.publishedAt.toISOString(), counts };
}
