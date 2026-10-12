// Synthetic full-size runtime test; never deploy this entrypoint.
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { importPopulation } from "../../src/lib/statistics/import";
import metadata from "../fixtures/statfin/languages/metadata.json";
import { object } from "../../src/lib/statistics/catalogue";
export default {
  fetch() {
    return new Response("Not found", { status: 404 });
  },
  async scheduled(_event, env) {
    const db = new PrismaClient({
      adapter: new PrismaPg({
        connectionString: env.REFRESH_DB.connectionString,
        max: 2,
      }),
    });
    try {
      const target = await db.$queryRaw<
        Array<{ name: string }>
      >`SELECT current_database() AS name`;
      if (!/^suomihaku_test_[a-f0-9]{32}$/.test(target[0]?.name ?? ""))
        throw Error("Test database required");
      const read = async (query?: unknown) => {
        if (!query) return metadata;
        const selection = object(query).query as Array<{
          code: string;
          selection: { values: string[] };
        }>;
        const ids = selection.map((x) => x.code),
          size = selection.map((x) => x.selection.values.length);
        const dimension = Object.fromEntries(
          selection.map((x) => [
            x.code,
            {
              category: {
                index: x.selection.values,
                ...(x.code === "contentscode"
                  ? {
                      unit: {
                        "vaerak-vaesto": { base: "number", decimals: 0 },
                      },
                    }
                  : {}),
              },
            },
          ]),
        );
        return {
          class: "dataset",
          version: "2.0",
          id: ids,
          size,
          dimension,
          value: Array(size.reduce((a, b) => a * b, 1)).fill(1),
          updated: "2026-04-01T05:00:00Z",
        };
      };
      const first = await importPopulation(db, {
        mode: "live",
        scope: "languages",
        read,
      });
      if (first.cells !== 313326 || !first.published)
        throw Error("Full capture failed");
      const second = await importPopulation(db, {
        mode: "live",
        scope: "languages",
        read,
      });
      if (second.published || first.hash !== second.hash)
        throw Error("Idempotent capture failed");
      let requests = 0,
        rejected = false;
      try {
        await importPopulation(db, {
          mode: "live",
          scope: "languages",
          read: async (query) => {
            if (query && ++requests === 2) throw Error("SOURCE_NETWORK");
            return read(query);
          },
        });
      } catch {
        rejected = true;
      }
      if (!rejected) throw Error("Expected interrupted capture");
      const published = await db.statisticDataset.findUniqueOrThrow({
        where: { key: "languages-municipalities-2026" },
      });
      if (published.currentVersionId !== first.versionId)
        throw Error("Failed capture replaced last-good data");
      if (
        (await db.statisticVersion.count({
          where: { contentHash: { startsWith: "capture:" } },
        })) !== 0
      )
        throw Error("Temporary capture leaked");
      console.log(
        "PASS full-size 313326-row streamed import and repeat no-op in Workers runtime",
      );
    } finally {
      await db.$disconnect();
    }
  },
} satisfies ExportedHandler<RefreshEnv>;
