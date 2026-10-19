export type SearchSettings = { live: boolean; daily: number; monthly: number };
export const defaultSettings: SearchSettings = {
  live: false,
  daily: 20,
  monthly: 200,
};
export function searchSettings(raw: unknown): SearchSettings {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("SETTINGS");
  const v = raw as Record<string, unknown>;
  if (
    Object.keys(v).sort().join() !== "daily,live,monthly" ||
    typeof v.live !== "boolean" ||
    !Number.isInteger(v.daily) ||
    !Number.isInteger(v.monthly) ||
    Number(v.daily) < 1 ||
    Number(v.daily) > 1000 ||
    Number(v.monthly) < 1 ||
    Number(v.monthly) > 10000
  )
    throw Error("SETTINGS");
  return { live: v.live, daily: Number(v.daily), monthly: Number(v.monthly) };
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
