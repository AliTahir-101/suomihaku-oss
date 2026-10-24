import type { PrismaClient } from "@prisma/client";
import { readFile } from "node:fs/promises";
import { parseEnv } from "node:util";
import { MAX_BROWSER_MS } from "../src/lib/brain/ingestion/policy";

// Explicit local collection mode. It never certifies retrieval or enables chat.
export function assertCollectionEnvironment(env: Record<string, string | undefined>) {
  if (env.APP_ENV !== "local" || env.BRAIN_CHAT_ENABLED !== "false")
    throw Error("COLLECTION_REQUIRES_CHAT_DISABLED");
  if (env.BRAIN_CHAT_PROVIDER !== "ollama" ||
      (env.BRAIN_EMBEDDING_PROVIDER ?? "ollama") !== "ollama" ||
      env.BRAIN_REMOTE_EMBEDDINGS_ENABLED !== "false")
    throw Error("COLLECTION_REQUIRES_LOCAL_MODELS");
  if (!["5000", "unlimited"].includes(env.BRAIN_SOURCE_PAGE_LIMIT ?? ""))
    throw Error("COLLECTION_CHECKPOINT_CONFIG");
}
export async function collectionCheckpoint(db: PrismaClient) {
  assertCollectionEnvironment(process.env);
  // Re-read durable configuration so changing it stops an already running pass.
  const config = parseEnv(await readFile(".env.local", "utf8"));
  if (config.BRAIN_CHAT_ENABLED !== "false")
    throw Error("COLLECTION_REQUIRES_CHAT_DISABLED");
  const response = await fetch("http://127.0.0.1:18790/api/search", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: "{}", redirect: "error", signal: AbortSignal.timeout(10000),
  });
  if (response.status !== 404) throw Error("COLLECTION_CHAT_STILL_ACCESSIBLE");
  const [row] = await db.$queryRaw<{ missing: number; invalid: number }[]>`
    SELECT (SELECT count(*)::int FROM "BrainWebSource" s WHERE NOT EXISTS
      (SELECT 1 FROM "BrainWebChunk" c WHERE c.url=s.url)) AS missing,
      (SELECT count(*)::int FROM "BrainWebChunk" WHERE embedding IS NULL OR length(trim(text))=0) AS invalid`;
  if (!row || row.missing || row.invalid) throw Error("COLLECTION_STORAGE_INTEGRITY");
  const budgets = await db.$queryRaw<{ limitMs: number; halted: boolean; accountedMs: number }[]>`
    SELECT b."limitMs", b.halted,
      (b."baselineMs"+COALESCE(sum(r."chargedMs"),0))::int AS "accountedMs"
    FROM "BrainBrowserBudget" b LEFT JOIN "BrainBrowserReservation" r ON r."budgetId"=b.id
    WHERE b."startsAt"<=NOW() AND b."endsAt">NOW() GROUP BY b.id LIMIT 2`;
  if (budgets.length !== 1 || budgets[0].halted || budgets[0].limitMs > MAX_BROWSER_MS)
    throw Error("BROWSER_BUDGET_UNVERIFIED");
  if (budgets[0].accountedMs >= budgets[0].limitMs) throw Error("BROWSER_MONTHLY_LIMIT");
  return { kind: "collection", status: "passed", at: new Date().toISOString(),
    chatDisabled: true, retrievalCertified: false, ...row, budget: budgets[0] };
}
