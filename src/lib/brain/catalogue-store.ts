import "server-only";
import { Prisma } from "@prisma/client";
import { withDatabase } from "../db";
import {
  describeSchema,
  refreshCatalogue,
  type CatalogueSnapshot,
} from "./database-catalogue";
const key = "brain-schema-catalogue-v1";
export async function catalogueState(mode?: "refresh" | "rebuild") {
  if (process.env.APP_ENV !== "local") throw Error("LOCAL_ONLY");
  const current = describeSchema(Prisma.dmmf.datamodel.models);
  return withDatabase((db) =>
    db.$transaction(
      async (tx) => {
        if (mode) await tx.$executeRaw`SELECT pg_advisory_xact_lock(747289)`;
        const saved = await tx.appMetadata.findUnique({ where: { key } });
        const previous = saved
          ? (JSON.parse(saved.value) as CatalogueSnapshot)
          : null;
        const result = refreshCatalogue(previous, current, mode ?? "refresh");
        if (
          mode &&
          (!saved ||
            mode === "rebuild" ||
            result.changes.added +
              result.changes.changed +
              result.changes.removed >
              0)
        ) {
          await tx.appMetadata.upsert({
            where: { key },
            create: { key, value: JSON.stringify(result.snapshot) },
            update: { value: JSON.stringify(result.snapshot) },
          });
        }
        return {
          entries: result.snapshot.entries,
          changes: result.changes,
          saved: !!saved || !!mode,
        };
      },
      { timeout: 5000 },
    ),
  );
}
