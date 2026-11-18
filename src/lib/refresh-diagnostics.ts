import {
  schemaTables,
  schemaColumns,
  schemaConstraints,
} from "./generated/schema-allowlist";
import {
  sanitizePtvReconciliationDiagnostic,
  type PtvReconciliationDiagnostic,
} from "./ptv/reconciliation-diagnostics";

// Never emit arbitrary messages, stacks, SQL, parameters or provider bodies.
// Even syntactically valid identifiers may contain user data: accept only names
// from the application's generated schema, not an identifier-shaped string.
const tables = schemaTables;
const columns = schemaColumns;
const constraints = schemaConstraints;
const errorNames = new Set([
  "Error",
  "TypeError",
  "RangeError",
  "SyntaxError",
  "AbortError",
  "TimeoutError",
  "PrismaClientKnownRequestError",
  "PrismaClientUnknownRequestError",
  "PrismaClientInitializationError",
  "PrismaClientValidationError",
  "PrismaClientRustPanicError",
  "DriverAdapterError",
  "DatabaseError",
]);
export type RefreshDiagnostics = {
  errorName: string;
  causeNames?: string[];
  prismaCode?: string;
  sqlState?: string;
  table?: string;
  column?: string;
  constraint?: string;
  model?: string;
  detail?: string;
  ptv?: PtvReconciliationDiagnostic;
};
const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" ? (value as Record<string, unknown>) : {};
const known = (value: unknown, allowed: Set<string>) =>
  typeof value === "string" && allowed.has(value) ? value : undefined;

const sqlStateDetails: Record<string, string> = {
  "42501": "Database permission denied",
  "23505": "Unique constraint violation",
  "23502": "Not-null constraint violation",
  "23503": "Foreign-key constraint violation",
  "57014": "Database query cancelled",
};
const prismaCodeDetails: Record<string, string> = {
  P2028: "Database transaction timeout",
  P2024: "Database connection pool timeout",
  P1001: "Database unreachable",
  P1002: "Database connection timed out",
  P1008: "Database operations timed out",
  P1017: "Database connection closed",
};
/** Fixed phrase -> allowlisted reason. The original message is never stored. */
const messageDetails: Array<[RegExp, string]> = [
  [/timed out fetching a new connection/i, "Database connection pool timeout"],
  [/connection pool timeout/i, "Database connection pool timeout"],
  [/transaction already closed|transaction api error/i, "Database transaction closed"],
  [/unable to start a transaction/i, "Database transaction start timeout"],
  [/statement timeout/i, "Database statement timeout"],
  [/transaction[^.]*timed? ?out/i, "Database transaction timeout"],
  [/network connection lost/i, "Network connection lost"],
  [/hyperdrive timeout|hyperdrive connection/i, "Hyperdrive connection error"],
  [/server has closed the connection/i, "Database connection closed"],
  [/can't reach database|cannot reach database/i, "Database unreachable"],
  [/database server was reached but timed out/i, "Database connection timed out"],
  [/operations timed out/i, "Database operations timed out"],
  [/connect timeout|connection timed out/i, "Database connection timed out"],
  [/connection reset|econnreset/i, "Connection reset"],
  [/connection refused|econnrefused/i, "Connection refused"],
  [/unable to connect/i, "Database unreachable"],
];

/** A lossy sanitizer by design: free-form text cannot be reliably redacted. */
export function refreshDiagnostics(error: unknown): RefreshDiagnostics {
  const root = record(error);
  const result: RefreshDiagnostics = {
    errorName:
      known(root.errorName ?? root.name, errorNames) ??
      (error instanceof Error ? "Error" : "unknown"),
  };
  const names: string[] = [];
  const queue: unknown[] = [error];
  const seen = new Set<unknown>();
  for (let i = 0; i < queue.length && i < 16; i++) {
    const value = queue[i];
    if (seen.has(value)) continue;
    seen.add(value);
    const node = record(value);
    const nodeName =
      known(node.errorName ?? node.name, errorNames) ??
      (value instanceof Error ? known(value.name, errorNames) : undefined);
    if (nodeName) names.push(nodeName);
    const ptv = Object.getOwnPropertyDescriptor(node, "ptv");
    result.ptv ??= sanitizePtvReconciliationDiagnostic(
      ptv && "value" in ptv ? ptv.value : undefined,
    );
    for (const code of [
      node.code,
      node.originalCode,
      node.sqlState,
      node.prismaCode,
    ]) {
      if (typeof code !== "string") continue;
      if (/^P\d{4}$/.test(code)) result.prismaCode ??= code;
      if (/^[0-9]{2}[A-Z0-9]{3}$/.test(code)) result.sqlState ??= code;
    }
    result.table ??= known(node.table, tables);
    result.column ??= known(node.column, columns);
    // Prisma unique-constraint metadata names the affected columns in target.
    if (Array.isArray(node.target))
      result.column ??= node.target
        .slice(0, 8)
        .map((v) => known(v, columns))
        .find(Boolean);
    result.constraint ??= known(node.constraint, constraints);
    result.constraint ??= known(node.target, constraints);
    result.model ??= known(node.modelName ?? node.model, tables);
    if (typeof node.message === "string" && !result.detail) {
      const reason = messageDetails.find(([pattern]) => pattern.test(node.message as string));
      if (reason) result.detail = reason[1];
    }
    // Prisma pg adapter wraps native codes under meta.driverAdapterError.cause.
    for (const key of ["meta", "cause", "driverAdapterError", "originalError"])
      if (node[key] && typeof node[key] === "object") queue.push(node[key]);
  }
  const uniqueNames: string[] = [];
  for (const name of names)
    if (uniqueNames[uniqueNames.length - 1] !== name) uniqueNames.push(name);
  if (uniqueNames.length) result.errorName = uniqueNames[uniqueNames.length - 1]!;
  if (uniqueNames.length > 1) result.causeNames = uniqueNames;
  if (result.sqlState && sqlStateDetails[result.sqlState])
    result.detail = sqlStateDetails[result.sqlState];
  else if (!result.detail && result.prismaCode && prismaCodeDetails[result.prismaCode])
    result.detail = prismaCodeDetails[result.prismaCode];
  return Object.fromEntries(
    Object.entries(result).filter(([, v]) => v !== undefined),
  ) as RefreshDiagnostics;
}
