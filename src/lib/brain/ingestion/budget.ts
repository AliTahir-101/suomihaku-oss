import type { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { BROWSER_RESERVATION_MS, MAX_BROWSER_MS } from "./policy";
export async function reserveBrowser(
  db: PrismaClient,
  account: string,
  purpose: "ingestion" | "interactive",
  now = new Date(),
) {
  if (!/^[a-f0-9]{32}$/.test(account)) throw Error("BROWSER_ACCOUNT");
  const id = randomUUID();
  const budgetId = await db.$transaction(async (tx) => {
    // One account lock serializes reconciliation and all local clients' reservations.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(747293)`;
    const budgets = await tx.brainBrowserBudget.findMany({
      where: {
        id: { startsWith: account + ":" },
        startsAt: { lte: now },
        endsAt: { gt: now },
      },
      take: 2,
    });
    const b = budgets[0];
    if (budgets.length !== 1 || b.halted || b.limitMs > MAX_BROWSER_MS)
      throw Error("BROWSER_BUDGET_UNVERIFIED");
    const totals = await tx.brainBrowserReservation.aggregate({
      where: { budgetId: b.id },
      _sum: { chargedMs: true },
    });
    if (
      b.baselineMs + (totals._sum.chargedMs ?? 0) + BROWSER_RESERVATION_MS >
      b.limitMs
    )
      throw Error("BROWSER_MONTHLY_LIMIT");
    await tx.brainBrowserReservation.create({
      data: {
        id,
        budgetId: b.id,
        purpose,
        chargedMs: BROWSER_RESERVATION_MS,
        createdAt: now,
      },
    });
    return b.id;
  });
  return { id, budgetId };
}
// Null, cancellation, crash or missing header never refunds an unknown attempt.
export async function settleBrowser(
  db: PrismaClient,
  id: string,
  usedMs: number | null,
) {
  if (usedMs === null) return;
  if (!Number.isSafeInteger(usedMs) || usedMs < 0 || usedMs > 2147483647)
    throw Error("BROWSER_USAGE");
  await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(747293)`;
    const row = await tx.brainBrowserReservation.findUniqueOrThrow({
      where: { id },
    });
    if (row.settled) return;
    await tx.brainBrowserReservation.update({
      where: { id },
      data: { chargedMs: usedMs, settled: true },
    });
    if (usedMs > BROWSER_RESERVATION_MS)
      await tx.brainBrowserBudget.update({
        where: { id: row.budgetId },
        data: { halted: true },
      });
  });
}
export async function meterBrowser(
  account: string,
  purpose: "ingestion" | "interactive",
) {
  const { withDatabase } = await import("../../db");
  const { id } = await withDatabase((db) =>
    reserveBrowser(db, account, purpose),
  );
  return (usedMs: number | null) =>
    withDatabase((db) => settleBrowser(db, id, usedMs));
}
