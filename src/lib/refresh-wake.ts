import { refreshDiagnostics } from "./refresh-diagnostics";
import type { PrismaClient } from "@prisma/client";

export const idleLimitMs = 15 * 60_000;
export const wakeKey = "refresh-idle-v1";
export type IdleHint = { checkedAt: number; nextCheckAt: number };

/** A hint can delay a database poll, never grant ownership or publication. */
export function parseIdleHint(
  raw: string | null,
  now = Date.now(),
): IdleHint | null {
  if (!raw || raw.length > 256) return null;
  try {
    const hint = JSON.parse(raw) as Partial<IdleHint> | null;
    if (
      !hint ||
      !Number.isSafeInteger(hint.checkedAt) ||
      !Number.isSafeInteger(hint.nextCheckAt)
    )
      return null;
    const { checkedAt, nextCheckAt } = hint as IdleHint;
    if (
      checkedAt > now ||
      nextCheckAt <= checkedAt ||
      nextCheckAt - checkedAt > idleLimitMs
    )
      return null;
    return { checkedAt, nextCheckAt };
  } catch {
    return null;
  }
}

export async function idleUntil(
  db: PrismaClient,
  now = Date.now(),
): Promise<IdleHint> {
  // SQL projection/limits keep historical job volume out of the Worker.
  const active = await db.jobRun.findFirst({
    where: { status: { in: ["queued", "running"] } },
    select: { id: true },
  });
  const lease = await db.providerLease.findFirst({
    where: {
      key: "job-runner",
      token: { not: null },
      expiresAt: { gt: new Date(now) },
    },
    select: { key: true },
  });
  const next = await db.jobSchedule.findFirst({
    where: { enabled: true },
    orderBy: { nextRunAt: "asc" },
    select: { nextRunAt: true },
  });
  return {
    checkedAt: now,
    nextCheckAt:
      active || lease
        ? now
        : Math.max(
            now,
            Math.min(now + idleLimitMs, next?.nextRunAt.getTime() ?? Infinity),
          ),
  };
}

export async function shouldSkipIdle(
  store: { get(key: string): Promise<string | null> },
  now = Date.now(),
) {
  try {
    const hint = parseIdleHint(await store.get(wakeKey), now);
    return !!hint && hint.nextCheckAt > now;
  } catch (error) {
    console.warn(
      JSON.stringify({
        event: "refresh-wake-read-failed",
        ...refreshDiagnostics(error),
      }),
    );
    return false; // Read failures cannot stop progress indefinitely.
  }
}

export async function saveIdleHint(
  store: {
    put(
      key: string,
      value: string,
      options: { expirationTtl: number },
    ): Promise<void>;
  },
  hint: IdleHint,
) {
  try {
    await store.put(wakeKey, JSON.stringify(hint), { expirationTtl: 900 });
  } catch (error) {
    console.warn(
      JSON.stringify({
        event: "refresh-wake-write-failed",
        ...refreshDiagnostics(error),
      }),
    );
  }
}

export function heartbeatStale(
  heartbeat: { updatedAt: Date; value: string } | null,
  now = Date.now(),
) {
  if (!heartbeat) return true;
  // The Worker records its planned idle interval separately from the normal tick.
  const hint = parseIdleHint(heartbeat.value, now);
  const lastTick = heartbeat.updatedAt.getTime();
  const expected = Math.max(
    lastTick,
    Math.min(hint?.nextCheckAt ?? lastTick, lastTick + idleLimitMs),
  );
  return now > expected + 10 * 60_000;
}
