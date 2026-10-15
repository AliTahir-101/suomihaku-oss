export type Snapshot = {
  family: string;
  id: string;
  catalogue: string;
  mode: string;
  current: boolean;
  complete: boolean;
  createdAt: Date;
};
// Advisory only. A candidate is never permission to delete a snapshot.
export function classifySnapshots(rows: Snapshot[], now: Date) {
  const groups = new Map<string, Snapshot[]>();
  for (const row of rows) {
    const key = JSON.stringify([row.family, row.catalogue, row.mode]);
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }
  const rollback = new Set<string>();
  for (const group of groups.values()) {
    const current = group.find((row) => row.current);
    if (!current || !current.complete) continue;
    for (const row of group
      .filter(
        (row) =>
          row.complete && !row.current && row.createdAt <= current.createdAt,
      )
      .sort(
        (a, b) =>
          b.createdAt.getTime() - a.createdAt.getTime() ||
          a.id.localeCompare(b.id),
      )
      .slice(0, 2)) {
      rollback.add(JSON.stringify([row.family, row.id]));
    }
  }
  return rows.map((row) => {
    const group = groups.get(
      JSON.stringify([row.family, row.catalogue, row.mode]),
    )!;
    const current = group.find((r) => r.current);
    const age = now.getTime() - row.createdAt.getTime();
    const reason = row.current
      ? "current-publication"
      : !row.complete
        ? "incomplete-or-recoverable"
        : !current || !current.complete
          ? "no-valid-current-publication"
          : !Number.isFinite(age) || age < 0
            ? "invalid-or-future-date"
            : row.createdAt > current.createdAt
              ? "newer-than-current-review"
              : rollback.has(JSON.stringify([row.family, row.id]))
                ? "rollback-history"
                : age < 30 * 86400000
                  ? "within-30-day-window"
                  : "older-history-review";
    return {
      ...row,
      reason,
      reviewCandidate: reason === "older-history-review",
    };
  });
}
