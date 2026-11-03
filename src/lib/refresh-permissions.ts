import type { PrismaClient } from "@prisma/client";
import { refreshDiagnostics } from "./refresh-diagnostics";

// Hosted refresh paths only. Brain ingestion is explicitly local-only.
// No User, Account, or broad authentication UPDATE permission is required.
export const refreshPrivileges = {
  AppMetadata: ["SELECT", "INSERT", "UPDATE"],
  JobSchedule: ["SELECT", "UPDATE"],
  JobRun: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  AuditEvent: ["SELECT", "INSERT", "DELETE"],
  ProviderLease: ["SELECT", "INSERT", "UPDATE"],
  StatisticDataset: ["SELECT", "INSERT", "UPDATE"],
  StatisticVersion: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  StatisticObservation: ["SELECT", "INSERT"],
  StatisticSync: ["SELECT", "INSERT", "UPDATE"],
  ServiceCatalogue: ["SELECT", "INSERT", "UPDATE"],
  ServiceVersion: ["SELECT", "INSERT"],
  ServiceRecord: ["INSERT"],
  DirectorySync: ["SELECT", "INSERT", "UPDATE"],
  PtvCatalogue: ["SELECT", "INSERT", "UPDATE"],
  PtvBuild: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  PtvEntity: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  PtvChange: ["SELECT", "INSERT", "DELETE"],
  WeatherHistoryBuild: ["SELECT", "UPDATE"],
  WeatherHistoryStation: ["SELECT", "INSERT", "UPDATE"],
  WeatherHistoryDay: ["SELECT", "INSERT", "UPDATE", "DELETE"],
  Session: ["DELETE"],
  VerificationToken: ["DELETE"],
  RateBucket: ["DELETE"],
} as const;
export const retentionReadColumns = {
  Session: ["id", "expires"],
  VerificationToken: ["expires"],
  RateBucket: ["expires"],
} as const;
export const permissionKey = "refresh-permission-check";
export const permissionRequirements = [
  ...Object.entries(refreshPrivileges).flatMap(([table, privileges]) =>
    privileges.map((privilege) => ({
      table,
      privilege: String(privilege),
      column: null as string | null,
    })),
  ),
  ...Object.entries(retentionReadColumns).flatMap(([table, columns]) =>
    columns.map((column) => ({
      table,
      privilege: "SELECT",
      column,
    })),
  ),
];
export type MissingPrivilege = { table: string; privilege: string };
export type PermissionReport = {
  day: string;
  missing: MissingPrivilege[];
  failed?: boolean;
};
export function helsinkiDay(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Helsinki",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  return ["year", "month", "day"]
    .map((type) => parts.find((p) => p.type === type)!.value)
    .join("-");
}
const label = (r: (typeof permissionRequirements)[number]) =>
  r.privilege + (r.column ? ` (${r.column})` : "");
export function safePermissionReport(
  raw: string | undefined,
  day: string,
): PermissionReport {
  try {
    const r = JSON.parse(raw ?? "null");
    if (r?.day !== day || !Array.isArray(r.missing)) throw Error();
    return {
      day,
      missing: permissionRequirements.flatMap((required) =>
        r.missing.some(
          (m: MissingPrivilege) =>
            m?.table === required.table && m.privilege === label(required),
        )
          ? [{ table: required.table, privilege: label(required) }]
          : [],
      ),
      ...(r.failed === true ? { failed: true } : {}),
    };
  } catch {
    return { day, missing: [], failed: true };
  }
}

/** Atomic Helsinki calendar-day gate. A missing schema/table is a finding, not
 * a thrown regclass conversion. Even claim/query/record failures never stop jobs. */
export async function checkRefreshPermissions(
  db: PrismaClient,
  now = new Date(),
): Promise<PermissionReport> {
  const day = helsinkiDay(now);
  try {
    const claimed =
      await db.$executeRaw`INSERT INTO "AppMetadata" (key,value,"updatedAt")
      VALUES (${permissionKey},${JSON.stringify({ day, missing: [], failed: true })},${now})
      ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value,"updatedAt"=EXCLUDED."updatedAt"
      WHERE ("AppMetadata"."updatedAt" AT TIME ZONE 'Europe/Helsinki')::date < ${day}::date`;
    if (!claimed) {
      const stored = await db.appMetadata.findUnique({
        where: { key: permissionKey },
        select: { value: true },
      });
      return safePermissionReport(stored?.value, day);
    }
    const rows = await db.$queryRaw<
      Array<{
        table: string;
        privilege: string;
        column: string | null;
        granted: boolean;
      }>
    >`
      SELECT r.*, CASE WHEN t.oid IS NULL THEN false
        WHEN r.column IS NULL THEN has_table_privilege(current_user,t.oid,r.privilege)
        WHEN NOT EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid=t.oid AND a.attname=r.column AND NOT a.attisdropped) THEN false
        ELSE has_column_privilege(current_user,t.oid,r.column,r.privilege) END AS granted
      FROM jsonb_to_recordset(${JSON.stringify(permissionRequirements)}::jsonb)
        AS r("table" text,privilege text,"column" text)
      LEFT JOIN pg_class t ON t.oid=to_regclass(format('public.%I',r.table))
      LIMIT ${permissionRequirements.length}`;
    const report = safePermissionReport(
      JSON.stringify({
        day,
        missing: permissionRequirements
          .filter(
            (r) =>
              !rows.some(
                (row) =>
                  row.table === r.table &&
                  row.privilege === r.privilege &&
                  row.column === r.column &&
                  row.granted,
              ),
          )
          .map((r) => ({ table: r.table, privilege: label(r) })),
      }),
      day,
    );
    console.log(
      JSON.stringify({
        event: "refresh-permission-check",
        missing: report.missing,
      }),
    );
    // Preserve the claim's day, and fence a slow previous-day completion from
    // overwriting a newer daily claim after midnight.
    await db.appMetadata.updateMany({
      where: { key: permissionKey, updatedAt: now },
      data: { value: JSON.stringify(report), updatedAt: now },
    });
    return report;
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "refresh-permission-check-failed",
        ...refreshDiagnostics(error),
      }),
    );
    return { day, missing: [], failed: true };
  }
}
