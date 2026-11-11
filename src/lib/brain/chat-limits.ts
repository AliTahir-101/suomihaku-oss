import { modelCallBudget, type ModelCallPurpose } from "./model-call-budget";
export type SearchSettings = {
  live: boolean; daily: number; monthly: number;
  dailyBudgetCents: number; dailyStopCents: number; maxQuestionSeconds: number;
};
export const defaultSettings: SearchSettings = {
  live: false, daily: 20, monthly: 200, dailyBudgetCents: 500, dailyStopCents: 400, maxQuestionSeconds: 120,
};
export function searchSettings(raw: unknown): SearchSettings {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw Error("SETTINGS");
  const v = raw as Record<string, unknown>;
  const keys = Object.keys(v).sort().join();
  // Upgrade legacy call-limit settings without erasing their counters.
  if (!["daily,live,monthly", "daily,dailyBudgetCents,dailyStopCents,live,monthly", "daily,dailyBudgetCents,dailyStopCents,live,maxQuestionSeconds,monthly"].includes(keys)) throw Error("SETTINGS");
  const result = { ...defaultSettings, ...v } as SearchSettings;
  if (!Number.isInteger(result.maxQuestionSeconds) || result.maxQuestionSeconds < 30 || result.maxQuestionSeconds > 300 ||
      typeof result.live !== "boolean" ||
      !Number.isInteger(result.daily) || result.daily < 0 || result.daily > 1000 ||
      !Number.isInteger(result.monthly) || result.monthly < 0 || result.monthly > 10000 ||
      !Number.isInteger(result.dailyBudgetCents) || result.dailyBudgetCents < 0 || result.dailyBudgetCents > 100000 ||
      !Number.isInteger(result.dailyStopCents) || result.dailyStopCents < 0 || result.dailyStopCents > result.dailyBudgetCents) throw Error("SETTINGS");
  return result;
}
export type SearchUsage = { daily: number; monthly: number; reservedMicroUsd: number };
export function allowance(settings: SearchSettings, usage: SearchUsage, now = new Date()) {
  if (Object.values(usage).some(n => !Number.isSafeInteger(n) || n < 0)) throw Error("USAGE");
  const resets = resetTimes(now);
  if (usage.monthly >= settings.monthly) return { available: false, kind: "monthly" as const, reset: resets.monthly.toISOString() };
  if (usage.daily >= settings.daily || usage.reservedMicroUsd >= Math.min(settings.dailyBudgetCents, settings.dailyStopCents) * 10000)
    return { available: false, kind: "daily" as const, reset: resets.daily.toISOString() };
  return { available: true };
}
export type PaidSearchKind = "chat" | "embedding" | "security";
// Upper-bound reservation: UTF-8 bytes as input tokens, template overhead,
// maximum generated output and margin. Never refund unknown/cancelled usage.
export function searchCost(kind: PaidSearchKind, bytes: number, provider = "cloudflare", purpose: ModelCallPurpose = "structured") {
  if (provider !== "cloudflare" && provider !== "neon-jev" && provider !== "openai") throw Error("UNPRICED_PROVIDER");
  if ((kind === "security") !== (provider === "neon-jev")) throw Error("UNPRICED_PROVIDER");
  if (provider === "openai" && kind !== "chat") throw Error("UNPRICED_PROVIDER");
  if (kind !== "chat" && purpose !== "structured") throw Error("MODEL_CALL_PURPOSE");
  const budget = kind === "chat" ? modelCallBudget(provider, purpose) : { maxRequestBytes: 24000, maxCompletionTokens: 512 };
  if (!Number.isInteger(bytes) || bytes < 1 || bytes > budget.maxRequestBytes) throw Error("CONTEXT_LIMIT");
  // GPT-6 Luna standard pricing: USD 0.10/M input, 0.50/M output.
  // Qwen embeddings and Jev security retain their existing providers/rates.
  return Math.ceil((kind === "chat" ? (bytes + 2048) * (provider === "openai" ? .10 : .15) + budget.maxCompletionTokens * .50 : (bytes + 2048) * (kind === "security" ? .042 : .0118)) * 1.2);
}
function helsinkiParts(date: Date) {
  return Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Helsinki",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .filter((x) => x.type !== "literal")
      .map((x) => [x.type, Number(x.value)]),
  );
}
function midnight(y: number, m: number, d: number) {
  const target = Date.UTC(y, m - 1, d);
  let guess = target;
  for (let i = 0; i < 3; i++) {
    const p = helsinkiParts(new Date(guess));
    guess +=
      target - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  }
  return new Date(guess);
}
export function resetTimes(now: Date) {
  const p = helsinkiParts(now);
  const tomorrow = new Date(Date.UTC(p.year, p.month - 1, p.day + 1));
  const nextMonth = new Date(Date.UTC(p.year, p.month, 1));
  return {
    daily: midnight(
      tomorrow.getUTCFullYear(),
      tomorrow.getUTCMonth() + 1,
      tomorrow.getUTCDate(),
    ),
    monthly: midnight(
      nextMonth.getUTCFullYear(),
      nextMonth.getUTCMonth() + 1,
      1,
    ),
  };
}
export class SearchLimit extends Error {
  constructor(
    public kind: "daily" | "monthly" | "busy" | "draft",
    public reset?: string,
  ) {
    super(kind);
  }
}
