/** Production has exactly one AI-search spend control: a monthly cap on the
 * total number of accepted questions (site-wide, admins included). There are
 * no daily, burst, per-call, per-stage, money or output-token caps. Local
 * development (APP_ENV=local) has no caps at all. */
export type SearchSettings = {
  live: boolean; monthly: number; maxQuestionSeconds: number;
};
export const defaultSettings: SearchSettings = {
  live: false, monthly: 200, maxQuestionSeconds: 120,
};
const legacyKeys = ["daily", "dailyBudgetCents", "dailyStopCents"];
export function searchSettings(raw: unknown): SearchSettings {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw Error("SETTINGS");
  const v = { ...(raw as Record<string, unknown>) };
  const keys = Object.keys(v).sort().join();
  // Older saved settings carried daily/money caps; accept and drop them.
  if (![
    "live,monthly", "live,maxQuestionSeconds,monthly",
    "daily,live,monthly", "daily,dailyBudgetCents,dailyStopCents,live,monthly",
    "daily,dailyBudgetCents,dailyStopCents,live,maxQuestionSeconds,monthly",
  ].includes(keys)) throw Error("SETTINGS");
  for (const key of legacyKeys) delete v[key];
  const result = { ...defaultSettings, ...v } as SearchSettings;
  if (!Number.isInteger(result.maxQuestionSeconds) || result.maxQuestionSeconds < 30 || result.maxQuestionSeconds > 300 ||
      typeof result.live !== "boolean" ||
      !Number.isInteger(result.monthly) || result.monthly < 0 || result.monthly > 100000) throw Error("SETTINGS");
  return { live: result.live, monthly: result.monthly, maxQuestionSeconds: result.maxQuestionSeconds };
}
export type SearchUsage = { monthly: number };
export function searchCapsEnabled(env: Record<string, string | undefined>) {
  return env.APP_ENV !== "local";
}
export function allowance(settings: SearchSettings, usage: SearchUsage, now = new Date(), capped = true) {
  if (!Number.isSafeInteger(usage.monthly) || usage.monthly < 0) throw Error("USAGE");
  if (capped && usage.monthly >= settings.monthly)
    return { available: false, kind: "monthly" as const, reset: resetTimes(now).monthly.toISOString() };
  return { available: true };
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
    public kind: "monthly" | "busy" | "draft",
    public reset?: string,
  ) {
    super(kind);
  }
}
