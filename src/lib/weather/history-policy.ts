// Planning only: no timer, network request or production schedule is enabled here.
const DAY = 86_400_000;
const helsinki = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Helsinki",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});
export function historyRefreshPlan(now: number) {
  if (!Number.isFinite(now)) throw Error("WEATHER_TIME");
  // FMI daily rows use UTC dates. Never import a partial current UTC day.
  const end = new Date(Math.floor(now / DAY) * DAY - DAY)
    .toISOString()
    .slice(0, 10);
  const correctionStart = new Date(Date.parse(end) - 34 * DAY)
    .toISOString()
    .slice(0, 10);
  const split = new Date(Date.parse(correctionStart) + 30 * DAY)
    .toISOString()
    .slice(0, 10);
  const requests = [
    { start: correctionStart, end: split },
    {
      start: new Date(Date.parse(split) + DAY).toISOString().slice(0, 10),
      end,
    },
  ];
  // 04:00 Helsinki exists exactly once even across both DST transitions.
  let next = Math.floor(now / 3_600_000) * 3_600_000 + 3_600_000;
  for (let hours = 0; hours < 27; hours++, next += 3_600_000) {
    const parts = helsinki.formatToParts(next);
    if (parts.find((p) => p.type === "hour")?.value === "04")
      return {
        end,
        correctionStart,
        nextRun: new Date(next).toISOString(),
        maxRequests: 2,
        requests,
      };
  }
  throw Error("WEATHER_SCHEDULE");
}
