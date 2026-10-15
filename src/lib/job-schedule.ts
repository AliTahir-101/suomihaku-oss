/** Keep the original UTC slot; a late tick must not drift the next weekly start.
 * Coalesce missed intervals into one run rather than backfilling a backlog. */
export function nextScheduledRun(
  due: Date,
  intervalHours: number,
  now = Date.now(),
) {
  const slot = due.getTime();
  if (
    !Number.isFinite(slot) ||
    !Number.isFinite(now) ||
    ![24, 168, 720].includes(intervalHours)
  )
    throw Error("Invalid schedule");
  const interval = intervalHours * 3600000;
  return new Date(
    slot + Math.max(1, Math.floor((now - slot) / interval) + 1) * interval,
  );
}
