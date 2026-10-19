import { chatModels, modelProvider } from "./model-provider";
import {
  localChatBudgetEnabled,
  localNeuronReservation,
  localBudgetReset,
  LOCAL_NEURON_LIMIT,
  LEGACY_CALL_NEURONS,
} from "./local-chat-budget";
import { withDatabase } from "../db";
import {
  defaultSettings,
  searchSettings,
  resetTimes,
  SearchLimit,
} from "./chat-limits";
const settingKey = "brain-search-settings";
export async function readSearchSettings() {
  return withDatabase(async (db) => {
    const r = await db.appMetadata.findUnique({ where: { key: settingKey } });
    return r ? searchSettings(JSON.parse(r.value)) : defaultSettings;
  });
}
export async function searchAdminState() {
  return withDatabase(async (db) => {
    const r = await db.appMetadata.findUnique({ where: { key: settingKey } });
    const settings = r ? searchSettings(JSON.parse(r.value)) : defaultSettings;
    const now = new Date();
    const buckets = await db.rateBucket.findMany({
      where: {
        key: {
          in: [
            "brain-search-daily",
            "brain-search-monthly",
            "brain-search-local-neurons",
          ],
        },
      },
    });
    const resets = resetTimes(now);
    return {
      settings,
      provider: modelProvider(process.env),
      model: chatModels[modelProvider(process.env)],
      localBudget:
        (process.env.BRAIN_CHAT_PROVIDER ?? "cloudflare") === "cloudflare" &&
        localChatBudgetEnabled(process.env, true)
          ? {
              limit: LOCAL_NEURON_LIMIT,
              used:
                buckets.find(
                  (b) =>
                    b.key === "brain-search-local-neurons" && b.expires > now,
                )?.count ??
                (buckets.some((b) => b.key === "brain-search-local-neurons")
                  ? 0
                  : (buckets.find(
                      (b) => b.key === "brain-search-daily" && b.expires > now,
                    )?.count ?? 0) * LEGACY_CALL_NEURONS),
              reset: localBudgetReset(now).toISOString(),
            }
          : null,
      usage: {
        daily:
          buckets.find((b) => b.key === "brain-search-daily" && b.expires > now)
            ?.count ?? 0,
        monthly:
          buckets.find(
            (b) => b.key === "brain-search-monthly" && b.expires > now,
          )?.count ?? 0,
      },
      resets: {
        daily: resets.daily.toISOString(),
        monthly: resets.monthly.toISOString(),
      },
    };
  });
}
export async function saveSearchSettings(value: unknown) {
  const settings = searchSettings(value);
  await withDatabase((db) =>
    db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(747281)`;
      await tx.appMetadata.upsert({
        where: { key: settingKey },
        create: { key: settingKey, value: JSON.stringify(settings) },
        update: { value: JSON.stringify(settings) },
      });
    }),
  );
  return settings;
}
export async function reserveChatCall(
  admin: boolean,
  inputBytes = 24000,
  provider: "cloudflare" | "openai" = "cloudflare",
) {
  return withDatabase((db) =>
    db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(747281)`;
      const r = await tx.appMetadata.findUnique({ where: { key: settingKey } });
      const s = r ? searchSettings(JSON.parse(r.value)) : defaultSettings;
      if (!s.live && !admin) throw new SearchLimit("draft");
      const now = new Date();
      const resets = resetTimes(now);
      const local =
        provider === "cloudflare" && localChatBudgetEnabled(process.env, admin);
      if (local) {
        const key = "brain-search-local-neurons";
        const old = await tx.rateBucket.findUnique({ where: { key } });
        // Keep earlier pilot use charged on the first transition; never reset usage.
        const legacy = !old
          ? await tx.rateBucket.findUnique({
              where: { key: "brain-search-daily" },
            })
          : null;
        const used =
          old && old.expires > now
            ? old.count
            : !old && legacy && legacy.expires > now
              ? legacy.count * LEGACY_CALL_NEURONS
              : 0;
        const cost = localNeuronReservation(inputBytes);
        const expires = localBudgetReset(now);
        if (used + cost > LOCAL_NEURON_LIMIT)
          throw new SearchLimit("daily", expires.toISOString());
        await tx.rateBucket.upsert({
          where: { key },
          create: { key, count: used + cost, expires },
          update: { count: used + cost, expires },
        });
      }
      // Fixed rows are reused after expiry; no growing per-request history. Monthly wins.
      for (const b of [
        {
          kind: "monthly" as const,
          key: "brain-search-monthly",
          limit: s.monthly,
          reset: resets.monthly,
        },
        {
          kind: "daily" as const,
          key: "brain-search-daily",
          limit: s.daily,
          reset: resets.daily,
        },
        {
          kind: "busy" as const,
          key: "brain-search-burst",
          limit: 4,
          reset: new Date(now.getTime() + 10000),
        },
      ]) {
        const old = await tx.rateBucket.findUnique({ where: { key: b.key } });
        const active = old && old.expires > now;
        const used = active ? old.count : 0;
        if ((!local || b.kind === "busy") && used >= b.limit)
          throw new SearchLimit(
            b.kind,
            (active ? old.expires : b.reset).toISOString(),
          );
        await tx.rateBucket.upsert({
          where: { key: b.key },
          create: { key: b.key, count: 1, expires: b.reset },
          update: { count: used + 1, expires: active ? old.expires : b.reset },
        });
      }
    }),
  );
}
