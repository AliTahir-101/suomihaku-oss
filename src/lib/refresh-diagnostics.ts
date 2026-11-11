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

/** A lossy sanitizer by design: free-form text cannot be reliably redacted. */
export function refreshDiagnostics(error: unknown): RefreshDiagnostics {
  const root = record(error);
  const result: RefreshDiagnostics = {
    errorName:
      known(root.errorName ?? root.name, errorNames) ??
      (error instanceof Error ? "Error" : "unknown"),
  };
  const queue: unknown[] = [error];
  const seen = new Set<unknown>();
  for (let i = 0; i < queue.length && i < 16; i++) {
    const value = queue[i];
    if (seen.has(value)) continue;
    seen.add(value);
    const node = record(value);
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
    // Prisma pg adapter wraps native codes under meta.driverAdapterError.cause.
    for (const key of ["meta", "cause", "driverAdapterError", "originalError"])
      if (node[key] && typeof node[key] === "object") queue.push(node[key]);
  }
  const descriptions: Record<string, string> = {
    "42501": "Database permission denied",
    "23505": "Unique constraint violation",
    "23502": "Not-null constraint violation",
    "23503": "Foreign-key constraint violation",
    "57014": "Database query cancelled",
  };
  if (result.sqlState && descriptions[result.sqlState])
    result.detail = descriptions[result.sqlState];
  return Object.fromEntries(
    Object.entries(result).filter(([, v]) => v !== undefined),
  ) as RefreshDiagnostics;
}
